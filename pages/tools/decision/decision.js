// 决策器：四种玩法各配一段真实动画——
// 抛硬币：金属硬币 3D 翻转多圈后按结果定格正反面；
// 掷骰子：CSS 3D 立方体骰子（六面点阵），沿 X/Y 轴多圈旋转后精确落在目标点数面，逐颗错峰；
// 转盘：Canvas 2D 绘制扇区，CSS rotate 长转 2.4s 精确落进中奖扇区，内置模板一键填选项、可清空；
// 答案之书：封面翻开 → 书页快速闪动候选 → 落定一句启示（题库 200+ 条，见 decision-data.js）。
// 纯本机 Math.random，不联网、不可预测。
const storage = require('../../../utils/storage');
const DATA = require('./decision-data');

const TOOL_ID = 'decision';
const COIN_MS = 1600;     // 硬币翻转时长（与 wxss transition 对齐）
const DICE_SPIN_MS = 1100; // 骰子 3D 旋转时长（与 wxss transition 对齐）
const DICE_STEP_MS = 90;   // 逐颗错峰旋转延迟
const BOOK_OPEN_MS = 560; // 翻封面时长
const BOOK_FLIP_MS = 1100;// 书页闪动时长
const WHEEL_SPIN_MS = 2400; // 转盘长转
const WHEEL_TURNS = 6;      // 基础圈数
const WHEEL_COLORS = ['#2E5478', '#7B2D8B', '#B03A2E', '#1F7A4D', '#B8860B', '#4A6572', '#C0392B', '#2471A3'];
const PIP_MAP = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
// 立方体六面：正 1 / 背 6 / 右 3 / 左 4 / 顶 5 / 底 2（对面之和=7）；
// ORIENT[v] = 把点数 v 转到正面所需的 (rotateX, rotateY) 根姿态角
const DIE_FACES = [
  { v: 1, cls: 'f-front' }, { v: 6, cls: 'f-back' }, { v: 3, cls: 'f-right' },
  { v: 4, cls: 'f-left' }, { v: 5, cls: 'f-top' }, { v: 2, cls: 'f-bottom' }
];
const ORIENT = { 1: [0, 0], 6: [0, 180], 3: [0, -90], 4: [0, 90], 5: [-90, 0], 2: [90, 0] };
// 转盘内置模板：点一下整组填入选项区，仍可手工改
const TEMPLATES = [
  { name: '午饭吃啥', opts: ['火锅', '日料', '外卖', '汉堡', '麻辣烫', '盖浇饭'] },
  { name: '晚饭吃啥', opts: ['家常菜', '烧烤', '面馆', '轻食沙拉', '饺子', '炒菜'] },
  { name: '周末去哪', opts: ['睡到自然醒', '看电影', '公园野餐', '健身房', '探店', '在家打游戏'] },
  { name: '行不行', opts: ['行', '不行', '再想想', '问你队友'] },
  { name: '今晚干啥', opts: ['加班', '健身', '追剧', '读书', '约朋友', '早点睡'] }
];

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function rollDice(n) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(1 + Math.floor(Math.random() * 6));
  return out;
}
function dieModel(v) {
  const on = PIP_MAP[v] || [];
  const dots = [];
  for (let i = 0; i < 9; i++) dots.push(on.indexOf(i) >= 0);
  return dots;
}
// 把角度差折算进 [0,360)：保证每次至少多转整圈且落点精确到目标姿态
function angleDelta(cur, base) { return ((base - cur) % 360 + 360) % 360; }
// 解析转盘选项：换行 / 中英文逗号 / 顿号 / 分号分隔，去空去重
function parseOptions(text) {
  const arr = String(text || '').split(/[\n\r,，、;；]+/).map(s => s.trim()).filter(Boolean);
  const seen = {}, out = [];
  arr.forEach(o => { if (!seen[o]) { seen[o] = 1; out.push(o); } });
  return out;
}

Page({
  data: {
    isFavorite: false,
    mode: 'coin',            // coin / dice / wheel / answer
    rolling: false,
    resultText: '',
    // 硬币：累计角度（奇数个 180° 反面向上），样式绑定在 rotateX 上做长转
    coinAngle: 0,
    // 骰子：每颗的累计 3D 角度（只增不减，transition 连续旋转不回头）
    dice: [], diceCount: '1',
    // 转盘
    optionsText: '', options: [], optionCount: 0,
    wheelAngle: 0, wheelDur: 0, wheelHas: false,
    templates: TEMPLATES,
    dieFaces: DIE_FACES.map(f => ({ cls: f.cls, dots: dieModel(f.v) })),
    // 答案之书：closed 合卷 / opening 翻开中 / flipping 闪页 / shown 落定
    bookStage: 'closed', bookText: '',
    copied: false
  },

  onLoad() {
    this.refreshFavorite();
    this._timers = [];
    const cache = storage.getToolCache(TOOL_ID);
    if (cache && typeof cache.optionsText === 'string') {
      const options = parseOptions(cache.optionsText);
      this.setData({ optionsText: cache.optionsText, options, optionCount: options.length, wheelHas: options.length >= 2 });
    }
  },
  onShow() { this.refreshFavorite(); },
  onReady() {
    // 转盘默认选中，首帧后初始化画布
    if (this.data.mode === 'wheel') this.initWheel();
  },
  onUnload() { this.stop(); },

  // 统一登记定时器，切模式/重开时全清，避免旧动画回调污染新状态
  later(fn, ms) { this._timers.push(setTimeout(fn, ms)); },
  stop() {
    (this._timers || []).forEach((t) => clearTimeout(t));
    this._timers = [];
    if (this._flipInt) { clearInterval(this._flipInt); this._flipInt = null; }
    if (this._diceInt) { clearInterval(this._diceInt); this._diceInt = null; }
  },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  setMode(e) {
    const mode = e.currentTarget.dataset.mode;
    if (mode === this.data.mode) return;
    this.stop();
    this.setData({
      mode, rolling: false, resultText: '',
      dice: [],
      bookStage: 'closed', bookText: '',
      wheelDur: 0
    }, () => {
      // 等渲染完成再初始化画布，否则节点还不存在
      if (mode === 'wheel') this.initWheel();
    });
  },
  onDiceCount(e) {
    let v = parseInt(e.detail.value, 10);
    if (isNaN(v)) v = 1;
    if (v < 1) v = 1;
    if (v > 6) v = 6;
    this.setData({ diceCount: String(v) });
  },
  onOptions(e) {
    const optionsText = e.detail.value;
    const options = parseOptions(optionsText);
    this.setData({
      optionsText, options, optionCount: options.length, wheelHas: options.length >= 2,
      // 选项变化后旧角度作废：不带动画地回零，重画扇区
      wheelAngle: 0, wheelDur: 0
    }, () => this.drawWheel());
    this._angle = 0;
  },
  saveOptions() {
    storage.setToolCache(TOOL_ID, { optionsText: this.data.optionsText });
    wx.showToast({ title: '选项已保存', icon: 'none' });
  },
  // 清空选项：文本、解析结果、角度与缓存一并清掉，转盘回到占位四扇区
  clearOptions() {
    this.setData({ optionsText: '', options: [], optionCount: 0, wheelHas: false, wheelAngle: 0, wheelDur: 0, resultText: '' }, () => this.drawWheel());
    this._angle = 0;
    storage.setToolCache(TOOL_ID, { optionsText: '' });
  },
  // 点内置模板：整组换入选项并重画扇区（不自动存，用户可改后再保存/开转）
  useTemplate(e) {
    const t = TEMPLATES[e.currentTarget.dataset.i];
    if (!t) return;
    const optionsText = t.opts.join('\n');
    const options = t.opts.slice();
    this.setData({
      optionsText, options, optionCount: options.length, wheelHas: true,
      wheelAngle: 0, wheelDur: 0, resultText: ''
    }, () => this.drawWheel());
    this._angle = 0;
    try { wx.vibrateShort({ type: 'light' }); } catch (e2) {}
  },

  /* ---------- 主按钮：按模式分发到各自动画 ---------- */
  action() {
    if (this.data.rolling) return;
    wx.pageScrollTo({ scrollTop: 0, duration: 200 });
    const mode = this.data.mode;
    if (mode === 'coin') return this.actCoin();
    if (mode === 'dice') return this.actDice();
    if (mode === 'wheel') return this.actWheel();
    return this.actBook();
  },
  land(final) {
    this.setData({ rolling: false, resultText: final });
    try { wx.vibrateShort({ type: 'heavy' }); } catch (e) { try { wx.vibrateShort(); } catch (e2) {} }
    this.later(() => { try { wx.vibrateShort({ type: 'light' }); } catch (e) {} }, 240);
  },

  /* ---------- 抛硬币：3D 翻转多圈，按结果定格 ---------- */
  actCoin() {
    const final = Math.random() < 0.5 ? '正面' : '反面';
    const cur = this.data.coinAngle;
    // 每 180° 换一面：目标角度 = 当前 + 7 个半圈（必到反面），要正面再加半圈
    let target = cur + 180 * 7;
    if (((target % 360) + 360) % 360 !== (final === '反面' ? 180 : 0)) target += 180;
    this.setData({ rolling: true, coinAngle: target });
    this.later(() => this.land(final), COIN_MS);
  },

  /* ---------- 掷骰子：3D 立方体沿 X/Y 轴多圈旋转，逐颗错峰落在目标点数面 ---------- */
  actDice() {
    const n = parseInt(this.data.diceCount, 10) || 1;
    const final = rollDice(n);
    const cur = this._diceAng || (this._diceAng = []);
    const dice = [];
    for (let i = 0; i < n; i++) {
      const a = cur[i] || (cur[i] = { rx: 0, ry: 0 });
      const o = ORIENT[final[i]];
      // 每颗至少多转两整圈再补到目标姿态角，旋转只增不减、不回放
      a.rx = a.rx + 720 + angleDelta(a.rx, o[0]);
      a.ry = a.ry + 720 + angleDelta(a.ry, o[1]);
      dice.push({ rx: a.rx, ry: a.ry });
    }
    this.setData({ rolling: true, dice });
    this.later(() => this.land(final.reduce((x, y) => x + y, 0) + ' 点'), DICE_SPIN_MS + (n - 1) * DICE_STEP_MS + 160);
  },

  /* ---------- 转盘：Canvas 扇区 + CSS 长转落点 ---------- */
  initWheel() {
    if (this._wctx) { this.drawWheel(); return; }
    wx.createSelectorQuery().select('#wheelCv').fields({ node: true, size: true }).exec((res) => {
      const item = res && res[0];
      if (!item || !item.node) return;
      const canvas = item.node, ctx = canvas.getContext('2d');
      let dpr = 2;
      try { dpr = (wx.getWindowInfo() || {}).pixelRatio || 2; } catch (e) {}
      canvas.width = item.width * dpr;
      canvas.height = item.height * dpr;
      ctx.scale(dpr, dpr);
      this._wcv = canvas; this._wctx = ctx; this._wsz = item.width;
      this.drawWheel();
    });
  },
  drawWheel() {
    const ctx = this._wctx;
    if (!ctx) return;
    const size = this._wsz, cx = size / 2, cy = size / 2, rad = size / 2 - 4;
    const opts = this.data.options.length >= 2 ? this.data.options : ['选项一', '选项二', '选项三', '选项四'];
    const n = opts.length, step = (Math.PI * 2) / n;
    ctx.clearRect(0, 0, size, size);
    for (let i = 0; i < n; i++) {
      const a0 = i * step, a1 = a0 + step;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, rad, a0, a1);
      ctx.closePath();
      ctx.fillStyle = WHEEL_COLORS[i % WHEEL_COLORS.length];
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 2;
      ctx.stroke();
      // 标签沿扇区中线由外向内写
      const mid = a0 + step / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(mid);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = (n > 10 ? '10px' : '12px') + ' sans-serif';
      const label = opts[i].length > 6 ? opts[i].slice(0, 6) + '…' : opts[i];
      ctx.fillText(label, rad - 10, 0);
      ctx.restore();
    }
    // 中心轮毂
    ctx.beginPath();
    ctx.arc(cx, cy, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#E7EAEF';
    ctx.stroke();
  },
  actWheel() {
    if (this.data.options.length < 2) { wx.showToast({ title: '请先填写至少 2 个选项', icon: 'none' }); return; }
    storage.setToolCache(TOOL_ID, { optionsText: this.data.optionsText });
    const opts = this.data.options, n = opts.length;
    const idx = Math.floor(Math.random() * n);
    // 扇区 i 中线角 m（canvas 顺时针、0° 指向右）；指针在顶部 270°。
    // 目标累计角 ≡ 270 - m (mod 360)，且比当前角度至少多转 WHEEL_TURNS 圈。
    const mDeg = idx * (360 / n) + 180 / n;
    const cur = this._angle || 0;
    let target = cur + WHEEL_TURNS * 360 + (((270 - mDeg - (cur % 360)) % 360) + 360) % 360;
    this._angle = target;
    this.setData({ rolling: true, wheelDur: WHEEL_SPIN_MS, wheelAngle: target });
    this.later(() => this.land(opts[idx]), WHEEL_SPIN_MS + 160);
  },

  /* ---------- 答案之书：翻封面 → 闪页 → 落定启示 ---------- */
  actBook() {
    const final = pick(DATA.ANSWERS);
    this.setData({ rolling: true, bookStage: 'closed', bookText: '' });
    // 先回合一拍再开盖，保证旋转过渡每次都能重播
    this.later(() => this.setData({ bookStage: 'opening' }), 60);
    this.later(() => this.setData({ bookStage: 'flipping' }), BOOK_OPEN_MS + 80);
    this._flipInt = setInterval(() => {
      this.setData({ bookText: pick(DATA.ANSWERS) });
    }, 90);
    this.later(() => {
      clearInterval(this._flipInt); this._flipInt = null;
      this.setData({ bookStage: 'shown', bookText: final });
      this.land(final);
    }, BOOK_OPEN_MS + BOOK_FLIP_MS);
  },

  copyResult() {
    const text = this.data.resultText;
    if (!text) { wx.showToast({ title: '先做一次决策', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copied');
  },
  clearResult() {
    this.stop();
    this.setData({ rolling: false, resultText: '', dice: [], bookStage: 'closed', bookText: '', wheelDur: 0 });
  },

  noop() {}
});
