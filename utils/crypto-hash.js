// 纯 JS 哈希算法库：MD5 / SHA-1 / SHA-256，仅服务「哈希计算」等工具页，不承载页面逻辑。
// 为什么手写而不是引 npm：项目规范约定纯原生、零依赖；这三个算法公开且实现稳定，
// 全部以 Uint8Array 按字节处理，中文等多字节内容统一先转 UTF-8。

/* ---------- 通用工具 ---------- */

// UTF-8 编码：优先用 TextEncoder（小程序基础库已支持），异常时手工编码兜底。
function utf8Bytes(str) {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str);
  }
  const bytes = [];
  for (let i = 0; i < str.length; i++) {
    let code = str.charCodeAt(i);
    // 代理对（emoji 等）合并为一个码点
    if (code >= 0xD800 && code <= 0xDBFF && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      if (next >= 0xDC00 && next <= 0xDFFF) {
        code = ((code - 0xD800) << 10) + (next - 0xDC00) + 0x10000;
        i += 1;
      }
    }
    if (code < 0x80) bytes.push(code);
    else if (code < 0x800) bytes.push(0xC0 | (code >> 6), 0x80 | (code & 63));
    else if (code < 0x10000) bytes.push(0xE0 | (code >> 12), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
    else bytes.push(0xF0 | (code >> 18), 0x80 | ((code >> 12) & 63), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
  }
  return new Uint8Array(bytes);
}

// 32 位整数循环左移（MD5 / SHA-1 使用）
function rotl32(x, n) {
  return ((x << n) | (x >>> (32 - n))) >>> 0;
}

// 32 位整数循环右移（SHA-256 使用）
function rotr32(x, n) {
  return ((x >>> n) | (x << (32 - n))) >>> 0;
}

// 字节数组转小写十六进制字符串
function toHex(bytes) {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
  }
  return hex;
}

/* ---------- MD5（RFC 1321，小端 32 位字） ---------- */

// 每轮左移位数与正弦常量表 K[i] = floor(|sin(i+1)| * 2^32)
const MD5_S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
const MD5_K = (function () {
  const k = [];
  for (let i = 0; i < 64; i++) k[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
  return k;
})();

// 计算 MD5，输入字符串，返回 32 位小写十六进制
function md5(str) { return md5Bytes(utf8Bytes(str)); }

// 按字节计算 MD5，供文件等二进制摘要使用
function md5Bytes(msg) {
  const bitLenLo = (msg.length * 8) >>> 0;
  const bitLenHi = Math.floor(msg.length / 536870912) >>> 0; // (length*8) / 2^32 的高 32 位
  // 填充：追加 0x80，补零至 length % 64 === 56，最后 8 字节为小端比特长度
  const padLen = ((msg.length % 64) < 56 ? 56 : 120) - (msg.length % 64);
  const bytes = new Uint8Array(msg.length + padLen + 8);
  bytes.set(msg);
  bytes[msg.length] = 0x80;
  const dv = new DataView(bytes.buffer);
  dv.setUint32(bytes.length - 8, bitLenLo, true);
  dv.setUint32(bytes.length - 4, bitLenHi, true);

  let a0 = 0x67452301, b0 = 0xEFCDAB89, c0 = 0x98BADCFE, d0 = 0x10325476;
  const m = new Uint32Array(16);
  for (let offset = 0; offset < bytes.length; offset += 64) {
    for (let i = 0; i < 16; i++) m[i] = dv.getUint32(offset + i * 4, true);
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      // 标准 MD5 非线性函数选择：按轮次切换 F/G/H/L
      let F, g;
      if (i < 16) { F = (B & C) | (~B & D); g = i; }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + MD5_K[i] + m[g]) >>> 0;
      A = D; D = C; C = B;
      B = (B + rotl32(F, MD5_S[i])) >>> 0;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }
  // 输出为小端字节序，与业界摘要一致
  const out = new Uint8Array(16);
  const outDv = new DataView(out.buffer);
  outDv.setUint32(0, a0, true); outDv.setUint32(4, b0, true);
  outDv.setUint32(8, c0, true); outDv.setUint32(12, d0, true);
  return toHex(out);
}

/* ---------- SHA-1（FIPS 180-4，大端 32 位字） ---------- */

function sha1(str) { return sha1Bytes(utf8Bytes(str)); }

function sha1Bytes(msg) {
  const bytes = padMessage(msg, 8, false);
  const dv = new DataView(bytes.buffer);
  let h0 = 0x67452301, h1 = 0xEFCDAB89, h2 = 0x98BADCFE, h3 = 0x10325476, h4 = 0xC3D2E1F0;
  const w = new Uint32Array(80);
  for (let offset = 0; offset < bytes.length; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(offset + i * 4, false);
    // 消息扩展：W[t] = ROTL(W[t-3] ^ W[t-8] ^ W[t-14] ^ W[t-16], 1)
    for (let i = 16; i < 80; i++) w[i] = rotl32(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    let a = h0, b = h1, c = h2, d = h3, e = h4;
    for (let i = 0; i < 80; i++) {
      // 四轮常量与函数：0-19/40-59/60-79 段与 SHA-256 不同，注意 K 值
      let f, k;
      if (i < 20) { f = (b & c) | (~b & d); k = 0x5A827999; }
      else if (i < 40) { f = b ^ c ^ d; k = 0x6ED9EBA1; }
      else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8F1BBCDC; }
      else { f = b ^ c ^ d; k = 0xCA62C1D6; }
      const temp = (rotl32(a, 5) + f + e + k + w[i]) >>> 0;
      e = d; d = c; c = rotl32(b, 30); b = a; a = temp;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0; h4 = (h4 + e) >>> 0;
  }
  const out = new Uint8Array(20);
  const outDv = new DataView(out.buffer);
  [h0, h1, h2, h3, h4].forEach(function (h, i) { outDv.setUint32(i * 4, h, false); });
  return toHex(out);
}

/* ---------- SHA-256（FIPS 180-4） ---------- */

// K 常量与初始哈希值不手抄，改按标准定义运行时精确推导，消除抄表错误风险：
// K[t] = 前 64 个质数立方根小数部分的前 32 位；H[i] = 前 8 个质数平方根小数部分的前 32 位。
// 整数立方根 floor(cbrt(n))：用二分查找保证精确。为什么不用牛顿迭代：
// BigInt 除法向下取整会让迭代在真值附近停在高位的不动点，首次实测即出错；
// 常量只在加载时对 64 个小整数算一次，二分开销可忽略，正确性优先。
function icbrt(n) {
  if (n < 0n) throw new Error('icbrt: negative input');
  if (n === 0n) return 0n;
  // 上界：2^ceil(bitlen/3)，保证 hi^3 > n
  let hi = 1n;
  while (hi * hi * hi <= n) hi <<= 1n;
  let lo = hi >> 1n;
  while (lo < hi) {
    const mid = (lo + hi + 1n) >> 1n;
    if (mid * mid * mid <= n) lo = mid; else hi = mid - 1n;
  }
  return lo;
}

function firstPrimes(count) {
  const primes = [];
  for (let n = 2; primes.length < count; n++) {
    let isPrime = true;
    for (let d = 2; d * d <= n; d++) { if (n % d === 0) { isPrime = false; break; } }
    if (isPrime) primes.push(n);
  }
  return primes;
}

// 取平方根小数部分高 32 位：在 2^72 定点精度下对 N = p*2^144 开整数根 x=floor(sqrt(N))，
// 则 x ≈ sqrt(p)*2^72，小数部分 = x - floor(sqrt(p))*2^72，右移 (72-32) 位即得 32 位头部。
function sha256Constants() {
  const SCALE_BITS = 72;
  const K = firstPrimes(64).map(function (p) {
    // cbrt 在 3*SCALE_BITS 扩展下得到 floor(cbrt(p)*2^72)，减整数部分后取高 32 位
    const scaled = icbrt(BigInt(p) << BigInt(3 * SCALE_BITS));
    let ip = 0n; // 整数部分 ip = floor(cbrt(p))
    while ((ip + 1n) * (ip + 1n) * (ip + 1n) <= BigInt(p)) ip += 1n;
    const frac = scaled - (ip << BigInt(SCALE_BITS));
    return Number((frac >> BigInt(SCALE_BITS - 32)) & 0xFFFFFFFFn);
  });
  const H = firstPrimes(8).map(function (p) {
    const N = BigInt(p) << BigInt(2 * SCALE_BITS);
    // 初值必须取上界：Newton 迭代从下方接近时会停在不动点 2^73 导致错值，
    // x=N 是 floor(sqrt(N)) 的平凡上界，迭代次数多但仅需一次性开销
    let x = N;
    let y = (x + N / x) >> 1n;
    while (y < x) { x = y; y = (x + N / x) >> 1n; }
    let ip = 0n; // 整数部分 ip = floor(sqrt(p))
    while ((ip + 1n) * (ip + 1n) <= BigInt(p)) ip += 1n;
    const frac = x - (ip << BigInt(SCALE_BITS));
    return Number((frac >> BigInt(SCALE_BITS - 32)) & 0xFFFFFFFFn);
  });
  return { K: K, H: H };
}

// 常量推导只在首次加载执行一次，后续哈希直接复用
const SHA256_CONST = sha256Constants();

function sha256(str) { return sha256Bytes(utf8Bytes(str)); }

function sha256Bytes(msg) {
  const bytes = padMessage(msg, 8, false);
  const dv = new DataView(bytes.buffer);
  let h = SHA256_CONST.H.slice();
  const w = new Uint32Array(64);
  for (let offset = 0; offset < bytes.length; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      // σ0 / σ1 小写西格玛扩展
      const s0 = rotr32(w[i - 15], 7) ^ rotr32(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr32(w[i - 2], 17) ^ rotr32(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
    for (let i = 0; i < 64; i++) {
      const S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + SHA256_CONST.K[i] + w[i]) >>> 0;
      const S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    const next = [a, b, c, d, e, f, g, hh];
    h = h.map(function (v, i) { return (v + next[i]) >>> 0; });
  }
  const out = new Uint8Array(32);
  const outDv = new DataView(out.buffer);
  h.forEach(function (v, i) { outDv.setUint32(i * 4, v, false); });
  return toHex(out);
}

/* ---------- SHA 系列公共填充 ---------- */

// Merkle-Damgard 填充：0x80 + 补零 + 64 位大端比特长度（hi 先于 lo）。
// tailBytes=8 表示长度字段占 8 字节；MD5 走小端分支单独处理，不在这里。
function padMessage(msg, tailBytes, littleEndian) {
  const bitLen = msg.length * 8;
  const padLen = ((msg.length % 64) < 56 ? 56 : 120) - (msg.length % 64);
  const bytes = new Uint8Array(msg.length + padLen + tailBytes);
  bytes.set(msg);
  bytes[msg.length] = 0x80;
  const dv = new DataView(bytes.buffer);
  const hi = Math.floor(bitLen / 4294967296) >>> 0;
  const lo = bitLen >>> 0;
  if (littleEndian) {
    dv.setUint32(bytes.length - 8, lo, true);
    dv.setUint32(bytes.length - 4, hi, true);
  } else {
    dv.setUint32(bytes.length - 8, hi, false);
    dv.setUint32(bytes.length - 4, lo, false);
  }
  return bytes;
}

module.exports = { md5, sha1, sha256, md5Bytes, sha1Bytes, sha256Bytes, utf8Bytes, toHex, sha256Constants };
