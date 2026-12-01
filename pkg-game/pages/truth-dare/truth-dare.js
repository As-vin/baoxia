// 真心话大冒险：选玩法（真心话 / 大冒险 / 混合）与尺度（轻松 / 进阶 / 刺激 / 私密），
// 抽一个即出题；带随机跳动到落定的开奖动效，可换一个、可浏览全部题库。
// 私密模式默认关：关闭时私密档不进抽题池、浏览不展示；开关状态本机缓存记忆。
const storage = require('../../../utils/storage');
const BANK = require('./truth-dare-data');

const TOOL_ID = 'truth-dare';
const ROLL_MS = 900;

// 组合出当前可抽池：按玩法取组、按尺度过滤；未开私密模式时私密档一律不参与
function buildPool(mode, scale, priv) {
  let list = [];
  if (mode === 'truth' || mode === 'mix') list = list.concat(BANK.TRUTH.map((x) => ({ kind: '真心话', s: x.s, t: x.t })));
  if (mode === 'dare' || mode === 'mix') list = list.concat(BANK.DARE.map((x) => ({ kind: '大冒险', s: x.s, t: x.t })));
  if (!priv) list = list.filter((x) => x.s !== '私密');
  if (scale !== 'all') list = list.filter((x) => x.s === scale);
  return list;
}

Page({
  data: {
    isFavorite: false,
    mode: 'mix',
    scale: 'all',
    privOn: false,            // 私密模式开关（默认关，本机记忆）
    poolSize: 0,
    rolling: false,
    result: null,           // { kind, s, t }
    showList: false,
    listTruth: [], listDare: [],
    listTab: 'truth',
    copied: false
  },

  onLoad() {
    this.refreshFavorite();
    const c = storage.getToolCache(TOOL_ID) || {};
    const privOn = !!c.priv;
    this.setData({ privOn });
    this.refreshPool();
    this.refreshLists();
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

  refreshPool() { this.setData({ poolSize: buildPool(this.data.mode, this.data.scale, this.data.privOn).length }); },
  // 题库浏览同步开关：关闭时私密档不展示
  refreshLists() {
    const priv = this.data.privOn;
    this.setData({
      listTruth: priv ? BANK.TRUTH : BANK.TRUTH.filter((x) => x.s !== '私密'),
      listDare: priv ? BANK.DARE : BANK.DARE.filter((x) => x.s !== '私密')
    });
  },

  setMode(e) { const mode = e.currentTarget.dataset.mode; this.setData({ mode }); this.refreshPool(); },
  setScale(e) { const scale = e.currentTarget.dataset.scale; this.setData({ scale }); this.refreshPool(); },
  togglePriv(e) {
    const privOn = e.detail.value;
    this.setData({ privOn });
    const c = storage.getToolCache(TOOL_ID) || {};
    c.priv = privOn;
    storage.setToolCache(TOOL_ID, c);
    if (!privOn && this.data.scale === '私密') this.setData({ scale: 'all' });
    this.refreshPool();
    this.refreshLists();
    wx.showToast({ title: privOn ? '私密题已加入抽题池' : '私密题已隐藏', icon: 'none' });
  },

  draw() {
    if (this.data.rolling) return;
    const pool = buildPool(this.data.mode, this.data.scale, this.data.privOn);
    if (!pool.length) { wx.showToast({ title: '当前条件没有题目', icon: 'none' }); return; }
    const final = pool[Math.floor(Math.random() * pool.length)];
    this._pool = pool;
    this.setData({ rolling: true });
    wx.pageScrollTo({ scrollTop: 0, duration: 200 });
    this._spin(final);
  },
  _spin(final) {
    const start = Date.now();
    const step = () => {
      const el = Date.now() - start;
      if (el >= ROLL_MS) { this._land(final); return; }
      this.setData({ result: this._pool[Math.floor(Math.random() * this._pool.length)] });
      this._t1 = setTimeout(step, 70 + el * 0.12);
    };
    step();
  },
  _land(final) {
    this.setData({ rolling: false, result: final });
    try { wx.vibrateShort({ type: 'heavy' }); } catch (e) {}
    setTimeout(() => { try { wx.vibrateShort({ type: 'light' }); } catch (e) {} }, 90);
  },
  stopAnim() { if (this._t1) { clearTimeout(this._t1); this._t1 = null; } },

  toggleList() { this.setData({ showList: !this.data.showList }); },
  setListTab(e) { this.setData({ listTab: e.currentTarget.dataset.tab }); },

  copyResult() {
    if (!this.data.result) return;
    storage.copyAndFlash(this.data.result.kind + '：' + this.data.result.t, this, 'copied');
  }
});
