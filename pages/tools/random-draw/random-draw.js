// 随机抽签：粘贴名单（自动缓存）→ 解析去重 → 两种模式：一次全部抽出 / 依次逐个抽取。
// 一次全部模式：N 个位置同时转动（张三·李四·王五）、同时定格、整体落位；依次模式才是单个名字滚动后逐个落位。
// 支持「允许重复抽中」开关：关闭时用 Fisher-Yates 洗牌保证不重复；开启后每次独立随机、可重复中。
const storage = require('../../../utils/storage');

const TOOL_ID = 'random-draw';
const ROLL_MS = 1300;     // 滚动总时长（间隔递增，自然减速）
const SETTLE_MS = 900;    // 定格停顿，给用户看清中的到底是谁

// 同转的名字个数越多，字号逐级缩小，保证一排名字不撑破卡片
function rollFont(k) {
  if (k <= 1) return 44;
  if (k === 2) return 40;
  if (k <= 4) return 34;
  if (k <= 8) return 28;
  return 24;
}

// 解析名单：按换行/中英文逗号/顿号/分号切分，去空并去重
function parseNames(text) {
  const arr = String(text || '').split(/[\n\r,，、;；]+/).map(s => s.trim()).filter(Boolean);
  const seen = {};
  const out = [];
  arr.forEach(name => { if (!seen[name]) { seen[name] = 1; out.push(name); } });
  return out;
}

// Fisher-Yates 洗牌，返回新数组
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

function pickOne(list) { return list[Math.floor(Math.random() * list.length)]; }

Page({
  data: {
    isFavorite: false,
    roster: '',
    names: [],
    count: 0,
    n: '1',
    mode: 'all',          // 'all' 一次全部 / 'seq' 依次逐个
    allowDup: false,      // 允许重复抽中
    drawing: false,
    settle: false,        // 定格阶段（名字已确定，等落位）
    rollingSlots: [],     // 动画期各坑位正在跳动的姓名（一次全部模式为 N 个，中间用「·」分隔）
    rollFont: 44,         // 滚动区字号，随同转个数缩放
    rollCount: 1,         // 当前同转的名字个数
    result: [],           // [{ no, name }]
    seqActive: false,     // 依次模式是否已开始本轮
    left: 0,              // 依次模式剩余可抽人数（不允许重复时展示）
    copied: false,
    copiedRoster: false
  },

  onLoad() {
    this.refreshFavorite();
    const cache = storage.getToolCache(TOOL_ID);
    if (cache && typeof cache.roster === 'string') {
      const names = parseNames(cache.roster);
      this.setData({ roster: cache.roster, names, count: names.length });
    }
  },
  onShow() { this.refreshFavorite(); },
  onUnload() { this.stopAnim(); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  onRoster(e) {
    const roster = e.detail.value;
    const names = parseNames(roster);
    // 名单变化即重置本轮抽取状态，避免旧结果/旧池与新名单不一致
    this.setData({ roster, names, count: names.length, result: [], seqActive: false, left: 0 });
  },
  saveRoster() {
    storage.setToolCache(TOOL_ID, { roster: this.data.roster });
    wx.showToast({ title: '名单已保存', icon: 'none' });
  },
  clearRoster() {
    this.stopAnim();
    this.setData({ roster: '', names: [], count: 0, result: [], rollingSlots: [], settle: false, seqActive: false, left: 0, drawing: false, rollCount: 1, rollFont: 44 });
    storage.setToolCache(TOOL_ID, { roster: '' });
  },
  onN(e) {
    // 改抽取数同样要中断进行中的开奖，否则旧的结果会与新名单不一致
    this.stopAnim();
    this.setData({ n: e.detail.value, drawing: false, settle: false, rollingSlots: [], rollCount: 1, rollFont: 44, result: [], seqActive: false, left: 0 });
  },

  setMode(e) {
    this.stopAnim();
    this.setData({ mode: e.currentTarget.dataset.mode, drawing: false, settle: false, rollingSlots: [], rollCount: 1, rollFont: 44, result: [], seqActive: false, left: 0 });
  },
  toggleDup() {
    this.stopAnim();
    this.setData({ allowDup: !this.data.allowDup, drawing: false, settle: false, rollingSlots: [], result: [], seqActive: false, left: 0 });
  },
  resetRound() {
    this.stopAnim();
    this.setData({ drawing: false, settle: false, rollingSlots: [], rollCount: 1, rollFont: 44, result: [], seqActive: false, left: 0 });
  },

  // 主按钮：一次全部模式抽出整套；依次模式每次只抽下一个（首次点击自动开局）
  actionDraw() {
    if (this.data.drawing) return;
    const names = this.data.names;
    if (!names.length) { wx.showToast({ title: '请先输入名单', icon: 'none' }); return; }
    const n = parseInt(this.data.n, 10);
    if (isNaN(n) || n < 1) { wx.showToast({ title: '抽取人数不合法', icon: 'none' }); return; }
    if (!this.data.allowDup && n > names.length) {
      wx.showToast({ title: '不能超过名单总数，或开启允许重复', icon: 'none' }); return;
    }
    storage.setToolCache(TOOL_ID, { roster: this.data.roster });

    if (this.data.mode === 'all') {
      let picked;
      if (this.data.allowDup) {
        picked = [];
        for (let i = 0; i < n; i++) picked.push({ no: i + 1, name: pickOne(names) });
      } else {
        picked = shuffle(names).slice(0, n).map((name, i) => ({ no: i + 1, name }));
      }
      this._picked = picked; this._mode = 'all'; this._n = n; this._pool = null;
      const k = picked.length;
      this.setData({ drawing: true, settle: false, result: [], rollCount: k, rollFont: rollFont(k), rollingSlots: this._spin(k) });
    } else {
      // 依次模式：未开局或已抽满 → 开新一轮；否则抽下一个
      if (!this.data.seqActive || this.data.result.length >= n) {
        this._pool = this.data.allowDup ? null : shuffle(names);
        this.setData({ result: [], seqActive: true, left: names.length });
      }
      this._mode = 'seq'; this._n = n;
      const cands = this.data.allowDup ? names : this._pool;
      if (!cands.length) { wx.showToast({ title: '名单已全部抽完', icon: 'none' }); return; }
      const idx = Math.floor(Math.random() * cands.length);
      this._chosen = cands[idx];
      if (!this.data.allowDup) { this._pool.splice(idx, 1); }
      this.setData({ drawing: true, settle: false, rollCount: 1, rollFont: rollFont(1), rollingSlots: [names[0]], left: this._pool ? this._pool.length : 0 });
    }
    // 结果区在名单上方：开始抽就滚回顶部，不然开奖发生在屏幕外
    wx.pageScrollTo({ scrollTop: 0, duration: 220 });
    if (this._mode === 'all') this._rollAll(this._picked.length);
    else this._roll(this._chosen);
  },

  // 同时转动时给每个位置各取一个随机名字（一个位置一个坑，中间用「·」隔开）
  _spin(k) {
    const names = this.data.names;
    const out = [];
    for (let i = 0; i < k; i++) out.push(pickOne(names));
    return out;
  },

  /* ---------- 一次全部模式：N 个名字同转、同定格、整体落位 ---------- */
  _rollAll(k) {
    const start = Date.now();
    const step = () => {
      const el = Date.now() - start;
      if (el >= ROLL_MS) {
        this.setData({ rollingSlots: this._picked.map(p => p.name), settle: true });
        try { wx.vibrateShort({ type: 'heavy' }); } catch (e) { wx.vibrateShort(); }
        this._t2 = setTimeout(() => this._landAll(), SETTLE_MS);
        return;
      }
      this.setData({ rollingSlots: this._spin(k), settle: false });
      this._t1 = setTimeout(step, 60 + el * 0.14);
    };
    step();
  },
  _landAll() {
    this.setData({ result: this._picked, drawing: false, settle: false, rollingSlots: [] });
    try { wx.vibrateShort({ type: 'light' }); } catch (e) {}
    wx.showToast({ title: '共 ' + this._picked.length + ' 人中签', icon: 'none' });
  },

  /* ---------- 依次模式两段式开奖 ---------- */
  // 第一段：名字快速跳动并逐帧减速，最后一帧直接停在真正中签的人身上
  _roll(finalName) {
    const names = this.data.names;
    const start = Date.now();
    const step = () => {
      const el = Date.now() - start;
      if (el >= ROLL_MS) {
        this.setData({ rollingSlots: [finalName], settle: true, rollFont: 56 });
        try { wx.vibrateShort({ type: 'heavy' }); } catch (e) { wx.vibrateShort(); }
        this._t2 = setTimeout(() => this._land(finalName), SETTLE_MS);
        return;
      }
      this.setData({ rollingSlots: [pickOne(names)], settle: false });
      this._t1 = setTimeout(step, 60 + el * 0.14);
    };
    step();
  },

  // 第二段：定格停顿后直接落位（仅依次模式；一次全部模式走 _landAll 整体落位）
  _land(finalName) {
    if (this._mode === 'all') { this._landAll(); return; }
    const result = this.data.result.concat([{ no: this.data.result.length + 1, name: finalName }]);
    this.setData({ drawing: false, settle: false, rollingSlots: [], result, left: this._pool ? this._pool.length : 0 });
    try { wx.vibrateShort({ type: 'medium' }); } catch (e) { wx.vibrateShort(); }
    if (result.length >= this._n) wx.showToast({ title: '已抽满 ' + this._n + ' 个', icon: 'none' });
    else wx.showToast({ title: '第 ' + result.length + ' 个已中签', icon: 'none' });
  },
  stopAnim() {
    [this._t1, this._t2, this._t3].forEach((t) => { if (t) clearTimeout(t); });
    this._t1 = this._t2 = this._t3 = null;
  },

  copyResult() {
    if (!this.data.result.length) { wx.showToast({ title: '还没有抽签结果', icon: 'none' }); return; }
    const NL = String.fromCharCode(10);
    const text = this.data.result.map(r => r.no + '. ' + r.name).join(NL);
    storage.copyAndFlash(text, this, 'copied');
  },
  copyRoster() {
    if (!this.data.roster.trim()) { wx.showToast({ title: '名单为空', icon: 'none' }); return; }
    storage.copyAndFlash(this.data.names.join('\n'), this, 'copiedRoster');
  }
});
