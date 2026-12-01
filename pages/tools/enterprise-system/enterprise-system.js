// 企业系统整理说明页面：卡片视图 + 对比表视图，支持搜索、分类过滤、关联跳转与选型思路。
const tools = require('../../../data/tools');
const storage = require('../../../utils/storage');
const source = require('./enterprise-system-data');

const TOOL_ID = 'enterprise-system';
const categories = ['全部'].concat(source.categories);
const BATCH = 12; // 首屏渲染条数（总共 12 个系统，一次加载）

// id → 系统名/色，用于关联 chips 与选型思路指路
const byId = {};
source.systems.forEach((s) => { byId[s.id] = { name: s.name, color: s.color }; });

// 加工成展示模型
const cards = source.systems.map((sys, i) => ({
  id: sys.id,
  name: sys.name,
  fullName: sys.fullName,
  english: sys.english,
  category: sys.category,
  tagline: sys.tagline,
  summary: sys.summary,
  features: sys.features || [],
  tips: sys.tips || [],
  scenarios: sys.scenarios || [],
  users: sys.users || [],
  usersText: (sys.users || []).join('、'),
  scale: sys.scale || '',
  period: sys.period || '',
  oneLiner: sys.oneLiner,
  color: sys.color,
  related: (sys.related || []).map((rid) => byId[rid]).filter(Boolean),
  index: i,
  expanded: false
}));

// 选型思路：把 ids 映射成可点击的系统 chips
const guide = (source.guide || []).map((g) => ({
  need: g.need,
  note: g.note,
  chips: (g.ids || []).map((rid) => byId[rid]).filter(Boolean).map((m, k) => ({ id: (g.ids || [])[k], name: m.name, color: m.color }))
}));

Page({
  data: {
    categories,
    activeCategory: '全部',
    keyword: '',
    viewMode: 'card',       // 'card' | 'table'
    guideOpen: false,
    guide,
    cards: [],
    tableCards: cards,
    totalCount: cards.length,
    intoView: '',
    isFavorite: false,
    showBackToTop: false,
    isSticky: false, scrollTop: 0
  },

  onLoad() {
    this._filtered = cards;
    this._renderCount = BATCH;
    this.refreshFavorite();
    this.filterCards();
  },
  onShow() { this.refreshFavorite(); },
  onUnload() { this._filtered = null; this._renderCount = BATCH; this.setData({ keyword: '', activeCategory: '全部' }); },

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

  switchView(e) {
    const mode = e.currentTarget.dataset.mode;
    if (mode === this.data.viewMode) return;
    this.setData({ viewMode: mode });
  },
  toggleGuide() { this.setData({ guideOpen: !this.data.guideOpen }); },

  onScrollView(e) {
    const scrollTop = e.detail.scrollTop; this._scrollTop = scrollTop;
    const isSticky = scrollTop > 180;
    const showBackToTop = scrollTop > 200;
    if (isSticky !== this.data.isSticky || showBackToTop !== this.data.showBackToTop) {
      this.setData({ isSticky, showBackToTop });
    }
  },
  scrollToTop() { this.setData({ scrollTop: this._scrollTop || 0 }, () => this.setData({ scrollTop: 0 })); },
  onScrollToLower() {
    if (this.data.viewMode === 'table') return;
    const total = this._filtered ? this._filtered.length : 0;
    if (this._renderCount >= total) return;
    this._renderCount = Math.min(this._renderCount + BATCH, total);
    this.applyBatch();
  },

  applyBatch() {
    const list = this._filtered || [];
    this.setData({ cards: list.slice(0, this._renderCount), matchedCount: list.length });
  },

  selectCategory(e) {
    const cat = e.currentTarget.dataset.category;
    this.setData({ activeCategory: cat, keyword: '' }, () => this.filterCards());
  },
  onSearchInput(e) { this.setData({ keyword: e.detail.value }, () => this.filterCards()); },
  clearSearch() { this.setData({ keyword: '' }, () => this.filterCards()); },

  filterCards() {
    const keyword = (this.data.keyword || '').trim().toLowerCase();
    let result = cards;
    if (this.data.activeCategory !== '全部') {
      result = result.filter(item => item.category === this.data.activeCategory);
    }
    if (keyword) {
      result = result.filter(item => {
        const text = (item.name + ' ' + item.fullName + ' ' + item.english + ' ' + item.tagline + ' ' + item.summary + ' ' + item.usersText + ' ' + item.oneLiner).toLowerCase();
        return text.indexOf(keyword) !== -1;
      });
    }
    this._filtered = result;
    this._renderCount = BATCH;
    // 对比表用完整过滤结果（不受分批渲染限制），卡片视图走分批
    this.setData({ tableCards: result });
    this.applyBatch();
  },

  toggleExpand(e) {
    const id = e.currentTarget.dataset.id;
    const cards = this.data.cards.map(c => c.id === id ? Object.assign({}, c, { expanded: !c.expanded }) : c);
    this.setData({ cards });
  },

  // 对比表点行 / 关联 chips / 选型思路 chips → 切卡片视图、展开并滚动定位
  gotoCard(e) {
    const id = e.currentTarget.dataset.id;
    // 目标可能被当前分类/搜索过滤掉，定位前先恢复到全量，确保能找到并滚动
    let base = this._filtered || cards;
    if (!base.some(c => c.id === id)) base = cards;
    const cards2 = base.map(c => Object.assign({}, c, { expanded: c.id === id ? true : c.expanded }));
    this._filtered = cards2;
    this._renderCount = cards2.length;
    this.setData({ viewMode: 'card', cards: cards2, matchedCount: cards2.length, intoView: '' }, () => {
      this.setData({ intoView: 'card-' + id });
    });
  }
});
