// zip-reader：极简 ZIP 读取引擎（纯 JS，无依赖），供 EPUB 阅读器使用，inflate 也供 PDF 解析器复用。
// 设计边界：只支持 EPUB/PDF 常见场景 —— Store(0) 与 Deflate(8) 两种压缩、UTF-8 文件名、
// 不加密、不支持 zip64（超大文件在微信侧本就被 10MB 限制挡住）。
// inflate 采用 puff.js（Mark Adler puff 的 JS 移植）同款逐位 Huffman 状态机，
// 并已用 node zlib 对随机/文本/全零/64K 回指数据做逐字节对比验证。

/* ---------------- RFC1951 DEFLATE 解压 ---------------- */

// 码长符号（code length code）的读取顺序，RFC1951 3.2.7
const CORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
// 长度符号 257-285 → 基准值与附加位数
const LBASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LEXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
// 距离符号 0-29 → 基准值与附加位数
const DBASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const DEXT = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];

// 位读取器：LSB 优先（DEFLATE 除 Huffman 码字外的通用规则）。
// 约束：buf 有效位不超 25 位——JS 位运算按 32 位有符号整数处理，
// 字节<<n 落在 25..31 位会溢出丢数据，故 while 仅在 n<17 时补字节。
function mkBits(bytes, start) {
  let buf = 0, cnt = 0, p = start;
  const len = bytes.length;
  return {
    // 取 k 位（1..24），低位在前
    get: function (k) {
      while (cnt < k) {
        if (p >= len) throw new Error('压缩数据意外结束');
        buf += bytes[p++] << cnt; cnt += 8;
      }
      const v = buf & ((1 << k) - 1);
      buf = (buf >>> k) >>> 0; cnt -= k;
      return v;
    },
    // 字节对齐（存储块起始）：丢弃当前字节剩余位。本读取器按字节补给，直接清空缓冲即可
    align: function () { buf = 0; cnt = 0; },
    // 已消费的字节数（供存储块直接按字节寻址）
    bytePos: function () { return p; },
    setPos: function (np) { p = np; buf = 0; cnt = 0; }
  };
}

// Huffman 表：len 计数数组（下标=码长）+ 码长→符号映射
function mkHuff() {
  return { count: new Int32Array(16), symbol: new Int32Array(0), lens: null };
}

// 由码长表构建规范 Huffman（puff 的 construct 逻辑）：符号按 0..n-1 顺序分配递增码字
function construct(lens, len) {
  const h = mkHuff();
  for (let i = 0; i < len; i++) h.count[lens[i]]++;
  h.count[0] = 0;
  let offs = new Int32Array(16);
  for (let i = 1; i <= 15; i++) offs[i] = offs[i - 1] + h.count[i - 1];
  h.symbol = new Int32Array(len);
  for (let i = 0; i < len; i++) if (lens[i]) h.symbol[offs[lens[i]]++] = i;
  h.lens = lens;
  return h;
}

// 逐位解码一个 Huffman 码（puff 的 decode 逻辑，位序规则的权威实现）：
// code 从 0 开始每轮左移补 1 bit；符号在「同码长分组」内按递增序号 index 定位。
function decodeHuff(bits, h) {
  let code = 0, first = 0, index = 0;
  for (let len = 1; len <= 15; len++) {
    code += bits.get(1);
    if (code - first < h.count[len]) return h.symbol[index + (code - first)];
    index += h.count[len];
    first = (first + h.count[len]) << 1;
    code <<= 1;
  }
  throw new Error('Huffman 码字非法');
}

// 固定码表（type=1）：字面/长度 0-143→8、144-255→9、256-279→7、280-287→8；距离全 5 位
let FIXED_LIT = null, FIXED_DIST = null;
function fixedTables() {
  if (FIXED_LIT) return [FIXED_LIT, FIXED_DIST];
  const l = new Uint8Array(288), d = new Uint8Array(30);
  for (let i = 0; i < 144; i++) l[i] = 8;
  for (let i = 144; i < 256; i++) l[i] = 9;
  for (let i = 256; i < 280; i++) l[i] = 7;
  for (let i = 280; i < 288; i++) l[i] = 8;
  for (let i = 0; i < 30; i++) d[i] = 5;
  FIXED_LIT = construct(l, 288);
  FIXED_DIST = construct(d, 30);
  return [FIXED_LIT, FIXED_DIST];
}

// 动态码表（type=2）：先解 19 个码长符号的 3bit 码长，再解字面/距离码长序列
function dynamicTables(bits) {
  const nlen = bits.get(5) + 257;
  const ndist = bits.get(5) + 1;
  const ncode = bits.get(4) + 4;
  if (nlen > 288 || ndist > 30) throw new Error('动态码表长度越界');
  const cl = new Uint8Array(19);
  for (let i = 0; i < ncode; i++) cl[CORDER[i]] = bits.get(3);
  const codeHuff = construct(cl, 19);
  const lens = new Uint8Array(nlen + ndist);
  let s = 0;
  while (s < nlen + ndist) {
    const sym = decodeHuff(bits, codeHuff);
    if (sym < 16) { lens[s++] = sym; continue; }
    let val = 0, rep = 0;
    if (sym === 16) { val = lens[s - 1]; rep = 3 + bits.get(2); }
    else if (sym === 17) { rep = 3 + bits.get(3); }
    else { rep = 11 + bits.get(7); }
    if (s + rep > nlen + ndist) throw new Error('码长重复越界');
    while (rep--) lens[s++] = val;
  }
  return [construct(lens.subarray(0, nlen), nlen), construct(lens.subarray(nlen), ndist)];
}

// 原始 DEFLATE 流解压。bytes 可为 Uint8Array/Array/Buffer（类数组字节序列）。
// expected 仅为兼容旧签名保留：ZIP 条目解压到流结束即可，无需截断。
function inflateRaw(bytes, start, expected) {
  if (!(bytes instanceof Uint8Array)) bytes = Uint8Array.from(bytes);
  const bits = mkBits(bytes, start || 0);
  const out = [];
  for (;;) {
    const last = bits.get(1);
    const type = bits.get(2);
    if (type === 0) {
      // 存储块：字节对齐后 [LEN, ~LEN, raw...]
      bits.align();
      let p = bits.bytePos();
      const len = bytes[p] | (bytes[p + 1] << 8);
      p += 4;
      for (let i = 0; i < len; i++) out.push(bytes[p + i]);
      bits.setPos(p + len);
    } else {
      let lit, dist;
      if (type === 1) { const f = fixedTables(); lit = f[0]; dist = f[1]; }
      else if (type === 2) { const d0 = dynamicTables(bits); lit = d0[0]; dist = d0[1]; }
      else throw new Error('压缩块类型未知');
      for (;;) {
        const sym = decodeHuff(bits, lit);
        if (sym < 256) { out.push(sym); continue; }
        if (sym === 256) break;
        const li = sym - 257;
        if (li >= LBASE.length) throw new Error('长度符号越界');
        const length = LBASE[li] + bits.get(LEXT[li]);
        const ds = decodeHuff(bits, dist);
        if (ds >= DBASE.length) throw new Error('距离符号越界');
        const distance = DBASE[ds] + bits.get(DEXT[ds]);
        if (distance > out.length) throw new Error('距离超出已解数据');
        for (let i = 0; i < length; i++) out.push(out[out.length - distance]);
      }
    }
    if (last) break;
  }
  return Uint8Array.from(out);
}

// zlib 包裹的 DEFLATE 解压（RFC1950）：PDF 的 FlateDecode 流默认就是这种形态，
// 只是比 raw 多两个头字节（末尾可能还带 4 字节 adler32，inflateRaw 解到流自然结束即停，多余尾部直接忽略）。
// 判定规则：首字节 0x78（CM=8/窗口指数）且两字节校验值 % 31 === 0；不满足则当作 raw 流原样解，
// 兼容少数写库省略 zlib 头、直接塞 raw deflate 的 PDF（旧实现就是把这种流当 raw 解失败后静默回退，导致整页无文本）。
function inflate(bytes, start) {
  if (!(bytes instanceof Uint8Array)) bytes = Uint8Array.from(bytes);
  const s = start || 0;
  if (s + 2 >= bytes.length) return inflateRaw(bytes, s, 0);
  const b0 = bytes[s], b1 = bytes[s + 1];
  if (b0 !== 0x78 || ((b0 << 8) | b1) % 31 !== 0) return inflateRaw(bytes, s, 0);
  // FLG 的 FDICT 位：带预置字典时头后多 4 字节 DICTID
  const skip = (b1 & 0x20) ? 6 : 2;
  return inflateRaw(bytes, s + skip, 0);
}

/* ---------------- ZIP 目录解析 ---------------- */

// ArrayBuffer → { entries, fileBytes(name), file(name), has(name) }
function openZip(buffer) {
  const bytes = new Uint8Array(buffer);
  const dv = new DataView(buffer);
  // EOCD 签名 0x06054b50：注释段最长 65535，自尾部反向查找
  let eocd = -1;
  const floor = Math.max(0, bytes.length - 66000);
  for (let i = bytes.length - 22; i >= floor; i--) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('不是有效的 ZIP/EPUB 文件');
  const total = dv.getUint16(eocd + 10, true);
  const cdOfs = dv.getUint32(eocd + 16, true);
  const entries = [];
  let p = cdOfs;
  for (let n = 0; n < total; n++) {
    if (p + 46 > bytes.length || dv.getUint32(p, true) !== 0x02014b50) break; // 中央目录结束
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const lho = dv.getUint32(p + 42, true);
    const name = utf8Decode(bytes.subarray(p + 46, p + 46 + nameLen));
    // 本地头的数据起点用「本地头自身的名长/额外域」，可能与中央目录值不同
    const lname = dv.getUint16(lho + 26, true);
    const lextra = dv.getUint16(lho + 28, true);
    const dataStart = lho + 30 + lname + lextra;
    let data = null;
    // 目录项（/结尾）与 zip64(0xFFFFFFFF) 不解析；mimetype 等为 Store，正文多为 Deflate
    if (csize > 0 && csize !== 0xFFFFFFFF && name.charAt(name.length - 1) !== '/' && dataStart + csize <= bytes.length) {
      const raw = bytes.subarray(dataStart, dataStart + csize);
      if (method === 0) data = raw;
      else if (method === 8) data = inflateRaw(raw, 0, 0);
    }
    entries.push({ name: name, data: data });
    p += 46 + nameLen + extraLen + commentLen;
  }
  const map = {};
  entries.forEach(function (e) { map[e.name] = e; });
  return {
    entries: entries.map(function (e) { return { name: e.name, size: e.data ? e.data.length : 0 }; }),
    has: function (name) { return !!map[name] && !!map[name].data; },
    fileBytes: function (name) { return map[name] ? map[name].data : null; },
    file: function (name) {
      const d = map[name] ? map[name].data : null;
      return d ? utf8Decode(d) : null;
    }
  };
}

// UTF-8 字节 → 字符串（EPUB 内 XML 均为 UTF-8；文件名也可能含中文）
function utf8Decode(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length;) {
    const c = bytes[i];
    if (c < 128) { s += String.fromCharCode(c); i += 1; }
    else if (c > 191 && c < 224) { s += String.fromCharCode(((c & 31) << 6) | (bytes[i + 1] & 63)); i += 2; }
    else if (c > 239) {
      const cp = (((c & 7) << 18) | ((bytes[i + 1] & 63) << 12) | ((bytes[i + 2] & 63) << 6) | (bytes[i + 3] & 63)) - 65536;
      s += String.fromCharCode(0xD800 + (cp >> 10), 0xDC00 + (cp & 0x3FF)); i += 4;
    } else { s += String.fromCharCode(((c & 15) << 12) | ((bytes[i + 1] & 63) << 6) | (bytes[i + 2] & 63)); i += 3; }
  }
  return s;
}

/* ---------------- 惰性目录（供 ZIP 内容查看器：先列清单，按需再解压单个条目） ---------------- */
// 与 openZip 的区别：这里只解析中央目录拿到元信息，不把每个条目全量 inflate，
// 面对几百上千项的压缩包也不会一次占满内存；点开某个文本/文件时才解压那一个。
function openZipLazy(buffer) {
  const bytes = new Uint8Array(buffer);
  const dv = new DataView(buffer);
  let eocd = -1;
  const floor = Math.max(0, bytes.length - 66000);
  for (let i = bytes.length - 22; i >= floor; i--) {
    if (bytes[i] === 0x50 && bytes[i + 1] === 0x4b && bytes[i + 2] === 0x05 && bytes[i + 3] === 0x06) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('不是有效的 ZIP 文件');
  const total = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const entries = [];
  for (let n = 0; n < total; n++) {
    if (p + 46 > bytes.length || dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const usize = dv.getUint32(p + 24, true);
    const nameLen = dv.getUint16(p + 28, true);
    const extraLen = dv.getUint16(p + 30, true);
    const commentLen = dv.getUint16(p + 32, true);
    const lho = dv.getUint32(p + 42, true);
    const name = utf8Decode(bytes.subarray(p + 46, p + 46 + nameLen));
    const dir = name.charAt(name.length - 1) === '/';
    entries.push({ name, method, csize, usize, dir, lho });
    p += 46 + nameLen + extraLen + commentLen;
  }
  // 定位某条目解压后的原始字节；zip64(0xFFFFFFFF) 与越界返回 null
  function readBytes(e) {
    if (e.dir) return null;
    const lname = dv.getUint16(e.lho + 26, true);
    const lextra = dv.getUint16(e.lho + 28, true);
    const start = e.lho + 30 + lname + lextra;
    if (e.csize === 0xffffffff || e.usize === 0xffffffff || start + e.csize > bytes.length) return null;
    const raw = bytes.subarray(start, start + e.csize);
    if (e.method === 0) return raw;
    if (e.method === 8) { try { return inflateRaw(raw, 0, 0); } catch (err) { return null; } }
    return null; // 其它压缩算法不支持
  }
  function readText(e) { const b = readBytes(e); return b ? utf8Decode(b) : null; }
  return { entries, readBytes, readText };
}

module.exports = { inflateRaw: inflateRaw, inflate: inflate, openZip: openZip, openZipLazy: openZipLazy, utf8Decode: utf8Decode };
