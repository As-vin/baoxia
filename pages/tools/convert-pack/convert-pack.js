// 换算计算器：分数运算、度分秒↔十进制、时间码↔秒(fps)、BPM↔音符时值、罗马数字、化学式摩尔质量。
// 均为本地纯计算；化学式解析支持括号嵌套，未收录元素给出可读提示。
const storage = require('../../../utils/storage');

const TOOL_ID = 'convert-pack';

// 各 Tab 的单位/范围说明，展示在标签行下方，降低理解成本。
const TAB_HINTS = {
  frac: '分子/分母均为整数，结果自动约分并给出带分数',
  dms: '度 0-359，分/秒 0-59，适用于经纬度与角度换算',
  timecode: '时码格式 时:分:秒:帧，帧数需小于设定帧率 fps',
  bpm: '按四分音符计算，输出全音/二分/四分/八分/十六分音符毫秒时长',
  roman: '罗马数字支持 1 - 3999，非规范写法（如 VX）会提示',
  mole: '结果单位为 g/mol，支持括号嵌套，如 Ca(OH)2'
};

function num(v) { const s = String(v == null ? '' : v).trim(); if (!s) return null; const n = Number(s); return isFinite(n) ? n : null; }
function int(v) { const n = num(v); return n === null ? null : Math.round(n); }
function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a || 1; }

// 常见元素相对原子质量（够用集，缺失会提示）
const ELEMENTS = {
  H: 1.008, He: 4.003, Li: 6.94, Be: 9.012, B: 10.81, C: 12.011, N: 14.007, O: 15.999, F: 18.998, Ne: 20.18,
  Na: 22.99, Mg: 24.305, Al: 26.983, Si: 28.085, P: 30.974, S: 32.06, Cl: 35.45, K: 39.098, Ca: 40.078,
  Sc: 44.956, Ti: 47.867, V: 50.942, Cr: 51.996, Mn: 54.938, Fe: 55.845, Co: 58.933, Ni: 58.693, Cu: 63.546,
  Zn: 65.38, Ga: 69.723, Ge: 72.63, As: 74.922, Se: 78.971, Br: 79.904, Kr: 83.798, Rb: 85.468, Sr: 87.62,
  Y: 88.906, Zr: 91.224, Mo: 95.95, Ag: 107.868, Cd: 112.414, In: 114.818, Sn: 118.71, I: 126.904, Xe: 131.293,
  Cs: 132.905, Ba: 137.327, La: 138.905, Ce: 140.116, W: 183.84, Pt: 195.084, Au: 196.967, Hg: 200.59,
  Tl: 204.38, Pb: 207.2, Bi: 208.98
};
// 递归解析化学式：返回 {mass, missing:[符号]}
function parseFormula(str) {
  let i = 0; let total = 0; const missing = [];
  function parseGroup() {
    let sum = 0;
    while (i < str.length) {
      const ch = str[i];
      if (ch === '(' || ch === '[') {
        i++; const inner = parseGroup();
        // 括号后的数字只作用于括号内基团，绝不能乘到整段累计值上
        let numStr = '';
        while (i < str.length && str[i] >= '0' && str[i] <= '9') { numStr += str[i]; i++; }
        sum += inner * (numStr ? Number(numStr) : 1);
      } else if (ch === ')' || ch === ']') { i++; break; }
      else if (ch >= 'A' && ch <= 'Z') {
        let sym = ch; i++;
        if (i < str.length && str[i] >= 'a' && str[i] <= 'z') { sym += str[i]; i++; }
        let numStr = '';
        while (i < str.length && str[i] >= '0' && str[i] <= '9') { numStr += str[i]; i++; }
        const cnt = numStr ? Number(numStr) : 1;
        if (ELEMENTS[sym] === undefined) { if (missing.indexOf(sym) === -1) missing.push(sym); }
        else sum += ELEMENTS[sym] * cnt;
      } else { i++; } // 跳过空格等
    }
    return sum;
  }
  total = parseGroup();
  return { mass: total, missing: missing };
}

// 罗马数字
function toRoman(n) {
  if (n <= 0 || n > 3999) return null;
  const vals = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  for (let k = 0; k < vals.length; k++) { while (n >= vals[k][0]) { out += vals[k][1]; n -= vals[k][0]; } }
  return out;
}
function fromRoman(s) {
  s = (s || '').toUpperCase().trim();
  if (!s) return null;
  const map = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  for (let k = 0; k < s.length; k++) {
    const cur = map[s[k]]; if (cur === undefined) return null;
    const next = map[s[k + 1]];
    if (next !== undefined && cur < next) { total -= cur; } else { total += cur; }
  }
  // 反向校验，挡掉 VX、IIII 等非规范写法
  if (toRoman(total) !== s) return null;
  return total;
}

function pad(n) { return n < 10 ? '0' + n : '' + n; }

Page({
  data: {
    isFavorite: false,
    tab: 'frac',                        // frac | dms | timecode | bpm | roman | mole
    // 分数
    a1: '1', b1: '2', a2: '1', b2: '3', op: '+',
    // 度分秒
    deg: '116', minute: '20', sec: '46', decimal: '', dmsMode: 'toDec',
    // 时间码
    tc: '01:30:00:12', fps: '25', seconds: '', tcMode: 'toSec',
    // BPM
    bpm: '120',
    // 罗马
    rNum: '2026', rText: 'MMXXVI', romanMode: 'toRoman',
    // 摩尔
    formula: 'H2SO4',
    tabHint: TAB_HINTS.frac,
    result: null, error: '',
    copied: false
  },

  onLoad() { this.refreshFavorite(); this.run(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this.setData({ result: null, error: '' }); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  setTab(e) {
    const tab = e.currentTarget.dataset.tab;
    this.setData({ tab: tab, tabHint: TAB_HINTS[tab] || '' });
    this.run();
  },

  // 清空当前 Tab 的全部输入字段（保留模式选择），结果与错误一并清除。
  resetFields() {
    const keysByTab = {
      frac: ['a1', 'b1', 'a2', 'b2'],
      dms: ['deg', 'minute', 'sec', 'decimal'],
      timecode: ['tc', 'fps', 'seconds'],
      bpm: ['bpm'],
      roman: ['rNum', 'rText'],
      mole: ['formula']
    };
    const p = { result: null, error: '' };
    (keysByTab[this.data.tab] || []).forEach(k => { p[k] = ''; });
    this.setData(p);
  },
  setOp(e) { this.setData({ op: e.currentTarget.dataset.op }); this.run(); },
  setMode(e) { const key = e.currentTarget.dataset.field + 'Mode'; const p = {}; p[key] = e.currentTarget.dataset.mode; this.setData(p); this.run(); },
  onField(e) { const key = e.currentTarget.dataset.key; const p = {}; p[key] = e.detail.value; this.setData(p); this.run(); },

  out(title, lines) { const copy = lines.map((l) => l.k + '：' + l.v).join('\n'); this.setData({ error: '', result: { title: title, lines: lines, copy: copy } }); },
  fail(msg) { this.setData({ result: null, error: msg }); },

  run() {
    const t = this.data.tab;
    if (t === 'dms') return this.calcDms();
    if (t === 'timecode') return this.calcTimecode();
    if (t === 'bpm') return this.calcBpm();
    if (t === 'roman') return this.calcRoman();
    if (t === 'mole') return this.calcMole();
    return this.calcFrac();
  },

  // 分数四则运算 + 约分 + 带分数
  calcFrac() {
    let a = int(this.data.a1), b = int(this.data.b1), c = int(this.data.a2), d = int(this.data.b2);
    if ([a, b, c, d].some((x) => x === null)) return this.fail('请输入整数分子分母');
    if (b === 0 || d === 0) return this.fail('分母不能为 0');
    let rn, rd;
    const op = this.data.op;
    if (op === '+') { rn = a * d + c * b; rd = b * d; }
    else if (op === '-') { rn = a * d - c * b; rd = b * d; }
    else if (op === '×') { rn = a * c; rd = b * d; }
    else { if (c === 0) return this.fail('除数分子不能为 0'); rn = a * d; rd = b * c; }
    if (rd < 0) { rn = -rn; rd = -rd; }
    const g = gcd(rn, rd);
    const sn = rn / g, sd = rd / g;
    const lines = [
      { k: '算式', v: a + '/' + b + ' ' + op + ' ' + c + '/' + d },
      { k: '最简分数', v: sn + '/' + sd },
      { k: '小数', v: (sn / sd).toFixed(4) }
    ];
    if (Math.abs(sn) >= sd && sd !== 1) {
      const w = Math.trunc(sn / sd); const r = Math.abs(sn % sd);
      lines.push({ k: '带分数', v: w + ' 又 ' + r + '/' + sd });
    }
    this.out('分数运算', lines);
  },

  // 度分秒 ↔ 十进制度
  calcDms() {
    if (this.data.dmsMode === 'toDec') {
      const deg = num(this.data.deg) || 0, mi = num(this.data.minute) || 0, se = num(this.data.sec) || 0;
      if (mi < 0 || mi >= 60 || se < 0 || se >= 60) return this.fail('分、秒需在 0～59 之间');
      const sign = deg < 0 ? -1 : 1;
      const dec = sign * (Math.abs(deg) + mi / 60 + se / 3600);
      this.out('度分秒 → 十进制', [
        { k: '输入', v: this.data.deg + '°' + this.data.minute + "′" + this.data.sec + "″" },
        { k: '十进制度', v: dec.toFixed(6) + '°' }
      ]);
    } else {
      const dec = num(this.data.decimal);
      if (dec === null) return this.fail('请输入十进制度数');
      const sign = dec < 0 ? '-' : '';
      const abs = Math.abs(dec);
      const deg = Math.floor(abs);
      const mAll = (abs - deg) * 60;
      const mi = Math.floor(mAll);
      const se = Math.round((mAll - mi) * 60 * 1000) / 1000;
      this.out('十进制 → 度分秒', [
        { k: '输入', v: dec + '°' },
        { k: '度分秒', v: sign + deg + '°' + mi + "′" + se + "″" }
      ]);
    }
  },

  // 时间码 ↔ 总秒数（含帧）
  calcTimecode() {
    const fps = num(this.data.fps) || 25;
    if (this.data.tcMode === 'toSec') {
      const parts = (this.data.tc || '').trim().replace(/[：:；;]/g, ':').split(':').filter((x) => x !== '');
      if (parts.length < 3) return this.fail('时码格式应为 时:分:秒[:帧]');
      const h = int(parts[0]) || 0, m = int(parts[1]) || 0, s = int(parts[2]) || 0, f = parts.length > 3 ? (int(parts[3]) || 0) : 0;
      if (m < 0 || m > 59 || s < 0 || s > 59 || f < 0 || f >= fps) return this.fail('分秒/帧超范围（帧需 < ' + fps + 'fps）');
      const sec = h * 3600 + m * 60 + s + f / fps;
      this.out('时码 → 秒', [
        { k: '时码', v: this.data.tc + ' @' + fps + 'fps' },
        { k: '总秒数', v: sec.toFixed(3) + ' 秒' },
        { k: '整帧数', v: Math.round(sec * fps) + ' 帧' }
      ]);
    } else {
      const sec = num(this.data.seconds);
      if (sec === null || sec < 0) return this.fail('请输入非负总秒数');
      const totalFrames = Math.round(sec * fps);
      const s = Math.floor(sec);
      const f = totalFrames - Math.round(s * fps);
      const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
      this.out('秒 → 时码', [
        { k: '总秒数', v: sec + ' 秒 @' + fps + 'fps' },
        { k: '时间码', v: pad(h) + ':' + pad(m) + ':' + pad(ss) + ':' + pad(f) },
        { k: '整帧数', v: totalFrames + ' 帧' }
      ]);
    }
  },

  // BPM → 各音符时长（毫秒）
  calcBpm() {
    const bpm = num(this.data.bpm);
    if (bpm === null || bpm <= 0) return this.fail('请输入有效的 BPM');
    const quarter = 60000 / bpm;
    const rows = [['全音符', quarter * 4], ['二分音符', quarter * 2], ['四分音符', quarter], ['八分音符', quarter / 2], ['十六分音符', quarter / 4]];
    const lines = rows.map((r) => ({ k: r[0], v: (Math.round(r[1] * 100) / 100) + ' 毫秒' }));
    this.out('BPM 音符时值', [{ k: 'BPM', v: bpm + '（一拍 ' + (Math.round(quarter)) + 'ms）' }].concat(lines));
  },

  // 罗马 ↔ 阿拉伯
  calcRoman() {
    if (this.data.romanMode === 'toRoman') {
      const n = int(this.data.rNum);
      if (n === null || n <= 0 || n > 3999) return this.fail('请输入 1～3999 的整数');
      this.out('数字 → 罗马', [{ k: '阿拉伯', v: String(n) }, { k: '罗马数字', v: toRoman(n) }]);
    } else {
      const val = fromRoman(this.data.rText);
      if (val === null) return this.fail('不是有效的规范罗马数字');
      this.out('罗马 → 数字', [{ k: '罗马', v: (this.data.rText || '').toUpperCase() }, { k: '阿拉伯数字', v: String(val) }]);
    }
  },

  // 化学式 → 摩尔质量
  calcMole() {
    const f = (this.data.formula || '').trim();
    if (!f) return this.fail('请输入化学式，如 H2O、Ca(OH)2');
    const r = parseFormula(f);
    if (r.missing.length) return this.fail('未收录元素：' + r.missing.join('、'));
    if (r.mass <= 0) return this.fail('化学式无法解析');
    this.out('摩尔质量', [
      { k: '化学式', v: f },
      { k: '相对分子质量', v: r.mass.toFixed(3) },
      { k: '摩尔质量', v: r.mass.toFixed(3) + ' g/mol' }
    ]);
  },

  copyResult() {
    const text = this.data.result && this.data.result.copy;
    if (!text) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copied');
  }
});
