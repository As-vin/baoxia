// 家庭常备药速查页面：搜索 + 分类过滤 + 卡片展开详情 + 一键复制，数据来自 medicine-data.js。
// 复用通用 B 型长列表骨架（吸顶搜索 / 分类横滑 / 徽章卡片 / 回顶 / 收藏），并采用与 Linux 速查一致的分批渲染。
const tools = require('../../../data/tools');
const storage = require('../../../utils/storage');
const source = require('./medicine-data');

const TOOL_ID = 'medicine';
const categories = ['全部'].concat(source.categories);
const TONES = ['tone-0', 'tone-1', 'tone-2', 'tone-3', 'tone-4', 'tone-5', 'tone-6', 'tone-7', 'tone-8', 'tone-9', 'tone-10', 'tone-11'];
function toneOf(cat) { const idx = source.categories.indexOf(cat); return TONES[(idx < 0 ? 0 : idx) % TONES.length]; }

// 拼接纯净可粘贴的拷贝文本：只含标签与内容，不带表情符号与装饰字符
function buildCopy(it) {
  return [
    it.title,
    '分类：' + it.cat,
    '适应症：' + it.sub,
    '用法用量：' + it.use,
    '禁忌与注意：' + it.warn,
    '立即就医：' + it.see,
    '以上为通用科普，具体以药品说明书和医嘱为准。'
  ].join('\n');
}

// 首屏只渲染前 BATCH 张卡片，下滑到底再追加：条目较多时避免一次性 setData 拖慢首屏与首次滑动。
const BATCH = 24;

const cards = source.items.map((it, index) => ({
  id: 'm' + index,
  badge: it.badge,
  title: it.title,
  sub: it.sub || '',
  use: it.use || '',
  warn: it.warn || '',
  see: it.see || '',
  cat: it.cat,
  tone: toneOf(it.cat),
  copy: it.copy || buildCopy(it)
}));

Page({
  data: {
    categories, activeCategory: '全部', keyword: '',
    cards: [], matchedCount: 0, totalCount: cards.length,
    expandedId: '', isFavorite: false, showBackToTop: false, isSticky: false, scrollTop: 0
  },

  onLoad() { this._filtered = cards; this._renderCount = BATCH; this.refreshFavorite(); this.filterCards(); },
  onShow() { this.refreshFavorite(); },
  onUnload() {
    // 只清理本次会话的输入与分批状态，收藏等持久化数据不动
    this._filtered = null;
    this._renderCount = BATCH;
    this.setData({ keyword: '', activeCategory: '全部', expandedId: '' });
  },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },

  onScrollView(e) {
    const scrollTop = e.detail.scrollTop; this._scrollTop = scrollTop;
    const isSticky = scrollTop > 180;
    const showBackToTop = scrollTop > 200;
    if (isSticky !== this.data.isSticky || showBackToTop !== this.data.showBackToTop) this.setData({ isSticky, showBackToTop });
  },
  scrollToTop() { this.setData({ scrollTop: this._scrollTop || 0 }, () => this.setData({ scrollTop: 0 })); },

  // 下滑到底：追加下一批卡片（未渲染完才追加，全部渲染后不再变更）
  onScrollToLower() {
    const total = this._filtered ? this._filtered.length : 0;
    if (this._renderCount >= total) return;
    this._renderCount = Math.min(this._renderCount + BATCH, total);
    this.applyBatch();
  },

  // 把「过滤全量」的前 renderCount 条写入 data，其余留在实例上，避免长列表整体进渲染层
  applyBatch() {
    const list = this._filtered || [];
    this.setData({ cards: list.slice(0, this._renderCount), matchedCount: list.length });
  },

  selectCategory(e) { this.setData({ activeCategory: e.currentTarget.dataset.category }, () => this.filterCards()); },
  onSearchInput(e) { this.setData({ keyword: e.detail.value }, () => this.filterCards()); },
  clearSearch() { this.setData({ keyword: '' }, () => this.filterCards()); },

  // 按分类 + 关键词过滤：结果存到实例并重置分批计数，只渲染首屏批次
  filterCards() {
    const kw = (this.data.keyword || '').trim().toLowerCase();
    let result = cards;
    if (this.data.activeCategory !== '全部') result = result.filter((c) => c.cat === this.data.activeCategory);
    // 关键词同时命中徽章、药名、适应症、用法、禁忌、就医信号与分类
    if (kw) result = result.filter((c) => (c.badge + ' ' + c.title + ' ' + c.sub + ' ' + c.use + ' ' + c.warn + ' ' + c.see + ' ' + c.cat).toLowerCase().indexOf(kw) !== -1);
    this._filtered = result;
    this._renderCount = BATCH;
    this.applyBatch();
  },

  // 展开/收起详情：只写 expandedId，不重建列表
  toggleCard(e) {
    const id = e.currentTarget.dataset.id;
    if (!id) return;
    this.setData({ expandedId: this.data.expandedId === id ? '' : id });
  },

  copyItem(e) {
    const text = e.currentTarget.dataset.command;
    if (!text) return;
    wx.setClipboardData({ data: text, success: () => wx.showToast({ title: '已复制', icon: 'success' }), fail: () => wx.showToast({ title: '复制失败', icon: 'none' }) });
  },

  toggleFavorite() {
    const tool = tools.find((item) => item.id === TOOL_ID);
    if (!tool) { wx.showToast({ title: '工具配置不存在', icon: 'none' }); return; }
    try { const r = storage.toggleFavorite(tool); this.setData({ isFavorite: r.added }); wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' }); }
    catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  }
});
