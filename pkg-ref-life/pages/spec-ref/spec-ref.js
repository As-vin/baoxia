// 印刷·音视频规格速查页面：搜索 + 分类过滤 + 一键复制，数据来自 spec-ref-data.js。
// 卡片为「徽章 + 名称 + 参数 + 说明」通用速查结构，复用端口对照表的长列表交互（吸顶/回顶/防冒泡）。
const tools = require('../../../data/tools');
const storage = require('../../../utils/storage');
const source = require('./spec-ref-data');

const TOOL_ID = 'spec-ref';
const categories = ['全部'].concat(source.categories);
// 12 个预置色调，按分类序号取模分配，保证同类别同色、视觉稳定
const TONES = ['tone-0', 'tone-1', 'tone-2', 'tone-3', 'tone-4', 'tone-5', 'tone-6', 'tone-7', 'tone-8', 'tone-9', 'tone-10', 'tone-11'];
function toneOf(cat) { const idx = source.categories.indexOf(cat); return TONES[(idx < 0 ? 0 : idx) % TONES.length]; }

const cards = source.items.map((it, index) => ({
  id: 'c' + index,
  badge: it.badge,
  title: it.title,
  sub: it.sub || '',
  desc: it.desc || '',
  cat: it.cat,
  tone: toneOf(it.cat),
  copy: it.copy || (it.badge + ' ' + (it.sub || it.title))
}));

// 分批渲染：首屏只把前 BATCH 张卡片送进渲染层，触底再追加（与 Linux 速查同一范式）。
// 长列表一次性 setData 会明显拖慢首屏与首次滑动，未渲染的数据留在实例上（this._filtered）。
const BATCH = 24;

Page({
  data: { categories, activeCategory: '全部', keyword: '', cards: [], matchedCount: 0, totalCount: cards.length, isFavorite: false, showBackToTop: false, isSticky: false, scrollTop: 0, copiedItem: '' },

  onLoad() { this._filtered = cards; this._renderCount = BATCH; this.refreshFavorite(); this.filterCards(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this._filtered = null; this._renderCount = BATCH; this.setData({ keyword: '', activeCategory: '全部' }); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },

  // 滚动：吸顶状态 + 回顶显隐，仅状态变化才 setData（规范 5.3 无感滑动）
  onScrollView(e) {
    const scrollTop = e.detail.scrollTop; this._scrollTop = scrollTop;
    const isSticky = scrollTop > 180;
    const showBackToTop = scrollTop > 200;
    if (isSticky !== this.data.isSticky || showBackToTop !== this.data.showBackToTop) this.setData({ isSticky, showBackToTop });
  },
  scrollToTop() { this.setData({ scrollTop: this._scrollTop || 0 }, () => this.setData({ scrollTop: 0 })); },
  // 下滑到底：追加下一批卡片（已渲染完则不再变更）
  onScrollToLower() {
    const total = this._filtered ? this._filtered.length : 0;
    if (this._renderCount >= total) return;
    this._renderCount = Math.min(this._renderCount + BATCH, total);
    this.applyBatch();
  },

  // 只把「过滤全量」的前 renderCount 条写入 data，其余不进渲染层
  applyBatch() {
    const list = this._filtered || [];
    this.setData({ cards: list.slice(0, this._renderCount), matchedCount: list.length });
  },


  selectCategory(e) { this.setData({ activeCategory: e.currentTarget.dataset.category }, () => this.filterCards()); },
  onSearchInput(e) { this.setData({ keyword: e.detail.value }, () => this.filterCards()); },
  clearSearch() { this.setData({ keyword: '' }, () => this.filterCards()); },

  filterCards() {
    const kw = (this.data.keyword || '').trim().toLowerCase();
    let result = cards;
    if (this.data.activeCategory !== '全部') result = result.filter((c) => c.cat === this.data.activeCategory);
    if (kw) result = result.filter((c) => (c.badge + ' ' + c.title + ' ' + c.sub + ' ' + c.desc).toLowerCase().indexOf(kw) !== -1);
    this._filtered = result;
    this._renderCount = BATCH;
    this.applyBatch();
  },

  copyItem(e) {
    const text = e.currentTarget.dataset.command;
    if (!text) return;
    storage.copyAndFlash(text, this, 'copiedItem', 1200, text);
  },

  toggleFavorite() {
    const tool = tools.find((item) => item.id === TOOL_ID);
    if (!tool) { wx.showToast({ title: '工具配置不存在', icon: 'none' }); return; }
    try { const r = storage.toggleFavorite(tool); this.setData({ isFavorite: r.added }); wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' }); }
    catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  }
});
