// 电键音效模块（页内专用）：拍发最怕慢半拍，所以发声走两条路。
// 首选 WebAudio：在音频时间轴上直接调度正弦波，按下即起音（延迟在毫秒级），点/划时长由时间轴保证；
// 环境不支持 WebAudio 时回退「运行时生成 700Hz 正弦 WAV → 写用户目录 → InnerAudioContext 播放」；
// 两条路都不通即置为不可用，由页面降级为灯光 + 振动反馈。自行实现 base64 与 WAV 头，不引入任何外部依赖。

const FREQ = 700;            // CW 常用听音频率
const RATE = 8000;           // 采样率：短促提示音足够，文件仅 1–5KB
const AMP = 0.3 * 32767;     // 音量幅度，避免削顶
const FADE = Math.round(RATE * 0.008); // 8ms 淡入淡出，消除爆音
const GAIN = 0.3;            // WebAudio 侧同幅度音量
const FADE_S = 0.008;        // 秒为单位的包络边界

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

// 字节数组 → base64（小程序无浏览器 btoa，手写三字节组四字符）
function bytesToBase64(bytes) {
  let out = '';
  const len = bytes.length;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < len ? bytes[i + 1] : 0;
    const b2 = i + 2 < len ? bytes[i + 2] : 0;
    out += BASE64_CHARS.charAt(b0 >> 2);
    out += BASE64_CHARS.charAt(((b0 & 3) << 4) | (b1 >> 4));
    out += i + 1 < len ? BASE64_CHARS.charAt(((b1 & 15) << 2) | (b2 >> 6)) : '=';
    out += i + 2 < len ? BASE64_CHARS.charAt(b2 & 63) : '=';
  }
  return out;
}

// 生成单频正弦采样（16bit PCM 有符号）
function toneSamples(ms) {
  const n = Math.max(1, Math.round(RATE * ms / 1000));
  const samples = new Int16Array(n);
  for (let i = 0; i < n; i++) {
    let a = AMP;
    if (i < FADE) a = AMP * i / FADE;
    else if (i > n - FADE) a = AMP * Math.max(0, (n - i)) / FADE;
    samples[i] = Math.round(a * Math.sin(2 * Math.PI * FREQ * i / RATE));
  }
  return samples;
}

// 组装 16bit 单声道 PCM WAV 文件字节
function buildWav(samples) {
  const n = samples.length;
  const buf = new ArrayBuffer(44 + n * 2);
  const view = new DataView(buf);
  function putStr(off, s) { for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i)); }
  putStr(0, 'RIFF');
  view.setUint32(4, 36 + n * 2, true);
  putStr(8, 'WAVE');
  putStr(12, 'fmt ');
  view.setUint32(16, 16, true);          // fmt 块长度
  view.setUint16(20, 1, true);           // PCM 未压缩
  view.setUint16(22, 1, true);           // 单声道
  view.setUint32(24, RATE, true);        // 采样率
  view.setUint32(28, RATE * 2, true);    // 字节率
  view.setUint16(32, 2, true);           // 块对齐
  view.setUint16(34, 16, true);          // 位深
  putStr(36, 'data');
  view.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) view.setInt16(44 + i * 2, samples[i], true);
  return new Uint8Array(buf);
}

const FILE_DOT = () => wx.env.USER_DATA_PATH + '/morse-dot.wav';
const FILE_DASH = () => wx.env.USER_DATA_PATH + '/morse-dah.wav';

let mode = '';           // 'wa' 走 WebAudio | 'inner' 走文件播放 | '' 尚未就绪
let unitMs = 70;         // 当前速度档的一个信号单位，常鸣保底时长要用
let waCtx = null;
let waBad = false;       // 探测过且不可用，不再重复尝试
let side = null;         // 正在常鸣的 {osc, gain, at}（按住期间持续发声）
let innerOff = true;     // 文件链路是否不可用
let preparedUnit = -1;   // 已生成音效对应的单位时长（WPM 变化时需要重生成）
let ctxDot = null;
let ctxDash = null;

/* ---------- 路线一：WebAudio 即时调度 ---------- */
// 懒建音频上下文：小程序基础库低版本没有该 API，探测一次失败就永久走回退，避免每次按键都试错
function waReady() {
  if (waCtx) return true;
  if (waBad) return false;
  if (typeof wx !== 'object' || typeof wx.createWebAudioContext !== 'function') { waBad = true; return false; }
  try {
    waCtx = wx.createWebAudioContext();
  } catch (e) {
    waCtx = null;
  }
  if (!waCtx || typeof waCtx.createOscillator !== 'function' || typeof waCtx.createGain !== 'function' || !waCtx.destination) {
    waCtx = null;
    waBad = true;
    return false;
  }
  // 部分机型新建上下文处于挂起态，resume 不了就当作不可用
  try { if (typeof waCtx.resume === 'function' && waCtx.state === 'suspended') waCtx.resume(); } catch (e) {}
  return true;
}

// 开一个振荡器，返回 {osc, gain}；包络避免爆音；失败即判 WebAudio 不可用
function waOpen() {
  try {
    const osc = waCtx.createOscillator();
    const gain = waCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = FREQ;
    gain.gain.setValueAtTime(0, waCtx.currentTime);
    osc.connect(gain);
    gain.connect(waCtx.destination);
    return { osc: osc, gain: gain };
  } catch (e) {
    waBad = true;
    waCtx = null;
    mode = '';
    return null;
  }
}

// 在 at 秒起、dur 秒后收尾：先淡入、保持、再淡出，然后停止并断开，防止节点堆积
function waClose(node, at, dur) {
  const end = Math.max(at + 0.01, at + dur);
  try {
    node.gain.gain.setValueAtTime(GAIN, at + FADE_S);
    node.gain.gain.setValueAtTime(GAIN, Math.max(at + FADE_S, end - FADE_S));
    node.gain.gain.linearRampToValueAtTime(0, end);
    node.osc.stop(end + 0.005);
  } catch (e) {
    try { node.osc.stop(0); } catch (e2) {}
  }
  // 低版本基础库不一定回调 onended，用定时器兜底断开，避免节点越积越多
  let cleared = false;
  function clear() { if (cleared) return; cleared = true; try { node.osc.disconnect(); node.gain.disconnect(); } catch (e) {} }
  try { node.osc.onended = clear; } catch (e) {}
  setTimeout(clear, (end - at) * 1000 + 120);
}

// 一次性音：点 1 单位、划 3 单位，按下这一刻就在时间轴上排好
function waBlip(ms) {
  const node = waOpen();
  if (!node) return false;
  const at = waCtx.currentTime + 0.002;
  node.gain.gain.linearRampToValueAtTime(GAIN, at + FADE_S);
  try { node.osc.start(at); } catch (e) { return false; }
  waClose(node, at, ms / 1000);
  return true;
}

// 常鸣起：按住电键的瞬间就响，松手才收尾（真实电键的听感，不跟手的问题出在这里）
function toneBegin() {
  if (!waReady()) return false;
  mode = 'wa';
  if (side) return true;
  const node = waOpen();
  if (!node) return false;
  const at = waCtx.currentTime;
  node.gain.gain.linearRampToValueAtTime(GAIN, at + FADE_S);
  try { node.osc.start(at); } catch (e) { return false; }
  side = { node: node, at: at };
  return true;
}

// 常鸣止：至少响满 minMs（快速误触也听得清是点），返回是否真的响过
function toneEnd(minMs) {
  if (!side) return false;
  const s = side;
  side = null;
  if (mode !== 'wa' || !waCtx) return true;
  let held = 0;
  try { held = waCtx.currentTime - s.at; } catch (e) { held = (minMs || 0) / 1000; }
  waClose(s.node, s.at, Math.max(held, (minMs || 0) / 1000));
  return true;
}

// 立即静音（切页、停止播放时用）
function kill() {
  if (!side) return;
  const s = side;
  side = null;
  try { s.node.osc.stop(0); } catch (e) {}
  try { s.node.osc.disconnect(); s.node.gain.disconnect(); } catch (e) {}
}

/* ---------- 路线二：WAV 文件 + InnerAudioContext（回退） ---------- */
function makePlayer(filePath) {
  const ctx = wx.createInnerAudioContext();
  ctx.src = filePath;
  ctx.volume = 0.9;
  try { ctx.onError(() => { innerOff = true; }); } catch (e) {}
  return ctx;
}

// 写一个音效文件；成功后返回路径
function writeTone(filePath, ms, cb) {
  let b64 = '';
  try {
    b64 = bytesToBase64(buildWav(toneSamples(ms)));
  } catch (e) { cb(false); return; }
  try {
    wx.getFileSystemManager().writeFile({
      filePath: filePath,
      data: b64,
      encoding: 'base64',
      success: () => cb(true),
      fail: () => cb(false)
    });
  } catch (e) { cb(false); }
}

// 生成点/划两个音效并准备播放器；unitMs 未变化时直接回调，done(ok) 中 false 表示需降级
function prepareInner(done) {
  const cb = done || function () {};
  if (preparedUnit === unitMs && !innerOff) { cb(true); return; }
  const dashMs = unitMs * 3;
  writeTone(FILE_DOT(), unitMs, (okDot) => {
    if (!okDot) { preparedUnit = -1; innerOff = true; cb(false); return; }
    writeTone(FILE_DASH(), dashMs, (okDash) => {
      if (!okDash) { preparedUnit = -1; innerOff = true; cb(false); return; }
      if (!ctxDot) { try { ctxDot = makePlayer(FILE_DOT()); } catch (e) { ctxDot = null; } }
      if (!ctxDash) { try { ctxDash = makePlayer(FILE_DASH()); } catch (e) { ctxDash = null; } }
      innerOff = !(ctxDot && ctxDash);
      preparedUnit = innerOff ? -1 : unitMs;
      cb(!innerOff);
    });
  });
}

// 播放一个单位符号音；先回到文件头再播，保证连续拍发都能出声
function playInner(kind) {
  const ctx = kind === 'dash' ? ctxDash : ctxDot;
  if (!ctx) return false;
  try {
    ctx.stop();
  } catch (e) {}
  try {
    ctx.seek(0);
    ctx.play();
  } catch (e) { innerOff = true; return false; }
  return true;
}

/* ---------- 对外统一入口 ---------- */
// 就绪检查：能用 WebAudio 就立刻可用（无需写文件），否则生成 WAV；unitMs 变化时重建文件链路
function prepare(ms, done) {
  const cb = done || function () {};
  unitMs = ms || unitMs;
  if (waReady()) { mode = 'wa'; preparedUnit = -1; cb(true); return; }
  mode = 'inner';
  prepareInner(cb);
}

// 播放一次性符号音
function play(kind) {
  if (mode !== 'wa' && waReady()) { mode = 'wa'; preparedUnit = -1; }
  if (mode === 'wa') return waBlip(kind === 'dash' ? unitMs * 3 : unitMs);
  if (mode === 'inner' && !innerOff) return playInner(kind);
  return false;
}

function isOff() {
  if (mode === 'wa') return false;
  if (mode === 'inner') return innerOff;
  return false;   // 还没 prepare 过：先当作可用，真正发不出声时由 play 返回 false 触发降级
}

// 停掉当前发声并释放实例（页面 onUnload 调用）
function destroy() {
  kill();
  [ctxDot, ctxDash].forEach((ctx) => {
    if (!ctx) return;
    try { ctx.stop(); } catch (e) {}
    try { ctx.destroy(); } catch (e) {}
  });
  ctxDot = null;
  ctxDash = null;
  preparedUnit = -1;
  mode = '';
  if (waCtx) {
    try { if (typeof waCtx.close === 'function') waCtx.close(); } catch (e) {}
    waCtx = null;
  }
}

module.exports = {
  prepare: prepare,
  play: play,
  toneBegin: toneBegin,
  toneEnd: toneEnd,
  kill: kill,
  isOff: isOff,
  destroy: destroy
};
