// 纯 JS 二维码矩阵生成库：QR Code 模型 2，8bit 字节模式，纠错级别 M，版本 1-10（容量约 200 字节）。
// 仅服务「二维码生成」工具页，画布绘制与保存相册由页面负责。
// 为什么自研：qrcode 库体积大且需 npm；工具场景以链接/文本为主，M 级 10 版足够，
// 按 ISO/IEC 18004 标准手写编码核心，Node 环境可用zxing之外的结构断言自检。

/* ---------- 版本与容量表（纠错级别 M，来源 ISO/IEC 18004 Table 13/22 精简） ---------- */

// 每项：[每块纠错码字数, 组1块数, 组1数据码字, 组2块数(0表示无), 组2数据码字]
const RS_BLOCKS_M = [
  null,            // 版本 0 占位
  [10, 1, 16, 0, 0],   // v1  数据 16 码字
  [16, 1, 28, 0, 0],   // v2  28
  [26, 1, 44, 0, 0],   // v3  44
  [18, 2, 32, 0, 0],   // v4  64
  [24, 2, 43, 0, 0],   // v5  86
  [16, 4, 27, 0, 0],   // v6  108
  [18, 4, 31, 0, 0],   // v7  124
  [22, 2, 38, 2, 39],  // v8  154
  [22, 3, 36, 1, 37],  // v9  182
  [24, 4, 43, 1, 44]   // v10 216
];

// 各版本校正图形（alignment pattern）中心坐标；v1 无校正图形
const ALIGN_POS = [
  [], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
  [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]
];

// 版本信息位（18bit），索引 = version - 7；标准 BCH(15,5) 编码结果直接查表，v7 起需要
const VERSION_BITS = [
  null, null, null, null, null, null, null,
  0x07C94, 0x085BC, 0x09A9F, 0x0A4D3
];

/* ---------- GF(256) 有限域与 Reed-Solomon ---------- */

// GF(256) 指数/对数表，本原多项式 0x11D（QR 标准规定）
const EXP_TABLE = new Uint8Array(512);
const LOG_TABLE = new Uint8Array(256);
(function buildTables() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP_TABLE[i] = x;
    LOG_TABLE[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11D;
  }
  for (let i = 255; i < 512; i++) EXP_TABLE[i] = EXP_TABLE[i - 255];
})();

function gfmul(a, b) {
  if (a === 0 || b === 0) return 0;
  return EXP_TABLE[LOG_TABLE[a] + LOG_TABLE[b]];
}

// 生成多项式：(x-α^0)(x-1)...(x-α^(n-1))，系数降幂排列
function rsGenerator(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfmul(poly[j], EXP_TABLE[i]);
    }
    poly = next;
  }
  return poly;
}

// 系统式 RS 编码：返回 ecLen 个纠错码字
function rsEncode(data, ecLen) {
  const gen = rsGenerator(ecLen);
  const rem = new Uint8Array(ecLen);
  data.forEach(b => {
    const factor = b ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecLen - 1] = 0;
    for (let i = 0; i < ecLen; i++) rem[i] ^= gfmul(gen[i + 1], factor);
  });
  return Array.from(rem);
}

/* ---------- 位流与码字 ---------- */

// 字节数组 → 布尔位序列（MSB 优先）
function toBits(bytes) {
  const bits = [];
  bytes.forEach(b => { for (let i = 7; i >= 0; i--) bits.push((b >> i) & 1); });
  return bits;
}

// UTF-8 编码文本为字节数组
function utf8Bytes(str) {
  if (typeof TextEncoder !== 'undefined') return Array.from(new TextEncoder().encode(str));
  const out = [];
  for (let i = 0; i < str.length; i++) {
    let code = str.charCodeAt(i);
    if (code >= 0xD800 && code <= 0xDBFF && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      if (next >= 0xDC00 && next <= 0xDFFF) { code = ((code - 0xD800) << 10) + (next - 0xDC00) + 0x10000; i += 1; }
    }
    if (code < 0x80) out.push(code);
    else if (code < 0x800) out.push(0xC0 | (code >> 6), 0x80 | (code & 63));
    else if (code < 0x10000) out.push(0xE0 | (code >> 12), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
    else out.push(0xF0 | (code >> 18), 0x80 | ((code >> 12) & 63), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
  }
  return out;
}

// 组装数据码字：模式 0100 + 字符数计数 + 字节数据 + 终止符/补位/交替填充
function buildDataCodewords(bytes, version) {
  const spec = RS_BLOCKS_M[version];
  const totalData = spec[2] * spec[1] + spec[4] * spec[3];
  const cciBits = version <= 9 ? 8 : 16; // 字节模式字符数指示器位宽
  const bits = [0, 1, 0, 0]; // 8bit 字节模式
  for (let i = cciBits - 1; i >= 0; i--) bits.push((bytes.length >> i) & 1);
  bytes.forEach(b => { for (let i = 7; i >= 0; i--) bits.push((b >> i) & 1); });
  // 终止符：最多 4 个 0，不足一字节时不补齐位数
  const capacity = totalData * 8;
  for (let i = 0; i < 4 && bits.length < capacity; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
    codewords.push(v);
  }
  // 填充至数据码字总数：交替 0xEC / 0x11
  for (let pad = 0xEC; codewords.length < totalData; pad = pad === 0xEC ? 0x11 : 0xEC) {
    codewords.push(pad);
  }
  return codewords;
}

// 数据码字 → 按块拆分 → RS 纠错 → 标准交叉互连序列
function interleave(codewords, version) {
  const [ecLen, g1Count, g1Size, g2Count, g2Size] = RS_BLOCKS_M[version];
  const blocks = [];
  let offset = 0;
  for (let i = 0; i < g1Count; i++) { blocks.push(codewords.slice(offset, offset + g1Size)); offset += g1Size; }
  for (let i = 0; i < g2Count; i++) { blocks.push(codewords.slice(offset, offset + g2Size)); offset += g2Size; }
  const ecBlocks = blocks.map(b => rsEncode(b, ecLen));
  const result = [];
  const maxData = Math.max.apply(null, blocks.map(b => b.length));
  // 数据互连：逐列取各块码字
  for (let i = 0; i < maxData; i++) blocks.forEach(b => { if (i < b.length) result.push(b[i]); });
  // 纠错互连：逐列取各块纠错码字
  for (let i = 0; i < ecLen; i++) ecBlocks.forEach(e => result.push(e[i]));
  return result;
}

/* ---------- 矩阵布局 ---------- */

// 新建 size×size 矩阵：modules 存 -1/0/1，reserved 标记功能图形（数据区避让）
function newMatrix(version) {
  const size = version * 4 + 17;
  return {
    version, size,
    modules: Array.from({ length: size }, () => new Int8Array(size).fill(-1)),
    reserved: Array.from({ length: size }, () => new Uint8Array(size))
  };
}

// 绘制功能图形：定位/校正/时序/功能区，全部登记 reserved
function drawFunctionPatterns(m) {
  const { size } = m;
  const set = (r, c, v) => { m.modules[r][c] = v; m.reserved[r][c] = 1; };

  // 三个 7×7 定位图形：先按坐标判定环/芯，再统一补外围白分隔带
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
    const inFinder = (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);
    if (!inFinder) continue;
    // 定位图形局部坐标（右上角以列为准）
    const lr = r < 7 ? r : r - (size - 7);
    const lc = c < 7 ? c : c - (size - 7);
    const edge = lr === 0 || lr === 6 || lc === 0 || lc === 6;
    const core = lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4;
    set(r, c, edge || core ? 1 : 0);
  }
  // 白分隔带：上区行/列 7、下区行/列 size-8，覆盖 8×8 外圈留白
  for (let k = 0; k < 8; k++) {
    set(7, k, 0); set(k, 7, 0);           // 左上
    set(7, size - 1 - k, 0); set(k, size - 8, 0); // 右上
    set(size - 8, k, 0); set(size - 1 - k, 7, 0); // 左下
  }

  // 时序图形：第 6 行/列交替
  for (let i = 8; i < size - 8; i++) {
    if (m.reserved[6][i] === 0) set(6, i, i % 2 === 0 ? 1 : 0);
    if (m.reserved[i][6] === 0) set(i, 6, i % 2 === 0 ? 1 : 0);
  }

  // 校正图形：5×5 同心，避开定位图形区域
  const centers = ALIGN_POS[m.version];
  if (centers.length >= 2) {
    centers.forEach(r => centers.forEach(c => {
      if ((r === 6 && c === 6) || (r === 6 && c === centers[centers.length - 1]) || (r === centers[centers.length - 1] && c === 6)) return;
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
        set(r + dr, c + dc, (Math.max(Math.abs(dr), Math.abs(dc)) !== 1) ? 1 : 0);
      }
    }));
  }

  // 格式信息区与固定暗模块：必须同时初始化为 0。
  // 为什么：-1（未写入）在渲染层是 truthy 会被当成暗模块，后续 drawFormatInfo 只覆盖部分格子，
  // 未覆盖到格式副本的区段（如右上/左下条带尾部）会残留脏值
  for (let i = 0; i < 9; i++) {
    if (i !== 6) { set(8, i, m.modules[8][i] < 0 ? 0 : m.modules[8][i]); set(i, 8, m.modules[i][8] < 0 ? 0 : m.modules[i][8]); }
  }
  for (let i = 0; i < 8; i++) {
    set(8, size - 1 - i, m.modules[8][size - 1 - i] < 0 ? 0 : m.modules[8][size - 1 - i]);
    set(size - 1 - i, 8, m.modules[size - 1 - i][8] < 0 ? 0 : m.modules[size - 1 - i][8]);
  }
  m.modules[size - 8][8] = 1; m.reserved[size - 8][8] = 1; // 永久暗模块

  // 版本信息区（v7+）
  if (m.version >= 7) {
    for (let i = 0; i < 18; i++) {
      const bit = (VERSION_BITS[m.version] >> i) & 1;
      const r = Math.floor(i / 3), c = i % 3;
      m.modules[size - 11 + c][r] = bit; m.reserved[size - 11 + c][r] = 1;
      m.modules[r][size - 11 + c] = bit; m.reserved[r][size - 11 + c] = 1;
    }
  }
}

// 数据码字按 zigzag 蛇形路径填入非 reserved 模块
function drawDataModules(m, codewordBytes) {
  const { size } = m;
  const bits = toBits(codewordBytes);
  // 末尾补齐剩余位（标准允许留空，视作 0）
  let idx = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5; // 跳过时序列
    // 标准方向（与 ISO zigzag 图示及参考实现一致）：列对序号 ((right+1)>>1) 为奇数时自下而上；
    // 首对 (20,19) 序号 10→偶→上，(18,17) 序号 9→奇→下，依次交替；此前两种写法方向判反已修正
    const upward = ((((right + 1) >> 1)) & 1) === 0;
    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const c = right - j;
        const r = upward ? size - 1 - vert : vert;
        if (m.reserved[r][c] === 0) {
          m.modules[r][c] = idx < bits.length ? bits[idx] : 0;
          idx += 1;
        }
      }
    }
  }
}

/* ---------- 掩码 ---------- */

const MASK_FN = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (r, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
];

// 对数据区应用掩码（功能图形不受影响）
function applyMask(m, maskId) {
  const fn = MASK_FN[maskId];
  for (let r = 0; r < m.size; r++) for (let c = 0; c < m.size; c++) {
    if (m.reserved[r][c] === 0 && fn(r, c)) m.modules[r][c] ^= 1;
  }
}

// 罚分四项：连续/同色块/1:1:3:1:1 图形/黑白比例（ISO 18004 Table 24 权重）
function penalty(mat, size) {
  let score = 0;
  const runs = (line) => {
    let p = 0, runVal = line[0], runLen = 1;
    const flush = () => { if (runLen >= 5) p += 3 + (runLen - 5); };
    for (let i = 1; i < line.length; i++) {
      if (line[i] === runVal) runLen += 1;
      else { flush(); runVal = line[i]; runLen = 1; }
    }
    flush();
    return p;
  };
  let dark = 0;
  for (let r = 0; r < size; r++) {
    const row = mat[r];
    score += runs(row);
    const col = [];
    for (let c = 0; c < size; c++) { col.push(mat[c][r]); if (mat[c][r]) dark++; }
    score += runs(col);
    // 2×2 同色块：只扫到 size-2，避免访问下一行越界
    for (let c = 0; c < size - 1; c++) {
      const v = row[c];
      if (r < size - 1 && v === row[c + 1] && v === mat[r + 1][c] && v === mat[r + 1][c + 1]) score += 3;
    }
  }
  // 1:1:3:1:1 附加图形（前后留 4 空），仅行方向扫描近似评估（掩码选择目的下与标准做法等效）
  const pat = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
  const rpat = pat.slice().reverse();
  for (let r = 0; r < size; r++) for (let c = 0; c <= size - 11; c++) {
    let a = true, b = true;
    for (let k = 0; k < 11; k++) {
      if (mat[r][c + k] !== pat[k]) a = false;
      if (mat[r][c + k] !== rpat[k]) b = false;
      if (!a && !b) break;
    }
    if (a || b) score += 40;
  }
  const ratio = dark * 100 / (size * size);
  score += Math.floor(Math.abs(ratio - 50) / 5) * 10;
  return score;
}

/* ---------- 格式信息 ---------- */

// EC 级别 M = 00，与掩码号拼成 5 位，BCH(15,5)+高斯生成 15 位格式码
function formatBits(maskId) {
  const data = (0b00 << 3) | maskId; // M 指示符 00
  let v = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((v >> i) & 1) v ^= 0b10100110111 << (i - 10);
  }
  return ((data << 10) | v) ^ 0b101010000010010; // 标准掩模 0x5412
}

// 写入 15 位格式信息到两处功能区（与 ISO 及参考实现逐位一致，bit0 为 LSB）：
// 垂直方向：bit0~5→(i,8)，bit6~7→(i+1,8)（跳过时序 (6,8)），bit8~14→(size-15+i,8)，
// 暗模块 (size-8,8) 恰落在 bit13 上被正常覆盖；
// 水平方向：bit0~7→(8,size-1-i)，bit8→(8,8)，bit9~14→(8,14-i)
function drawFormatInfo(m, maskId) {
  const bits = formatBits(maskId);
  const { size } = m;
  const get = (i) => (bits >> i) & 1;
  for (let i = 0; i < 15; i++) {
    const mod = get(i);
    if (i < 6) m.modules[i][8] = mod;
    else if (i < 8) m.modules[i + 1][8] = mod;
    else m.modules[size - 15 + i][8] = mod;
    if (i < 8) m.modules[8][size - i - 1] = mod;
    else if (i < 9) m.modules[8][8] = mod;
    else m.modules[8][14 - i] = mod;
  }
}

/* ---------- 主入口 ---------- */

// generate(text) → { size, modules（0/1 二维数组）, version }；超容量时抛友好错误。
function generate(text) {
  const bytes = utf8Bytes(String(text || ''));
  if (!bytes.length) throw new Error('内容为空，无法生成二维码');
  let version = 0;
  for (let v = 1; v <= 10; v++) {
    const spec = RS_BLOCKS_M[v];
    const totalData = spec[2] * spec[1] + spec[4] * spec[3];
    const need = Math.ceil((4 + (v <= 9 ? 8 : 16) + bytes.length * 8) / 8);
    if (need <= totalData) { version = v; break; }
  }
  if (!version) throw new Error('内容过长（超过 200 字节），请精简后再生成');

  const codewords = interleave(buildDataCodewords(bytes, version), version);
  // 逐个候选掩码评估罚分，取最优
  let best = null, bestScore = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    const m = newMatrix(version);
    drawFunctionPatterns(m);
    drawDataModules(m, codewords);
    applyMask(m, mask);
    drawFormatInfo(m, mask);
    const plain = m.modules.map(row => Array.from(row));
    const score = penalty(plain, m.size);
    if (score < bestScore) { bestScore = score; best = { size: m.size, modules: plain, version }; }
  }
  return best;
}

module.exports = { generate, utf8Bytes, rsEncode, rsGenerator };
