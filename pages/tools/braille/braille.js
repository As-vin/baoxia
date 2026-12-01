// 盲文点字：把「看得见的字」翻成「摸得到的点」，服务三类真实场景——
// ① 做标识/导视/教学物料时把英文或汉语拼音转成盲文并核对点位；② 拿到别人给的盲文串反解成文字校验对错；
// ③ 老师/家长带孩子认点：手搭 1-6 点实时看是哪个字符。
// 采用英语一级（逐字母）盲文：大写前加 ⠠ 大写符、数字前加 ⠼ 数字符；中文可按汉语拼音逐字母输入。
const tools = require('../../../data/tools');
const storage = require('../../../utils/storage');

const TOOL_ID = 'braille';
const MAX_CELL = 240;   // 逐字符画点阵，超长只画前 240 个（整串 Unicode 仍完整给出）

// 由点位编号（1-6）计算盲文字符：U+2800 + 位掩码
function b(dots) { let m = 0; dots.forEach((d) => { m |= (1 << (d - 1)); }); return String.fromCharCode(0x2800 + m); }
const BRAILLE_LETTER = {
  a: b([1]), b: b([1, 2]), c: b([1, 4]), d: b([1, 4, 5]), e: b([1, 5]), f: b([1, 2, 4]), g: b([1, 2, 4, 5]), h: b([1, 2, 5]), i: b([2, 4]), j: b([2, 4, 5]),
  k: b([1, 3]), l: b([1, 2, 3]), m: b([1, 3, 4]), n: b([1, 3, 4, 5]), o: b([1, 3, 5]), p: b([1, 2, 3, 4]), q: b([1, 2, 3, 4, 5]), r: b([1, 2, 3, 5]), s: b([2, 3, 4]), t: b([2, 3, 4, 5]),
  u: b([1, 3, 6]), v: b([1, 2, 3, 6]), w: b([2, 4, 5, 6]), x: b([1, 3, 4, 6]), y: b([1, 3, 4, 5, 6]), z: b([1, 3, 5, 6])
};
const CAP_SIGN = b([6]);            // ⠠ 大写符（作用于其后一个字母）
const NUM_SIGN = b([3, 4, 5, 6]);   // ⠼ 数字符（作用于其后一串数字，遇空格/字母/标点失效）
// 数字 1-9,0 对应字母 a-i,j 的点位；前置数字符
const DIGIT_LETTER = { '1': 'a', '2': 'b', '3': 'c', '4': 'd', '5': 'e', '6': 'f', '7': 'g', '8': 'h', '9': 'i', '0': 'j' };
const DIGIT_ORDER = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];   // 速查表按 1→0 排（对象键会被排成 0→9）
// 一级盲文标点（点位均与字母不冲突；括号与引号同形，靠语境区分）
const PUNCT_DOTS = {
  '.': [2, 5, 6], ',': [2], ';': [2, 3], ':': [2, 5], '?': [2, 3, 6], '!': [2, 3, 5],
  "'": [3], '-': [3, 6], '(': [5], ')': [3, 4, 6]
};
const BRAILLE_PUNCT = {};
Object.keys(PUNCT_DOTS).forEach((k) => { BRAILLE_PUNCT[k] = b(PUNCT_DOTS[k]); });
// 反查：盲文单字符 → 文本片段
const BRAILLE_REV = {};
Object.keys(BRAILLE_LETTER).forEach((k) => { BRAILLE_REV[BRAILLE_LETTER[k]] = k; });
Object.keys(BRAILLE_PUNCT).forEach((k) => { BRAILLE_REV[BRAILLE_PUNCT[k]] = k; });

/* ---------- 点位数据（画点阵与手搭键盘共用） ---------- */
const DOT_LETTER = {
  a: [1], b: [1, 2], c: [1, 4], d: [1, 4, 5], e: [1, 5], f: [1, 2, 4], g: [1, 2, 4, 5], h: [1, 2, 5], i: [2, 4], j: [2, 4, 5],
  k: [1, 3], l: [1, 2, 3], m: [1, 3, 4], n: [1, 3, 4, 5], o: [1, 3, 5], p: [1, 2, 3, 4], q: [1, 2, 3, 4, 5], r: [1, 2, 3, 5], s: [2, 3, 4], t: [2, 3, 4, 5],
  u: [1, 3, 6], v: [1, 2, 3, 6], w: [2, 4, 5, 6], x: [1, 3, 4, 6], y: [1, 3, 4, 5, 6], z: [1, 3, 5, 6]
};
const DOT_PUNCT = PUNCT_DOTS;
// 点阵渲染顺序：两列三行，DOM 依次为 1、4、2、5、3、6
const LAYOUT = [1, 4, 2, 5, 3, 6];
function gridOf(dots) {
  return LAYOUT.map((n) => ({ n: n, on: dots.indexOf(n) >= 0 }));
}
function keyOf(dots) { return dots.slice().sort((x, y) => x - y).join('-'); }
// 手搭反查：点位 → 字符（字母优先，其次标点）
const REV_DOT = {};
Object.keys(DOT_LETTER).forEach((k) => { REV_DOT[keyOf(DOT_LETTER[k])] = k; });
Object.keys(DOT_PUNCT).forEach((k) => { if (!REV_DOT[keyOf(DOT_PUNCT[k])]) REV_DOT[keyOf(DOT_PUNCT[k])] = k; });

// 速查表分组；hint 是可验证的构字规律，用来「记规律」而不是背 63 个点位
const TABLE = [
  {
    name: '字母', hint: 'a–j 只用 1/2/4/5 四点；k–t = a–j 各加第 3 点；u–z = k–r 各加第 6 点，中间只有一个例外 w（2-4-5-6）。',
    items: Object.keys(DOT_LETTER).map((ch) => ({ ch: ch, dots: DOT_LETTER[ch], grid: gridOf(DOT_LETTER[ch]), uni: BRAILLE_LETTER[ch] }))
  },
  {
    name: '数字', hint: '数字 1–9、0 的点位与 a–j 完全相同，只要在前面加一个数字符 ⠼（3-4-5-6）即可。',
    items: DIGIT_ORDER.map((d) => ({ ch: d, dots: DOT_LETTER[DIGIT_LETTER[d]], grid: gridOf(DOT_LETTER[DIGIT_LETTER[d]]), uni: BRAILLE_LETTER[DIGIT_LETTER[d]] }))
  },
  {
    name: '标点', hint: '一级盲文里标点各占一格；括号与引号同形（开 ⠐ 闭 ⠴），靠语境区分。',
    items: Object.keys(DOT_PUNCT).map((p) => ({ ch: p, dots: DOT_PUNCT[p], grid: gridOf(DOT_PUNCT[p]), uni: BRAILLE_PUNCT[p] }))
  },
  {
    name: '前缀符', hint: '大写符 ⠠ 只管后面那一个字母；数字符 ⠼ 管后面一串数字，遇到空格或字母即失效。',
    items: [
      { ch: '大写', dots: [6], grid: gridOf([6]), uni: CAP_SIGN },
      { ch: '数字', dots: [3, 4, 5, 6], grid: gridOf([3, 4, 5, 6]), uni: NUM_SIGN }
    ]
  }
];

/* ---------- 文本 ↔ 盲文 ---------- */
// 文本 → 盲文整串（逐字母，大写前加大写符，数字前加数字符）
function textToBraille(text) {
  const s = String(text || '');
  if (!s) return '';
  let out = '';
  let numOn = false;   // 数字符只管一串连续数字，整段共用一个 ⠼
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === ' ') { out += ' '; numOn = false; continue; }
    const low = ch.toLowerCase();
    if (/[a-z]/.test(low)) {
      if (ch >= 'A' && ch <= 'Z') out += CAP_SIGN;
      out += BRAILLE_LETTER[low];
      numOn = false;
    } else if (/[0-9]/.test(ch)) {
      if (!numOn) { out += NUM_SIGN; numOn = true; }
      out += BRAILLE_LETTER[DIGIT_LETTER[ch]];
    } else if (BRAILLE_PUNCT[ch]) {
      out += BRAILLE_PUNCT[ch];
      numOn = false;
    } else {
      out += '□'; // 不支持的字符占位
      numOn = false;
    }
  }
  return out;
}
// 文本 → 逐字符点阵序列（用于画点位、核对摸读顺序）
function textToCells(text) {
  const s = String(text || '');
  const out = [];
  let bad = 0;
  let numOn = false;
  for (let i = 0; i < s.length && out.length < MAX_CELL; i++) {
    const ch = s[i];
    if (ch === ' ') { out.push({ label: '␣', dotsText: '空格', grid: gridOf([]) }); numOn = false; continue; }
    const low = ch.toLowerCase();
    if (/[a-z]/.test(low)) {
      if (ch >= 'A' && ch <= 'Z') out.push({ label: '⠠', dotsText: '大写符', grid: gridOf([6]), sign: 1 });
      out.push({ label: low, dotsText: keyOf(DOT_LETTER[low]).replace(/-/g, ' '), grid: gridOf(DOT_LETTER[low]) });
      numOn = false;
    } else if (/[0-9]/.test(ch)) {
      if (!numOn) { out.push({ label: '⠼', dotsText: '数字符', grid: gridOf([3, 4, 5, 6]), sign: 1 }); numOn = true; }
      const d = DOT_LETTER[DIGIT_LETTER[ch]];
      out.push({ label: ch, dotsText: keyOf(d).replace(/-/g, ' '), grid: gridOf(d) });
    } else if (DOT_PUNCT[ch]) {
      out.push({ label: ch, dotsText: keyOf(DOT_PUNCT[ch]).replace(/-/g, ' '), grid: gridOf(DOT_PUNCT[ch]) });
      numOn = false;
    } else {
      bad++;
      out.push({ label: '?', dotsText: '不支持：可用拼音', grid: gridOf([]), bad: 1 });
      numOn = false;
    }
  }
  return { cells: out, bad: bad, trunc: s.replace(/[\s]/g, '').length > MAX_CELL };
}
// 盲文 → 文本（大写符作用于紧随其后的一个字母，数字符覆盖一串数字）
function brailleToText(dots) {
  const s = String(dots || '');
  if (!s) return { text: '', unknown: [] };
  let out = ''; let capNext = false; let numNext = false; const unknown = [];
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === ' ') { out += ' '; capNext = false; numNext = false; continue; }
    if (ch === CAP_SIGN) { capNext = true; numNext = false; continue; }   // 大写符也会结束数字段
    if (ch === NUM_SIGN) { numNext = true; continue; }
    const base = BRAILLE_REV[ch];
    if (!base) { if (unknown.indexOf(ch) === -1) unknown.push(ch); out += '?'; continue; }
    if (numNext) {
      // 数字符作用域内：a–j 点位读作数字，连读多个数字，直到出现其他字母
      const d = Object.keys(DIGIT_LETTER).find((k) => DIGIT_LETTER[k] === base);
      if (d) { out += d; continue; }
      numNext = false;
    }
    if (capNext) { out += base.toUpperCase(); capNext = false; continue; }
    out += base;
  }
  return { text: out, unknown };
}

// 场景短语：导视/门店/教学里最常被打成盲文的一批，点一下就填进输入框
const PRESETS = ['EXIT', 'IN', 'OUT', 'WC', 'OPEN', 'CLOSED', 'PUSH', 'PULL', 'HELP', 'SOS', 'STAIRS', '123'];

/* ---------- 触摸体验（摸点位） ---------- */
// 遍历序列：字母 → 数字 → 常用标点，每条自带“摸的是什么”的说明。
const TOUCH_SEQ = Object.keys(DOT_LETTER).map((ch) => ({
  ch: ch, dots: DOT_LETTER[ch], note: '字母 ' + ch + '：亮起来的是 ' + keyOf(DOT_LETTER[ch]).replace(/-/g, '、') + ' 号点'
})).concat(DIGIT_ORDER.map((d) => ({
  ch: d, dots: DOT_LETTER[DIGIT_LETTER[d]], note: '数字 ' + d + '：点位与字母 ' + DIGIT_LETTER[d] + ' 完全相同，写的时候要在前面加数字符 ⠼'
}))).concat(['.', '?', '!'].map((p) => ({
  ch: p, dots: DOT_PUNCT[p], note: '标点 ' + p + '：一级盲文里标点各占一格'
})));
// 六个触点在放大方格里的位置（DOM 顺序 1、4、2、5、3、6 → 左列自上而下再右列）；
// 行内百分比定位与命中判定用同一组常量，不会因改样式而坐标错位。
const PAD_X = [27, 73];
const PAD_Y = [100 / 6, 50, 500 / 6];
function padOf(dots) {
  return LAYOUT.map((n, i) => ({ n: n, on: dots.indexOf(n) >= 0, x: PAD_X[i % 2], y: PAD_Y[i >> 1] }));
}

Page({
  data: {
    isFavorite: false,
    tab: 'enc',                      // enc=文字转点字 dec=点字转文字 cell=手搭点位
    bText: '', bDots: '', bCells: [], bBad: 0, bTrunc: false,
    bDecodeIn: '', bDecodeOut: '', bDecodeNote: '',
    // 手搭点位
    keyDots: [], keyGrid: [], keyChar: '', keyUni: '', keyHint: '点亮 1-6 任意几个点',
    // 速查
    table: TABLE, tblGroup: '字母', tblHint: TABLE[0].hint,
    presets: PRESETS,
    // 触摸体验弹窗：touchPad 为六个触点的坐标与亮灭；feltN 为当前被摸到的点（仅亮起的点会命中）
    touchOpen: false, touchPad: [], touchChar: '', touchUni: '', touchNote: '', feltN: 0,
    copiedField: ''
  },

  onLoad() { this.refreshFavorite(); },
  onShow() { this.refreshFavorite(); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = tools.find((i) => i.id === TOOL_ID);
    if (!tool) { wx.showToast({ title: '工具配置不存在', icon: 'none' }); return; }
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  setTab(e) { this.setData({ tab: e.currentTarget.dataset.tab }); },

  /* ---------- 文字 → 盲文 ---------- */
  onBText(e) { this.encode(e.detail.value); },
  encode(v) {
    const r = textToCells(v);
    this.setData({ bText: v, bDots: textToBraille(v), bCells: r.cells, bBad: r.bad, bTrunc: r.trunc });
  },
  fillPreset(e) { this.encode(e.currentTarget.dataset.t || ''); },

  /* ---------- 盲文 → 文字 ---------- */
  onBDecode(e) { this.decode(e.detail.value); },
  clearDecode() { this.setData({ bDecodeIn: '', bDecodeOut: '', bDecodeNote: '' }); },
  decode(v) {
    const r = brailleToText(v);
    this.setData({ bDecodeIn: v, bDecodeOut: r.text, bDecodeNote: r.unknown.length ? '含未识别点字（中文盲文暂不支持）' : '' });
  },
  // 把「英文→盲文」的结果填到解码框，方便往返核对
  swapUse() {
    const dots = this.data.bDots;
    if (!dots) { wx.showToast({ title: '没有可交换内容', icon: 'none' }); return; }
    this.setData({ tab: 'dec' });
    this.decode(dots);
  },

  /* ---------- 手搭点位 ---------- */
  toggleDot(e) {
    const n = Number(e.currentTarget.dataset.n);
    const list = this.data.keyDots.slice();
    const i = list.indexOf(n);
    if (i >= 0) list.splice(i, 1); else list.push(n);
    this.setKey(list);
  },
  setKey(dots) {
    const ch = REV_DOT[keyOf(dots)] || '';
    this.setData({
      keyDots: dots,
      keyGrid: gridOf(dots),
      keyChar: ch,
      keyUni: dots.length ? b(dots) : '',
      keyHint: dots.length ? (ch ? '这个点位是「' + ch + '」' : '没有字符用这套点位（大写符 6 点、数字符 3-4-5-6 属前缀符）') : '点亮 1-6 任意几个点'
    });
  },
  clearDots() { this.setKey([]); },
  // 速查表点一下：把该字符的点位搬到键盘上，方便对着摸、对着讲
  pickTable(e) {
    const idx = Number(e.currentTarget.dataset.i);
    const g = this.groupItems();
    const it = g[idx];
    if (!it) return;
    this.setKey(it.dots.slice());
  },
  groupItems() {
    const list = this.data.table.find((g) => g.name === this.data.tblGroup);
    return list ? list.items : [];
  },
  setGroup(e) {
    const name = e.currentTarget.dataset.g;
    const g = this.data.table.find((x) => x.name === name);
    this.setData({ tblGroup: name, tblHint: g ? g.hint : '' });
  },
  // 把手搭出来的字符追加到「文字转点字」输入框
  appendChar() {
    const ch = this.data.keyChar;
    if (!ch) { wx.showToast({ title: '先搭出一个有效字符', icon: 'none' }); return; }
    this.encode(this.data.bText + ch);
    wx.showToast({ title: '已加入「' + ch + '」', icon: 'none' });
  },

  /* ---------- 触摸体验：放大点位 + 摸到凸点轻震 ---------- */
  // 从手搭 tab 进来：若已搭出点位就先摸那个形，否则从序列头部（字母 a）开始。
  openTouch() {
    const custom = this.data.keyDots.length;
    const cur = custom
      ? { dots: this.data.keyDots.slice(), ch: this.data.keyChar || '自定义', note: '这是你在「手搭点位」里搭的形：' + (this.data.keyChar ? '字符 ' + this.data.keyChar : '不是一个标准字符，只能感受点位布局') }
      : TOUCH_SEQ[0];
    // 直接进弹窗时展示的就是序列首项，游标先迈一格，避免第一次「换一个」又停在同一个字符上。
    this._touchIdx = custom ? 0 : 1;
    this.setData({
      touchOpen: true, feltN: 0,
      touchPad: padOf(cur.dots), touchChar: cur.ch, touchUni: b(cur.dots), touchNote: cur.note
    }, () => this.measurePad());
  },
  // 弹窗里只认底部居中的 ×；点遮罩不关闭，避免摸到一半误退。
  closeTouch() { this.setData({ touchOpen: false, feltN: 0 }); },
  nextTouch() {
    const i = this._touchIdx % TOUCH_SEQ.length;
    const it = TOUCH_SEQ[i];
    this._touchIdx = i + 1;
    this.setData({ feltN: 0, touchPad: padOf(it.dots), touchChar: it.ch, touchUni: b(it.dots), touchNote: it.note });
  },
  // 弹窗刚渲染时点阵尺寸还没就绪，延迟一帧量一次；同一弹窗内布局不变，后续直接复用。
  measurePad() {
    this._padRect = null;
    setTimeout(() => {
      const q = wx.createSelectorQuery().in(this);
      q.select('.tt-pad').boundingClientRect();
      q.exec((res) => { const r = res && res[0]; if (r && r.width) this._padRect = r; });
    }, 120);
  },
  // 手指在点阵上按下/拖动：只有亮起的点算凸点，进入新凸点时震一下（同一个点不重复震）。
  onPadTouch(e) {
    if (!this.data.touchOpen) return;
    const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
    if (!t) return;
    if (!this._padRect) { this.measurePad(); return; }
    const r = this._padRect;
    const lim = r.width * 0.2;
    const list = this.data.touchPad;
    let hit = 0;
    for (let i = 0; i < list.length; i++) {
      if (!list[i].on) continue;
      const dx = t.clientX - (r.left + r.width * list[i].x / 100);
      const dy = t.clientY - (r.top + r.height * list[i].y / 100);
      if (dx * dx + dy * dy <= lim * lim) { hit = list[i].n; break; }
    }
    if (hit === this.data.feltN) return;
    this.setData({ feltN: hit });
    if (hit) {
      try { wx.vibrateShort({ type: 'light', fail() {} }); } catch (err) {
        try { wx.vibrateShort(); } catch (e2) {}
      }
    }
  },
  onPadEnd() { if (this.data.feltN) this.setData({ feltN: 0 }); },
  // 遮罩与弹窗主体的 catchtap 挂钩：阻止点内部区域时走到关闭逻辑。
  noop() {},

  /* ---------- 复制 / 清空 ---------- */
  copyField(e) {
    const text = e.currentTarget.dataset.text;
    if (!text) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copiedField', 1200, text);
  },
  clearAll() {
    this.setData({ bText: '', bDots: '', bCells: [], bBad: 0, bTrunc: false, bDecodeIn: '', bDecodeOut: '', bDecodeNote: '' });
  }
});
