// 中医二十八脉模拟器：点击脉象卡片 → ECG 心电图动画 + 振动模拟脉感。
// 振动用 wx.vibrateShort 按预设序列依次触发，不同脉型节奏/力度各异。
// 波形用 Canvas 绘制真实 ECG 样曲线，蓝色发光点从左向右扫描，滑出后从起点重新开始。
const tools = require('../../../data/tools');
const storage = require('../../../utils/storage');
const pulses = require('./pulse-data');

const TOOL_ID = 'pulse';
const BATCH = 12; // 首屏渲染条数

// 给每条脉象加工成展示模型
const cards = pulses.map((p, i) => ({
  id: p.id,
  name: p.name,
  desc: p.desc,
  detail: p.detail,
  wave: p.wave,
  index: i,
  playing: false
}));

/* ========== 脉搏心电图动画 ========== */
// 波形与振动都由 pulse-data.js 里每条脉象的 pattern 节律序列驱动：
// pattern 的 heavy/medium/light 决定「大小」（峰高与振动档位），
// 每项的时长与 pause 间距决定「快慢」，簇状连击与不规则停顿决定「交错杂乱」。
// 页面打开时按节律静态铺开波形，点击后蓝点沿真实时间轴扫描，扫过每个心搏峰值时同步触发对应档位振动。

// 脉象振动档位 → 波形峰高（大小）
var LEVEL = { heavy: 1.0, medium: 0.6, light: 0.32 };

// 把 pattern 序列展开为节律模型：beats=[{tms,amp,type}]，loopMs=一个完整循环时长
function buildRhythm(pattern) {
  var beats = [], cursor = 0, pauseSum = 0, pauseCnt = 0, lastWasPause = true;
  for (var i = 0; i < pattern.length; i++) {
    var it = pattern[i], kind = it[0], ms = it[1] || 0;
    if (kind === 'pause') { cursor += ms; lastWasPause = true; pauseSum += ms; pauseCnt++; }
    else {
      var amp = LEVEL[kind] != null ? LEVEL[kind] : LEVEL.medium;
      beats.push({ tms: cursor + ms / 2, amp: amp, type: kind });
      cursor += ms; lastWasPause = false;
    }
  }
  // 若结尾是振动而非停顿，补一段典型停顿，避免循环相接处两搏挤在一起
  var typical = pauseCnt ? pauseSum / pauseCnt : 300;
  var loopMs = cursor + (lastWasPause ? 0 : typical);
  if (loopMs < 300) loopMs = 300;
  return { beats: beats, loopMs: loopMs };
}

// 预生成全部脉象的节律（按 id 索引，与 wave-<id> 对齐）
var RHYTHM = {};
pulses.forEach(function (p) { if (p.pattern && p.pattern.length) RHYTHM[p.id] = buildRhythm(p.pattern); });

// 脉象波形修饰表：shape 决定波形形态微调（宽窄/基线/杂波等）；
// 快慢·大小·交错主要由每条脉象的 pattern 节律驱动，bpm/intensity 仅作辅助标注。
var PULSE_CFG = {
  fu:    { bpm: 75,  intensity: 0.30, shape: 'light' },
  chen:  { bpm: 65,  intensity: 0.50, shape: 'deep' },
  chi:   { bpm: 50,  intensity: 0.55, shape: 'wide' },
  shu:   { bpm: 110, intensity: 0.40, shape: 'fast' },
  hua:   { bpm: 80,  intensity: 0.45, shape: 'smooth' },
  se:    { bpm: 60,  intensity: 0.35, shape: 'rough' },
  xu:    { bpm: 70,  intensity: 0.15, shape: 'weak' },
  shi:   { bpm: 80,  intensity: 0.60, shape: 'strong' },
  chang: { bpm: 72,  intensity: 0.45, shape: 'long' },
  duan:  { bpm: 75,  intensity: 0.40, shape: 'short' },
  hong:  { bpm: 90,  intensity: 0.65, shape: 'surging' },
  wei:   { bpm: 60,  intensity: 0.10, shape: 'faint' },
  xi:    { bpm: 70,  intensity: 0.12, shape: 'thin' },
  ru:    { bpm: 68,  intensity: 0.20, shape: 'soft' },
  ruo:   { bpm: 60,  intensity: 0.12, shape: 'feeble' },
  san:   { bpm: 55,  intensity: 0.25, shape: 'scattered' },
  xian:  { bpm: 85,  intensity: 0.45, shape: 'wiry' },
  jin:   { bpm: 100, intensity: 0.50, shape: 'tight' },
  huan:  { bpm: 70,  intensity: 0.35, shape: 'moderate' },
  kou:   { bpm: 75,  intensity: 0.50, shape: 'hollow' },
  ge:    { bpm: 78,  intensity: 0.55, shape: 'drumming' },
  lao:   { bpm: 65,  intensity: 0.50, shape: 'firm' },
  fu2:   { bpm: 58,  intensity: 0.20, shape: 'hidden' },
  dong:  { bpm: 90,  intensity: 0.45, shape: 'jumping' },
  cu:    { bpm: 120, intensity: 0.40, shape: 'hasty' },
  jie:   { bpm: 55,  intensity: 0.35, shape: 'knotted' },
  dai:   { bpm: 60,  intensity: 0.35, shape: 'intermittent' },
  ji:    { bpm: 150, intensity: 0.35, shape: 'racing' }
};

// 高斯峰
function gauss(x, cx, a, w) {
  var d = (x - cx) / w;
  return a * Math.exp(-d * d);
}

// 由节律模型生成真实感波形：每个振动事件画一个心搏波群（P-QRS-T）。
// 强弱(大小)→峰高，事件间距(快慢)→横轴间隔，簇状连击/停顿(交错杂乱)→密集或空缺。
// 整段 pattern 循环铺满画布宽度，静态基线与动画蓝点共用同一套 pts/beats。
function makeWave(id, canvasW) {
  var cfg = PULSE_CFG[id] || { shape: 'normal' };
  var shape = cfg.shape;
  var rhythm = RHYTHM[id];
  var N = 2000, pts = new Array(N), i, b;
  if (!rhythm || !rhythm.beats.length) {
    rhythm = { beats: [{ tms: 500, amp: 0.4 }, { tms: 1500, amp: 0.4 }], loopMs: 2000 };
  }
  var loop = rhythm.loopMs, beats = rhythm.beats;
  var rSigma = (shape === 'wiry' || shape === 'tight') ? 6 : 8; // 弦/紧主波更尖
  for (i = 0; i < N; i++) {
    var tm = i / N * loop;
    var v = 0;
    for (b = 0; b < beats.length; b++) {
      var bt = beats[b], tc = bt.tms, a = bt.amp;
      v += gauss(tm, tc, a, rSigma);                 // R 尖峰
      v += gauss(tm, tc - 70, a * 0.16, 34);          // 前 P 波
      v += gauss(tm, tc - 8, -a * 0.08, 5);           // Q 小凹
      v += gauss(tm, tc + 10, -a * 0.16, 5);          // S 小凹
      if (shape === 'surging') v += gauss(tm, tc + 140, a * 0.5, 72); // 洪：来盛去衰
      else v += gauss(tm, tc + 120, a * 0.34, 52);                     // 常规 T 波
      if (shape === 'long') v += gauss(tm, tc + 190, a * 0.2, 74);      // 长脉波群延展
    }
    // 涩/散：叠加细微杂波，凸显艰涩、散乱无根
    if (shape === 'rough') v += Math.sin(tm * 0.7) * 0.02 + Math.sin(tm * 1.9) * 0.012;
    if (shape === 'scattered') v += Math.sin(tm * 0.5 + 1) * 0.03 + Math.sin(tm * 2.3) * 0.015;
    // 脉位深沉者整体基线下压（沉/伏/牢），浮浅者略微上抬
    if (shape === 'deep' || shape === 'firm') v -= 0.03;
    if (shape === 'hidden') v -= 0.05;
    if (shape === 'light') v += 0.02;
    pts[i] = v;
  }
  return { pts: pts, beats: beats, loopMs: loop };
}

/* ========== Canvas 2D 绘制 ========== */
// 采用 type="2d" 的画布支持「同层渲染」，波形随页面正常参与层叠，
// 不再像旧 canvas-id 原生层那样遮挡吸顶搜索栏与顶部按钮。
// 统一以 CSS 像素为坐标系绘制，内部按 dpr 放大保证高清。

// 背景与静态波形
function paintBg(st) {
  st.ctx.fillStyle = '#FAFBFC';
  st.ctx.fillRect(0, 0, st.w, st.h);
}
function drawWave(st) {
  var pts = st.waveData.pts, N = pts.length, w = st.w, h = st.h, ctx = st.ctx;
  var cy = h / 2, amp = h * 0.40;
  ctx.beginPath();
  ctx.strokeStyle = '#2ECC71';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (var x = 0; x < w; x++) {
    var idx = Math.floor(x / w * N) % N;
    var py = cy - pts[idx] * amp;
    if (x === 0) ctx.moveTo(x, py); else ctx.lineTo(x, py);
  }
  ctx.stroke();
}
// 在扫描位置画蓝色发光点
function drawScan(st, dotX) {
  var pts = st.waveData.pts, N = pts.length, w = st.w, h = st.h, ctx = st.ctx;
  var cy = h / 2, amp = h * 0.40;
  var idx = Math.floor(dotX / w * N) % N;
  var dotY = cy - pts[idx] * amp;
  ctx.beginPath(); ctx.fillStyle = 'rgba(66,133,244,0.12)'; ctx.arc(dotX, dotY, 10, 0, 2 * Math.PI); ctx.fill();
  ctx.beginPath(); ctx.fillStyle = 'rgba(66,133,244,0.35)'; ctx.arc(dotX, dotY, 5, 0, 2 * Math.PI); ctx.fill();
  ctx.beginPath(); ctx.fillStyle = 'rgba(66,133,244,0.95)'; ctx.arc(dotX, dotY, 2.6, 0, 2 * Math.PI); ctx.fill();
}

// 查询 type="2d" 画布节点，带有限次重试，规避首帧尚未就绪
function queryCanvas(page, selector, cb, tries) {
  tries = tries || 0;
  wx.createSelectorQuery().select(selector).fields({ node: true, size: true }).exec(function (res) {
    var hit = res && res[0] && res[0].node;
    if (hit && res[0].width) cb(hit, res[0].width, res[0].height);
    else if (tries < 5) setTimeout(function () { queryCanvas(page, selector, cb, tries + 1); }, 80);
    else cb(null);
  });
}

// 初始化某张卡片的画布：按 dpr 放大后返回绘制状态
function prepCanvas(page, id, waveKey, cb) {
  queryCanvas(page, '#ecg-' + id, function (canvas, cssW, cssH) {
    if (!canvas) { cb(null); return; }
    var dpr = page._dpr || 2;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    var ctx = canvas.getContext('2d');
    if (ctx.setTransform) ctx.setTransform(dpr, 0, 0, dpr, 0, 0); else ctx.scale(dpr, dpr);
    cb({ canvas: canvas, ctx: ctx, w: cssW, h: cssH, waveData: makeWave(waveKey, cssW), running: false, sweepX: 0, raf: 0, vibTimer: null });
  });
}

// 启动心电图动画：蓝点沿波形从左向右扫描，扫过每个心搏峰值时按对应档位振动。
// 扫描速度使一个完整 pattern 循环恰好在真实时长 loopMs 内播完，
// 因此振动的快慢（事件间距）、大小（heavy/medium/light）、交错杂乱（簇击与停顿）与画面严格同步。
function startEcg(page, id, waveId) {
  stopEcg(page, id);
  var waveKey = waveId.replace('wave-', '');
  prepCanvas(page, id, waveKey, function (st) {
    if (!st) return;
    st.running = true;
    st.sweepX = 0;
    page._ecgMap[id] = st;
    var loop = st.waveData.loopMs || 1800;
    var beats = st.waveData.beats || [];
    var speed = st.w / loop;      // CSS 像素/毫秒：铺满画布正好一个循环
    var nextBeat = 0, last = Date.now();
    function frame() {
      if (!st.running) return;
      var now = Date.now();
      st.sweepX += speed * (now - last); last = now;
      if (st.sweepX >= st.w) { st.sweepX -= st.w; nextBeat = 0; } // 回绕重播下一循环
      // 触发本帧蓝点新越过的所有心搏振动（大小由档位决定）
      while (nextBeat < beats.length && (beats[nextBeat].tms / loop) * st.w <= st.sweepX) {
        try { wx.vibrateShort({ type: beats[nextBeat].type }); } catch (e) {}
        nextBeat++;
      }
      paintBg(st); drawWave(st); drawScan(st, st.sweepX);
      if (st.canvas && st.canvas.requestAnimationFrame) st.raf = st.canvas.requestAnimationFrame(frame);
      else st.raf = setTimeout(function () { frame(); }, 16);
    }
    frame();
  });
}

// 停止动画，恢复静态波形
function stopEcg(page, id) {
  var st = page._ecgMap[id];
  if (!st) return;
  st.running = false;
  if (st.raf) {
    if (st.canvas && st.canvas.cancelAnimationFrame) st.canvas.cancelAnimationFrame(st.raf);
    else clearTimeout(st.raf);
  }
  if (st.vibTimer) clearInterval(st.vibTimer);
  paintBg(st); drawWave(st);
  delete page._ecgMap[id];
}

Page({
  data: {
    cards: [],
    totalCount: cards.length,
    isFavorite: false,
    keyword: '',
    activeGroup: '全部',
    groups: ['全部', '浮沉', '迟数', '虚实', '长短', '洪微', '细濡', '弦紧', '芤革', '牢伏', '动促结代疾'],
    showBackToTop: false,
    isSticky: false,
    scrollTop: 0
  },

  onLoad() {
    this._ecgMap = {};
    try { this._dpr = (wx.getSystemInfoSync() || {}).pixelRatio || 2; } catch (e) { this._dpr = 2; }
    this._filtered = cards;
    this._renderCount = BATCH;
    this.refreshFavorite();
    this._applyBatch();
    // 延迟初始化所有可见卡片的心电图静态基线
    var self = this;
    setTimeout(function () { self._initAllBaselines(); }, 300);
  },
  onShow() { this.refreshFavorite(); },
  onUnload() { this._stopAll(); this._filtered = null; },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = tools.find(item => item.id === TOOL_ID);
    if (!tool) { wx.showToast({ title: '工具未注册', icon: 'none' }); return; }
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  // 滚动：搜索栏吸顶 + 回顶按钮
  onScrollView(e) {
    const scrollTop = e.detail.scrollTop; this._scrollTop = scrollTop;
    const isSticky = scrollTop > 160;
    const showBackToTop = scrollTop > 200;
    if (isSticky !== this.data.isSticky || showBackToTop !== this.data.showBackToTop) {
      this.setData({ isSticky, showBackToTop });
    }
  },
  scrollToTop() { this.setData({ scrollTop: this._scrollTop || 0 }, () => this.setData({ scrollTop: 0 })); },
  onScrollToLower() {
    const total = this._filtered ? this._filtered.length : 0;
    if (this._renderCount >= total) return;
    this._renderCount = Math.min(this._renderCount + BATCH, total);
    this._applyBatch();
  },

  _applyBatch() {
    const list = this._filtered || [];
    this.setData({ cards: list.slice(0, this._renderCount) });
    // 新渲染的卡片初始化静态基线
    var self = this;
    setTimeout(function () { self._initAllBaselines(); }, 100);
  },

  // 为所有尚未运行动画的卡片绘制静态波形
  _initAllBaselines() {
    if (!this._ecgMap) return;
    var list = this._filtered || [];
    var count = Math.min(list.length, this._renderCount);
    var self = this;
    for (var i = 0; i < count; i++) {
      var card = list[i];
      if (this._ecgMap[card.id]) continue; // 正在动画中，跳过
      (function (c) {
        prepCanvas(self, c.id, (c.wave || '').replace('wave-', ''), function (st) {
          if (!st) return;
          paintBg(st); drawWave(st);
        });
      })(card);
    }
  },

  // 分类过滤
  selectGroup(e) {
    const group = e.currentTarget.dataset.group;
    this.setData({ activeGroup: group, keyword: '' }, () => this._doFilter());
  },
  onSearchInput(e) { this.setData({ keyword: e.detail.value }, () => this._doFilter()); },
  clearSearch() { this.setData({ keyword: '' }, () => this._doFilter()); },

  _doFilter() {
    const keyword = (this.data.keyword || '').trim().toLowerCase();
    const group = this.data.activeGroup;
    let result = cards;
    if (group !== '全部') {
      // 按脉象 ID 前缀分组
      const groupMap = {
        '浮沉': ['fu', 'chen'],
        '迟数': ['chi', 'shu'],
        '虚实': ['hua', 'se', 'xu', 'shi'],
        '长短': ['chang', 'duan'],
        '洪微': ['hong', 'wei'],
        '细濡': ['xi', 'ru', 'ruo', 'san'],
        '弦紧': ['xian', 'jin', 'huan'],
        '芤革': ['kou', 'ge'],
        '牢伏': ['lao', 'fu2'],
        '动促结代疾': ['dong', 'cu', 'jie', 'dai', 'ji']
      };
      const ids = groupMap[group] || [];
      result = result.filter(c => ids.indexOf(c.id) >= 0);
    }
    if (keyword) {
      result = result.filter(c => (c.name + ' ' + c.desc + ' ' + c.detail).toLowerCase().indexOf(keyword) !== -1);
    }
    this._filtered = result;
    this._renderCount = BATCH;
    this._applyBatch();
  },

  /* ---------- 心电图动画控制 ---------- */
  _stopAll() {
    // 停止所有心电图动画
    if (this._ecgMap) {
      var ids = Object.keys(this._ecgMap);
      for (var k = 0; k < ids.length; k++) stopEcg(this, ids[k]);
    }
    // 把当前 playing 的卡片标记停止
    var cards = this.data.cards.map(function (c) { return c.playing ? Object.assign({}, c, { playing: false }) : c; });
    this.setData({ cards });
    this._playingId = null;
  },

  playPulse(e) {
    var id = e.currentTarget.dataset.id;
    var pulse = pulses.find(function (p) { return p.id === id; });
    if (!pulse) return;

    // 如果正在播放同一条，点击停止
    if (this._playingId === id) {
      this._stopAll();
      return;
    }

    // 停止之前的（切换脉象时）
    this._stopAll();
    this._playingId = id;

    // 标记为播放中
    var cards = this.data.cards.map(function (c) { return c.id === id ? Object.assign({}, c, { playing: true }) : c; });
    this.setData({ cards });

    // 启动心电图动画（蓝点滑动 + 峰点振动）
    startEcg(this, id, pulse.wave);
  },

  /* ---------- 展开详情 ---------- */
  toggleDetail(e) {
    const id = e.currentTarget.dataset.id;
    const cards = this.data.cards.map(c => c.id === id ? Object.assign({}, c, { expanded: !c.expanded }) : c);
    this.setData({ cards });
  }
});
