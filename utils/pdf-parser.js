// pdf-parser：纯 JS PDF 文本层解析引擎（无依赖），供 PDF 阅读器使用。
// 职责边界：把 PDF 二进制解析为「页数 + 逐页文本」，不做版面渲染、不做图片解码。
// 路线：全文扫描间接对象（N G obj … endobj，天然兼容交叉引用表损坏/线性化 PDF）
//       → 从 Catalog /Pages 递归收集页对象 → 每页内容流解压后按文本算子提取。
// 已知边界（页面需向用户说明）：
//   1. 扫描件（整页图片）无文本层，提取为空；
//   2. 加密 PDF 不支持；
//   3. Identity-CID 中文字体按 UTF-16BE 直读（此类字体码点即 Unicode，覆盖绝大多数中文书），
//      非 Identity 的 CID 子集字体无 CMap 无法还原，会显示 ?；
//   4. FlateDecode 复用 utils/zip-reader 的 inflate（自动识别 zlib 包裹 / raw 两种形态）；
//   5. 流边界优先按 /Length（含间接引用）截取，无 /Length 时退回找 endstream；
//      PDF 1.5 对象流（ObjStm）会展开并补登记对象，避免 xref 流型文档取不到页树。

const zip = require('./zip-reader');

/* ---------------- 字节小工具 ---------------- */

function ascii(u8, start, len) {
  let s = '';
  for (let i = start; i < start + len && i < u8.length; i++) s += String.fromCharCode(u8[i]);
  return s;
}
const WS = [0x00, 0x09, 0x0A, 0x0C, 0x0D, 0x20];
function isWs(b) { return WS.indexOf(b) >= 0; }

/* ---------------- 词法 + 递归下降对象解析 ---------------- */

// box：游标容器 { u8, p, end }。所有 parse* 移动游标并返回值。
function skipWs(box) {
  for (;;) {
    while (box.p < box.end && isWs(box.u8[box.p])) box.p++;
    if (box.u8[box.p] === 0x25 /* % */) { // 注释直到行尾
      while (box.p < box.end && box.u8[box.p] !== 0x0A && box.u8[box.p] !== 0x0D) box.p++;
      continue;
    }
    break;
  }
}
function peekCh(box) { return box.p < box.end ? String.fromCharCode(box.u8[box.p]) : ''; }

function parseValue(box) {
  skipWs(box);
  const c = peekCh(box);
  if (c === '<') return box.u8[box.p + 1] === 0x3C /* << */ ? parseDict(box) : parseHexStr(box);
  if (c === '(') return parseLitStr(box);
  if (c === '[') {
    box.p++;
    const arr = [];
    for (;;) {
      skipWs(box);
      if (peekCh(box) === ']' || box.p >= box.end) { box.p++; break; }
      const before = box.p;
      arr.push(parseValue(box));
      if (box.p === before) break; // 防御：游标未前进则终止，杜绝 for(;;) 原地死循环
    }
    return arr;
  }
  if (c === '/') return parseName(box);
  if (/[0-9.+-]/.test(c)) return parseNumberOrRef(box);
  // 关键字 true/false/null 及无法识别的 token
  let k = '';
  while (box.p < box.end && /[A-Za-z]/.test(peekCh(box))) { k += peekCh(box); box.p++; }
  if (k === 'true') return true;
  if (k === 'false') return false;
  if (k === 'null') return null;
  // 保证游标必然前进：既非已知结构、又没吃到字母 token（k 为空）时，
  // 直接跳过当前无法识别的字节。否则上层 parseDict / 数组的 for(;;) 会在同一位置反复调用本函数死循环（模拟器无响应）。
  if (!k && box.p < box.end) box.p++;
  return k; // 内容流算子等场景需要原样关键字
}

// 数字，或「12 0 R」间接引用（前瞻回退实现）
function parseNumberOrRef(box) {
  let s = '';
  const start = box.p;
  while (box.p < box.end && /[0-9.+-]/.test(peekCh(box))) { s += peekCh(box); box.p++; }
  if (/^[+-]?\d+$/.test(s)) {
    const save = box.p;
    skipWs(box);
    let s2 = '';
    const s2Start = box.p;
    while (box.p < box.end && /[0-9+-]/.test(peekCh(box))) { s2 += peekCh(box); box.p++; }
    if (s2 && /^[+-]?\d+$/.test(s2)) {
      skipWs(box);
      if (peekCh(box) === 'R' && !/[A-Za-z]/.test(String.fromCharCode(box.u8[box.p + 1] || 0))) {
        box.p++;
        return { __ref: { n: Number(s), g: Number(s2) } };
      }
    }
    box.p = save;
    if (s2Start !== save) { /* 回退到数字之后 */ }
  }
  const n = Number(s);
  return isNaN(n) ? s : n;
}

function parseName(box) {
  box.p++; // 跳过 /
  let s = '';
  while (box.p < box.end) {
    const c = peekCh(box);
    if (/[#0-9A-Za-z._\-+<>=()[\]{}%&;:$@!'~^*?]/.test(c)) {
      if (c === '#' && box.p + 2 < box.end) { // #XX 十六进制转义
        s += String.fromCharCode(parseInt(ascii(box.u8, box.p + 1, 2), 16));
        box.p += 3;
        continue;
      }
      s += c; box.p++;
    } else break;
  }
  return { __name: s };
}

function parseDict(box) {
  box.p += 2; // <<
  const d = {};
  for (;;) {
    skipWs(box);
    if (ascii(box.u8, box.p, 2) === '>>') { box.p += 2; break; }
    if (box.p >= box.end) break;
    if (peekCh(box) !== '/') { const b0 = box.p; parseValue(box); if (box.p === b0) break; continue; } // 容错：跳过非键 token（游标未前进则退出防死循环）
    const key = parseName(box).__name;
    const val = parseValue(box);
    if (d[key] !== undefined) d[key] = Array.isArray(d[key]) && Array.isArray(val) ? d[key] : val; // 重复键后者覆盖
    else d[key] = val;
  }
  d.__dict = true;
  return d;
}

function parseLitStr(box) {
  box.p++; // (
  let depth = 1, s = '';
  while (box.p < box.end && depth > 0) {
    const b = box.u8[box.p];
    const c = String.fromCharCode(b);
    if (c === '\\') {
      const nx = String.fromCharCode(box.u8[box.p + 1]);
      const map = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', '(': '(', ')': ')', '\\': '\\' };
      if (map[nx] !== undefined) { s += map[nx]; box.p += 2; }
      else if (/[0-7]/.test(nx)) { // 八进制转义，最多 3 位
        let oct = ''; let i = box.p + 1;
        while (i < box.end && oct.length < 3 && /[0-7]/.test(String.fromCharCode(box.u8[i]))) { oct += String.fromCharCode(box.u8[i]); i++; }
        s += String.fromCharCode(parseInt(oct, 8)); box.p = i;
      }
      else if (nx === '\n') box.p += 2; // 行延续
      else { s += nx; box.p += 2; }
      continue;
    }
    if (c === '(') depth++;
    if (c === ')') { depth--; if (depth === 0) { box.p++; break; } }
    s += c; box.p++;
  }
  return { __str: s, src: 'lit' };
}

function parseHexStr(box) {
  box.p++; // <（调用方均已定位在 '<'，只前进 1，否则吃掉首个 hex 字符）
  let h = '';
  while (box.p < box.end && box.u8[box.p] !== 0x3E /* > */) {
    const c = String.fromCharCode(box.u8[box.p]);
    if (/[0-9A-Fa-f]/.test(c)) h += c;
    box.p++;
  }
  box.p++; // >
  if (h.length % 2) h += '0';
  let s = '';
  for (let i = 0; i < h.length; i += 2) s += String.fromCharCode(parseInt(h.substr(i, 2), 16));
  return { __str: s, src: 'hex' };
}

/* ---------------- 间接对象全表扫描 ---------------- */

// 扫描全部「N G obj」；startobj/endobj 配对取对象体边界，避免正文出现伪 endobj 时越界。
// 流对象分两趟处理：第一趟只记起点与字典（此时 /Length 指向的对象可能尚未登记），
// 第二趟再按 /Length 截取字节，避免二进制流里的伪 endstream 把内容流截短。
function scanObjects(u8) {
  const objs = {};
  const re = /(\d+)\s+(\d+)\s+obj/g;
  const text = latin1(u8);
  let m;
  const heads = [];
  while ((m = re.exec(text)) !== null) heads.push({ n: Number(m[1]), body: m.index + m[0].length });
  heads.forEach(function (h) {
    if (objs[h.n]) return; // 修订版本取先出现的（损坏 PDF 常见重复，够用）
    const endIdx = text.indexOf('endobj', h.body);
    const end = endIdx < 0 ? u8.length : endIdx;
    const box = { u8: u8, p: h.body, end: end };
    try {
      const value = parseValue(box);
      let stream = null;
      if (value && value.__dict && (() => { const save = box.p; skipWs(box); const ok = ascii(u8, box.p, 6) === 'stream'; box.p = save; return ok; })()) {
        skipWs(box); box.p += 6;
        if (u8[box.p] === 0x0D) box.p++;
        if (u8[box.p] === 0x0A) box.p++;
        // raw 留空，由第二趟统一截取
        stream = { raw: null, dict: value, start: box.p, bound: end };
        box.p = end;
      }
      objs[h.n] = { value: value, stream: stream };
    } catch (e) { /* 单对象解析失败不影响其他对象 */ }
  });
  Object.keys(objs).forEach(function (n) {
    const st = objs[n].stream;
    if (!st) return;
    const len = resolveLength(objs, st.dict);
    // /Length 可信范围：允许少量尾部行尾符误差，越界太多则视为伪值，退回 endstream 定位
    const sEnd = (len >= 0 && st.start + len <= st.bound + 8)
      ? Math.min(st.start + len, u8.length)
      : findEndstream(text, st.start, st.bound);
    st.raw = u8.subarray(st.start, sEnd);
  });
  return objs;
}

// /Length 可为直接数字，或「N 0 R」间接引用（已全表扫描完成，此时必能查到）
function resolveLength(objs, dict) {
  let v = dict && dict.Length;
  if (v && v.__ref) v = objs[v.__ref.n] ? objs[v.__ref.n].value : null;
  return (typeof v === 'number' && v >= 0) ? Math.floor(v) : -1;
}

function findEndstream(text, from, end) {
  const idx = text.indexOf('endstream', from);
  if (idx < 0 || idx > end) return end;
  // endstream 前的行尾符不计入流数据
  let s = idx;
  if (text.charCodeAt(s - 1) === 0x0A) s--;
  if (text.charCodeAt(s - 1) === 0x0D) s--;
  return s;
}

function latin1(u8) {
  // 分块 fromCharCode，避免大文件 String.fromCharCode(...spread) 爆栈
  let s = '';
  const CHUNK = 8192;
  for (let i = 0; i < u8.length; i += CHUNK) s += String.fromCharCode.apply(null, u8.subarray(i, Math.min(i + CHUNK, u8.length)));
  return s;
}

/* ---------------- 对象访问 ---------------- */

function mkStore(objs) {
  // 字典值→对象号 反查表：Contents 被 deref 解析后仍能找到其流主体
  const valOf = new Map();
  Object.keys(objs).forEach(function (n) {
    const o = objs[n];
    if (o.stream && o.value && o.value.__dict && !valOf.has(o.value)) valOf.set(o.value, Number(n));
  });
  const streamOf = function (v) {
    const n = v && v.__dict ? valOf.get(v) : undefined;
    return n !== undefined && objs[n] ? objs[n].stream : null;
  };
  const store = {
    deref: function (v) {
      if (v && typeof v === 'object' && v.__ref) return objs[v.__ref.n] ? objs[v.__ref.n].value : null;
      return v;
    },
    // 取页内容流字节（可能是数组多段流，逐个解码后拼接）
    contentBytes: function (pageDict) {
      let c = pageDict.Contents;
      const parts = [];
      (Array.isArray(c) ? c : [c]).forEach(function (item) {
        const o = (item && item.__ref) ? objs[item.__ref.n] : null;
        const stream = o ? o.stream : streamOf(store.deref(item));
        if (stream) parts.push(decodeStream(stream));
      });
      const total = parts.reduce(function (a, b) { return a + b.length; }, 0);
      const all = new Uint8Array(total);
      let off = 0;
      parts.forEach(function (p) { all.set(p, off); off += p.length; });
      return all;
    },
    objs: objs
  };
  return store;
}

// 流解码：FlateDecode 先走 zip.inflate（自动识别 zlib 头），失败退回 inflateRaw，
// 仍失败则返回原始字节（宁可少提取也不抛断整页）；其他滤镜原样透传，文本算子解析会自动跳过二进制
function decodeStream(stream) {
  let f = stream.dict.Filter;
  f = f && f.__name ? f.__name : (Array.isArray(f) && f[0] && f[0].__name) || '';
  if (/FlateDecode|Fl/.test(String(f))) {
    try { return zip.inflate(stream.raw, 0); } catch (e) { /* 继续降级 */ }
    try { return zip.inflateRaw(stream.raw, 0, 0); } catch (e) { return stream.raw; }
  }
  return stream.raw;
}

// PDF 1.5 对象流（ObjStm）：xref 为流型时，页树/字典对象被打包在一条流里，
// 不展开就拿不到 Page 对象 → 报「未能定位任何页面」。
// 头部为 N 对「对象号 偏移」，偏移相对 First；逐个解出并登记缺失的对象号（不覆盖已有直接对象）。
function expandObjStreams(objs) {
  Object.keys(objs).forEach(function (n) {
    const o = objs[n];
    if (!o.stream || !o.value || !o.value.__dict) return;
    if (!(o.value.Type && o.value.Type.__name === 'ObjStm')) return;
    const N = typeof o.value.N === 'number' ? o.value.N : -1;
    const First = typeof o.value.First === 'number' ? o.value.First : -1;
    if (!(N > 0 && N <= 100000)) return;
    let bytes;
    try { bytes = decodeStream(o.stream); } catch (e) { return; }
    if (!bytes || !bytes.length) return;
    const text = latin1(bytes);
    // 读头部数字对（全为非负整数，不需要走 parseNumberOrRef 的间接引用前瞻）
    const pairs = [];
    let p = 0;
    for (let i = 0; i < N * 2; i++) {
      while (p < text.length && /[\s]/.test(text[p])) p++;
      let s = '';
      while (p < text.length && /[0-9]/.test(text[p])) { s += text[p]; p++; }
      if (!s) return;
      pairs.push(Number(s));
    }
    if (First < 0 || First >= bytes.length) return;
    for (let i = 0; i < N; i++) {
      const num = pairs[i * 2];
      const off = pairs[i * 2 + 1];
      if (objs[num] !== undefined) continue;
      const nextOff = i + 1 < N ? pairs[i * 2 + 3] : bytes.length - First;
      const from = First + off;
      const to = Math.min(bytes.length, First + Math.max(off, nextOff));
      if (!(from >= 0 && to > from)) continue;
      try {
        const value = parseValue({ u8: bytes, p: from, end: to });
        if (value === '' || value === null || value === undefined) continue;
        objs[num] = { value: value, stream: null };
      } catch (e) { /* 单个内包对象失败不影响同流其他对象 */ }
    }
  });
}

/* ---------------- 页树收集 ---------------- */

function collectPages(store, node, out, depth) {
  if (depth > 50 || out.length > 5000) return;
  const d = store.deref(node);
  if (!d || !d.__dict) return;
  const type = d.Type && d.Type.__name;
  if (type === 'Page') { out.push(d); return; }
  const kids = store.deref(d.Kids);
  if (Array.isArray(kids)) { kids.forEach(function (k) { collectPages(store, k, out, depth + 1); }); return; }
  // 兜底：无 Kids 的单页根
  if (type === 'Pages') {
    const count = d.Count;
    if (typeof count === 'number' && !kids) return;
  }
}

/* ---------------- 文本解释器（内容流） ---------------- */

// 词法切分：字符串 (…)  <…> 视为整体，[ ] 数组内部逐 token，其余按空白/名字/数字/算子。
// text 与其字节视图 tbytes 成对传入，避免逐字符串 token 时重复重建字节数组。
function tokenize(text, tbytes) {
  const toks = [];
  let i = 0;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    if (WS.indexOf(c.charCodeAt(0)) >= 0) { i++; continue; }
    if (c === '%') { while (i < n && text[i] !== '\n' && text[i] !== '\r') i++; continue; }
    if (c === '(') {
      const box = { u8: tbytes, p: i, end: n };
      const v = parseLitStr(box);
      toks.push({ t: 'litstr', v: v });
      i = box.p;
      continue;
    }
    if (c === '<' && text[i + 1] !== '<') {
      const box = { u8: tbytes, p: i, end: n };
      const v = parseHexStr(box);
      toks.push({ t: 'hexstr', v: v });
      i = box.p;
      continue;
    }
    if (c === '[') { toks.push({ t: '[', v: '' }); i++; continue; }
    if (c === ']') { toks.push({ t: ']', v: '' }); i++; continue; }
    if (c === '/' && text[i + 1] === '/') { i++; continue; } // 伪名字容错
    if (c === '/') {
      let s = ''; i++;
      while (i < n && isNameCh2(text[i])) { s += text[i]; i++; }
      toks.push({ t: 'name', v: s });
      continue;
    }
    if (/[0-9.+-]/.test(c)) {
      let s = '';
      while (i < n && /[0-9.+-]/.test(text[i])) { s += text[i]; i++; }
      toks.push({ t: 'num', v: s });
      continue;
    }
    // 字母 token：算子或 true/false/null
    let s = '';
    while (i < n && /[A-Za-z'"*]/.test(text[i])) { s += text[i]; i++; }
    if (s) toks.push({ t: 'op', v: s });
    else i++; // 无法识别字符跳过
  }
  return toks;
}
function isNameCh2(c) { return !/[\s()\[\]<>/{}]/.test(c); }

// 字符串 → 文本：CID 字体按 UTF-16BE（Identity）；其余 latin1（近似 WinAnsi）
function decodeStr(strObj, font) {
  const s = strObj.__str;
  if (font && font.cid) {
    if (font.identity) {
      let out = '';
      for (let i = 0; i + 1 < s.length; i += 2) out += String.fromCharCode(((s.charCodeAt(i) << 8) | s.charCodeAt(i + 1)) >>> 0);
      return out;
    }
    // CID 但非 Identity：无 CMap 不可还原，以 ? 标注（宁缺毋滥）
    let out = '';
    for (let i = 0; i + 1 < s.length; i += 2) out += '?';
    return out;
  }
  return s;
}

function fontMap(store, pageDict) {
  const fonts = {};
  const res = store.deref(pageDict.Resources);
  const fr = res && store.deref(res.Font);
  if (fr && fr.__dict) {
    Object.keys(fr).forEach(function (name) {
      if (name === '__dict') return;
      const fd = store.deref(fr[name]);
      if (!fd || !fd.__dict) return;
      const sub = (fd.Subtype && fd.Subtype.__name) || '';
      let encName = '';
      const enc = store.deref(fd.Encoding);
      if (enc && enc.__name) encName = enc.__name;
      else if (enc && enc.__dict && enc.BaseEncoding) encName = String(enc.BaseEncoding.__name || '');
      // Type0 复合字体：DescendantFonts 的 CIDType 与 Encoding 共同决定
      const df = store.deref(fd.DescendantFonts);
      const cid0 = Array.isArray(df) ? store.deref(df[0]) : null;
      fonts[name] = {
        cid: /CIDFontType/.test((cid0 && cid0.Subtype && cid0.Subtype.__name) || sub),
        identity: /Identity/.test(encName)
      };
    });
  }
  return fonts;
}

/* ---------------- 顶层入口 ---------------- */

// ArrayBuffer → { pages: [string], encrypted: bool, hasText: bool, version: string }
function parsePdf(buffer) {
  const u8 = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const head = ascii(u8, 0, 8);
  if (head.indexOf('%PDF-') !== 0) throw new Error('文件头不是 %PDF，可能已损坏');
  const version = head.replace('%PDF-', '').trim();
  const text = latin1(u8);
  if (/\/Encrypt\s+\d+\s+\d+\s+obj|\/Encrypt\s*<</.test(text)) {
    // 检测加密字典存在即拒绝：解密需要完整算法栈，超出纯前端小工具边界
    if (/\/Encrypt\s+\d+\s+\d+\s+R/.test(text)) throw new Error('此 PDF 已加密，暂不支持阅读');
  }
  const objs = scanObjects(u8);
  expandObjStreams(objs);   // 先展开对象流再建访问器，使 xref 流型 PDF 的页树可被完整收集
  const store = mkStore(objs);
  // 找 Catalog：优先正文里 /Type/Catalog 的对象，退回线性扫描 Root 引用
  let catalog = null;
  Object.keys(objs).forEach(function (n) {
    const o = objs[n];
    if (!catalog && o.value && o.value.__dict && o.value.Type && o.value.Type.__name === 'Catalog') catalog = o.value;
  });
  if (!catalog) throw new Error('未找到文档目录（Catalog），文件可能不完整');
  const pages = [];
  collectPages(store, catalog.Pages, pages, 0);
  if (!pages.length) throw new Error('未能定位任何页面');
  const out = [];
  let hasText = false;
  for (let i = 0; i < pages.length; i++) {
    let txt = '';
    try {
      const contentBytes = store.contentBytes(pages[i]);
      const rows = [];
      // latin1 同时供词法切分与字符串取字节，两者严格同源
      extractTextInto(store, pages[i], latin1(contentBytes), rows);
      txt = rows.join('\n');
    } catch (e) { txt = ''; }
    if (txt.replace(/\s/g, '') !== '') hasText = true;
    out.push(txt);
  }
  return { pages: out, hasText: hasText, version: version };
}

// 统一提取入口：token 流 → 行数组（绑定 Tf、处理 TJ/Tj/'/"、Td 断行）
function extractTextInto(store, pageDict, contentText, rows) {
  const tbytes = new Uint8Array(contentText.length);
  for (let i = 0; i < contentText.length; i++) tbytes[i] = contentText.charCodeAt(i) & 0xFF;
  const toks = tokenize(contentText, tbytes);
  const fonts = fontMap(store, pageDict);
  let curFont = null;
  const names = [];
  let pendStr = null;
  let arr = null;
  let line = '';
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.t === 'name') { names.push(t.v); if (names.length > 8) names.shift(); continue; }
    if (t.t === 'litstr' || t.t === 'hexstr') {
      if (arr) arr.push({ str: t.v });
      else pendStr = t.v;
      continue;
    }
    if (t.t === '[') { arr = []; continue; }
    if (t.t === ']') { if (arr) { arr.forEach(function (it) { if (it.str) line += decodeStr(it.str, curFont); else if (it.num <= -200) line += ' '; }); arr = null; } continue; }
    if (t.t === 'num') { if (arr) arr.push({ num: Number(t.v) }); continue; }
    if (t.t === 'op') {
      const op = t.v;
      if (op === 'Tf') { curFont = fonts[names[names.length - 1]] || null; continue; }
      if (op === 'Tj') { if (pendStr) { line += decodeStr(pendStr, curFont); pendStr = null; } continue; }
      if (op === '\'' || op === '"') {
        if (line) { rows.push(line); line = ''; }
        if (pendStr) { line += decodeStr(pendStr, curFont); pendStr = null; }
        continue;
      }
      if (op === 'TJ') { /* 已在 ] 时并入 */ continue; }
      if (op === 'Td' || op === 'TD' || op === 'Tm' || op === 'T*' || op === 'ET') {
        if (line) { rows.push(line); line = ''; }
        continue;
      }
    }
  }
  if (line) rows.push(line);
}

module.exports = { parsePdf: parsePdf };
