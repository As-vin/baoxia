// 配色美学：88 组现成配色按 11 种风格分类浏览，支持搜索、收藏、整组复制与「灵感一组」随机推荐。
// 底色/文字色/主色与 WCAG 对比度不在数据里写死，统一由 palette-color.js 现算，改色值不会与文案脱节；
// 分批渲染沿用速查页范式（首屏 BATCH 张卡，触底再追加），页面跳转走 utils/navigation。
const storage = require('../../../utils/storage');
const navigation = require('../../../utils/navigation');
const source = require('./palette-data');
const pc = require('./palette-color');

const TOOL_ID = 'palette';
const BATCH = 12;              // 每屏 12 组卡片，一屏能看完 2–3 组色带
const ALL = '全部风格';
const FAV = '收藏';

// 预计算一次：色带每格的可读文字色、底色/文字色/主色、对比度与三种复制格式
const CARDS = source.palettes.map(function (p) {
  const a = pc.analyze(p);
  return {
    id: p.id,
    name: p.name,
    cat: p.cat,
    scene: p.scene,
    colors: p.colors,
    cells: p.colors.map(function (c) { return { hex: c, ink: pc.textOn(c) }; }),
    bg: a.bg,
    fg: a.fg,
    main: a.main,
    mainInk: pc.textOn(a.main),
    ratio: a.ratio,
    grade: a.grade,
    copy: { hex: pc.fmtNote(p), css: pc.fmtCss(p), json: pc.fmtJson(p) }
  };
});

const CAT_CARDS = {};
source.cats.forEach(function (name) {
  CAT_CARDS[name] = CARDS.filter(function (c) { return c.cat === name; });
});

function buildChips(favCount) {
  const list = [{ name: ALL, n: CARDS.length }];
  source.cats.forEach(function (name) { list.push({ name: name, n: CAT_CARDS[name].length }); });
  list.push({ name: FAV, n: favCount });
  return list;
}

Page({
  data: {
    isFavorite: false,
    categories: buildChips(0),
    activeCat: ALL,
    keyword: '',
    shown: [],
    matchedCount: 0,
    totalCount: CARDS.length,
    favCount: 0,
    inspire: null,
    isSticky: false,
    showBackToTop: false,
    scrollTop: 0
  },

  onLoad() {
    this.refreshFavorite();
    this.loadFav();
    this._filtered = CARDS;
    this._renderCount = BATCH;
    this.applyBatch();
  },
  onShow() { this.refreshFavorite(); },
  onUnload() { this._filtered = null; this._renderCount = BATCH; },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(function (t) { return t.id === TOOL_ID; });
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  /* ---------- 收藏的配色组（本机缓存） ---------- */

  loadFav() {
    const cache = storage.getToolCache(TOOL_ID) || {};
    const raw = Array.isArray(cache.fav) ? cache.fav : [];
    // 词表换血后旧 id 可能已不存在，先洗一遍再计数，避免「收藏 5 组」只显示 3 组
    this._fav = raw.filter(function (id) {
      return CARDS.some(function (c) { return c.id === id; });
    });
    this.setData({ favCount: this._fav.length, categories: buildChips(this._fav.length) });
    if (this._fav.length !== raw.length) this.saveFav();
  },
  saveFav() { storage.setToolCache(TOOL_ID, { fav: this._fav }); },
  isFaved(id) { return this._fav.indexOf(id) >= 0; },
  toggleFav(e) {
    const id = e.currentTarget.dataset.id;
    const c = CARDS.filter(function (x) { return x.id === id; })[0];
    if (!c) return;
    const i = this._fav.indexOf(id);
    if (i >= 0) this._fav.splice(i, 1); else this._fav.push(id);
    this.saveFav();
    this.setData({ favCount: this._fav.length, categories: buildChips(this._fav.length) });
    // 正停在「收藏」栏时取消收藏要立刻掉出列表，其余分类只刷新卡片上的心形状态
    if (this.data.activeCat === FAV && i >= 0) this.filter(); else this.applyBatch();
    wx.showToast({ title: i >= 0 ? '已取消收藏' : '已收藏「' + c.name + '」', icon: 'none' });
  },

  /* ---------- 分类、搜索与分批渲染 ---------- */

  selectCat(e) {
    const name = e.currentTarget.dataset.name;
    this.setData({ activeCat: name, keyword: '' }, () => this.filter());
  },
  onSearchInput(e) {
    const kw = (e.detail.value || '').trim();
    this.setData({ keyword: kw, activeCat: kw ? ALL : this.data.activeCat }, () => this.filter());
  },
  clearSearch() {
    this.setData({ keyword: '', activeCat: ALL }, () => this.filter());
  },

  filter() {
    const kw = (this.data.keyword || '').toUpperCase();
    let list;
    if (kw) {
      // 搜索跨全库：组名、风格、场景与色号都能命中（搜 #C83C39 可直接定位到那组）
      list = CARDS.filter(function (c) {
        return (c.name + c.cat + c.scene).toUpperCase().indexOf(kw) >= 0 ||
          c.colors.join('').toUpperCase().indexOf(kw) >= 0;
      });
    } else if (this.data.activeCat === FAV) {
      const favs = this._fav;
      list = CARDS.filter(function (c) { return favs.indexOf(c.id) >= 0; });
    } else if (this.data.activeCat === ALL) {
      list = CARDS;
    } else {
      list = CAT_CARDS[this.data.activeCat] || [];
    }
    this._filtered = list;
    this._renderCount = BATCH;
    this.applyBatch();
  },
  // 只把过滤结果的前 renderCount 条写进渲染层，并补上收藏态标记
  applyBatch() {
    const list = this._filtered || [];
    const that = this;
    const shown = list.slice(0, this._renderCount).map(function (c) {
      return Object.assign({}, c, { faved: that.isFaved(c.id) });
    });
    this.setData({ shown: shown, matchedCount: list.length });
  },
  onScrollToLower() {
    const total = this._filtered ? this._filtered.length : 0;
    if (this._renderCount >= total) return;
    this._renderCount = Math.min(this._renderCount + BATCH, total);
    this.applyBatch();
  },
  onScrollView(e) {
    const scrollTop = e.detail.scrollTop;
    this._scrollTop = scrollTop;
    const isSticky = scrollTop > 180;
    const showBackToTop = scrollTop > 200;
    if (isSticky !== this.data.isSticky || showBackToTop !== this.data.showBackToTop) {
      this.setData({ isSticky: isSticky, showBackToTop: showBackToTop });
    }
  },
  scrollToTop() { this.setData({ scrollTop: this._scrollTop || 0 }, () => this.setData({ scrollTop: 0 })); },

  /* ---------- 灵感一组 ---------- */

  surprise() {
    if (!CARDS.length) return;
    let i = Math.floor(Math.random() * CARDS.length);
    const cur = this.data.inspire;
    if (cur && CARDS[i].id === cur.id) i = (i + 1) % CARDS.length;
    this.setData({ inspire: CARDS[i] }, () => this.scrollToTop());
  },
  closeInspire() { this.setData({ inspire: null }); },

  /* ---------- 复制与跳转 ---------- */

  copyOne(e) {
    const hex = e.currentTarget.dataset.hex;
    if (!hex) return;
    this.copyText(hex, '已复制 ' + hex);
  },
  copyGroup(e) {
    const ds = e.currentTarget.dataset;
    const c = CARDS.filter(function (x) { return x.id === ds.id; })[0];
    if (!c) return;
    const text = c.copy[ds.kind || 'hex'];
    this.copyText(text, ds.kind === 'hex' ? '已复制整组' : (ds.kind === 'css' ? '已复制 CSS 变量' : '已复制 JSON'));
  },
  copyText(text, tip) {
    if (!text) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    wx.setClipboardData({
      data: text,
      success: function () {
        try { wx.vibrateShort({ type: 'light' }); } catch (e) {}
        wx.showToast({ title: tip, icon: 'success' });
      }
    });
  },
  // 带着某个色跳「颜色转换」，直接看它的 RGB/HSL 写法
  goColor(e) {
    const hex = e.currentTarget.dataset.hex;
    if (!hex) return;
    const tool = require('../../../data/tools').find(function (t) { return t.id === 'color'; });
    navigation.openTool(tool, { c: hex });
  }
});
