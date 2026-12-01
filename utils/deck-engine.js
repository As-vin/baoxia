// 确定性发牌引擎：谁是卧底等「多人各持一台手机、无后端联机」场景的公共算法库。
// 核心思想：牌组不传输，只传输一个「房间码」。房间码是发牌算法的唯一随机种子，
// 所有客户端用同一套纯函数算法，即可推导出完全一致的牌组与座位身份，无需任何后端。
//
// 设计约束（务必遵守，否则各端结果会不一致）：
// 1. 本文件内除 generateRoomCode 外所有函数必须是纯函数，禁止使用 Math.random / Date.now 等运行时随机/时间源。
// 2. 位运算统一用 Math.imul，保证 32 位整数溢出行为在各端一致。
// 3. 房间码是「自带全部参数」的复合码：模式 + 人数 + 特殊数(卧底/白鹅) + 随机种子一起编码进去，
//    因此加入方只需粘贴一个房间码即可完整还原配置，无需（也不能）再手动改人数/卧底数。
//    代价：人数/特殊数进入了种子，换人数会得到另一副牌——但加入方本就与房主同码，不受影响。

// 座位池上限：分配一次生成 0..MAX_SEATS-1 的固定排列，实际按人数从中取用。
const MAX_SEATS = 12;

// FNV-1a 32 位字符串哈希：把房间码映射成 uint32 种子。
// 用 Math.imul 代替 `*` 乘法，规避 JS 浮点导致的位溢出不可复现问题。
function hashCode(str) {
  let h = 0x811c9dc5; // FNV 偏移量
  const text = String(str || '');
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193); // FNV 素数
  }
  return h >>> 0; // 转无符号 32 位
}

// mulberry32：轻量确定性伪随机数生成器。给定同一种子，产出同一序列。
// 返回一个函数，每次调用产出 [0,1) 的浮点数。
function createRng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fisher-Yates 洗牌：基于传入的 rng 函数，返回新数组，不修改原数组。
// 因为 rng 由种子唯一决定，所以同一 seed 的洗牌结果恒定，保证跨端一致。
function shuffle(arr, rng) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

// 生成 0..n-1 的整型数组，作为座位池或待洗牌的原始序列。
function rangeOf(n) {
  const list = [];
  for (let i = 0; i < n; i++) list.push(i);
  return list;
}

// 把任意输入转成 [min,max] 之间的整数，非法回落到 fallback。供房间码打包时兜底取值。
function clamp(value, min, max, fallback) {
  const n = parseInt(value, 10);
  if (isNaN(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

// 房间码归一化：转大写、剔除非法字符（含连字符/空格）、限制长度。
// 各端加入前都会先归一化，保证大小写、空格、分隔符差异不影响解析与种子。
function normalizeRoomCode(code) {
  return String(code || '').toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 12);
}

// 房间码结构：`<模式1位><配置2位><随机种子3位>`，共 6 位字母数字（短、好读、好分享）。
//   - 模式：S = 卧底(spy)，B = 白鹅(blank)。两套模式房间码互不通用。
//   - 配置：把「人数与特殊数」合成一个整数 n = 人数*11 + 特殊数，再转 2 位 Base36（特殊数≤10<11，不串位）。
//   - 随机种子：3 位字母数字，决定本局词对、卧底词归属与座位排列。
const CODE_RE = /^([SB])([0-9A-Z]{2})([0-9A-Z]{3})$/;

// 生成一个供房主使用的完整房间码：把模式/人数/特殊数与随机种子压缩成 6 位。
// 注意：这里允许使用 Date.now/Math.random——种子部分只用于「制造一副新牌」，
// 一旦被分享出去，后续所有推导都只依赖这串完整码，与生成时刻无关，因此不影响一致性。
function generateRoomCode(config) {
  const cfg = config || {};
  const modeChar = cfg.mode === 'blank' ? 'B' : 'S';
  const player = clamp(cfg.playerCount, 3, MAX_SEATS, 6);
  const special = clamp(cfg.specialCount, 1, 10, 1);
  const cfgStr = (player * 11 + special).toString(36).toUpperCase().padStart(2, '0');
  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const seed = hashCode(String(Date.now()) + '|' + String(Math.floor(Math.random() * 1e9)));
  const rng = createRng(seed);
  let tail = '';
  for (let i = 0; i < 3; i++) tail += alphabet[Math.floor(rng() * alphabet.length)];
  return modeChar + cfgStr + tail;
}

// 解析并校验房间码。合法返回 { ok:true, mode, playerCount, specialCount, code }；非法返回 { ok:false }。
// 同时校验取值范围（人数 3-12、特殊数 ≥1 且 ≤ 人数-2），避免手滑拼出玩不了的房间。
function parseRoomCode(code) {
  const normalized = normalizeRoomCode(code);
  const m = CODE_RE.exec(normalized);
  if (!m) return { ok: false };
  const n = parseInt(m[2], 36);
  const playerCount = Math.floor(n / 11);
  const specialCount = n % 11;
  if (playerCount < 3 || playerCount > MAX_SEATS) return { ok: false };
  if (specialCount < 1 || specialCount > playerCount - 2) return { ok: false };
  return {
    ok: true,
    mode: m[1] === 'B' ? 'blank' : 'spy',
    playerCount,
    specialCount,
    code: normalized
  };
}

// 校验房间码是否合法（结构 + 取值）。加入方据此判断能否解析出完整配置。
function isValidRoomCode(code) {
  return parseRoomCode(code).ok;
}

// 依据完整房间码构建「牌组」：选定本局词对 + 随机决定哪个词是卧底词 + 生成固定座位排列。
// 纯函数：同 code + 同词库 → 同结果。pairs 由调用方（词库）传入，避免 utils 反向依赖页面。
// 房间码首字符即模式（S/B），且人数/特殊数也已编码进码里，因此直接以整串作种子即可，
// 天然实现「两套模式房间码不通用」：同一随机尾在 S/B 前缀下得到完全不同的牌。
// 需求①：词对里的两个词谁是「卧底词」不再固定，由种子再抽一次随机决定 swap。
// 返回 { code, mode, pairId, theme, common, spy, swapped, seatPermutation }。
function buildAssignment(code, pairs, mode) {
  const normalized = normalizeRoomCode(code);
  // 整串房间码（含模式/人数/特殊数/随机种子）共同决定种子。
  const rng = createRng(hashCode(normalized));
  // 未显式传入 mode 时，从房间码首字符回推，保证返回字段与实际种子一致。
  const resolvedMode = mode || (normalized.charAt(0) === 'B' ? 'blank' : 'spy');
  // 词库先按 id 字典序排定，再洗牌，保证不同端的输入顺序基准一致。
  const sortedPairs = pairs.slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  // 共享同一条 rng 流：先洗词库取第一对作本局词语，再决定 swap，最后洗座位排列。
  const pair = shuffle(sortedPairs, rng)[0];
  const swapped = rng() < 0.5; // true 表示词对里的两个词角色互换
  const common = swapped ? pair.spy : pair.common;
  const spy = swapped ? pair.common : pair.spy;
  const seatPermutation = shuffle(rangeOf(MAX_SEATS), rng);
  return { code: normalized, mode: resolvedMode, pairId: pair.id, theme: pair.theme, common, spy, swapped, seatPermutation };
}

// 从固定座位排列里，按「卧底 → 白鹅」顺序为有效座位（座位号 < playerCount）分配身份。
// 需求点②：新增白鹅（空白卡）角色，拿到白鹅的玩家没有词语，需在不知情下混淆视听。
// 因为排列由房间码唯一决定，所以只要房间码一致（模式/人数/特殊数已在码内），各端身份完全相同。
// 返回 { spySeats, blankSeats }，未列出的座位即平民。
function assignRoles(seatPermutation, playerCount, spyCount, blankCount) {
  const inRange = [];
  for (let i = 0; i < seatPermutation.length; i++) {
    if (seatPermutation[i] < playerCount) inRange.push(seatPermutation[i]);
  }
  return {
    spySeats: inRange.slice(0, spyCount),
    blankSeats: inRange.slice(spyCount, spyCount + blankCount)
  };
}

// 通用座位归属判断：某座位是否在给定列表里（复用于卧底/白鹅判定）。
function hasSeat(list, seat) {
  return (list || []).indexOf(seat) >= 0;
}

// 牌组指纹：对「模式 + 词对 id + swap + 完整座位排列」做摘要，取 6 位 Base36 大写码。
// 由于房间码整体进种子，人数/特殊数不同会得到不同牌组，指纹也会随之不同——可用来核对是否同一副牌。
function fingerprint(assignment) {
  const h = hashCode(assignment.mode + '|' + assignment.pairId + '|' + assignment.seatPermutation.join(',') + '|' + (assignment.swapped ? 1 : 0));
  return h.toString(36).toUpperCase().padStart(7, '0').slice(-6);
}

module.exports = {
  MAX_SEATS,
  hashCode,
  createRng,
  shuffle,
  normalizeRoomCode,
  generateRoomCode,
  parseRoomCode,
  isValidRoomCode,
  buildAssignment,
  assignRoles,
  hasSeat,
  fingerprint
};
