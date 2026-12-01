// MIME 类型对照表页面：只做检索与展示，数据全部来自本地 mime-data.js，结构与状态码速查一致。
// 卡片展示扩展名 + MIME 类型 + 说明，支持「后缀 ↔ 类型」双向搜索，右下角复制类型。
const tools = require('../../../data/tools');
const storage = require('../../../utils/storage');
const source = require('./mime-data');

const TOOL_ID = 'mime';
const categories = ['全部'].concat(source.categories);

// 把一条对照项加工成卡片展示模型
function buildCard(item, index) {
  return {
    id: 'mime-' + index,
    ext: item.ext,
    type: item.type,
    category: item.category,
    desc: item.desc || '',
    // 复制内容即 MIME 类型本体
    copyText: item.type
  };
}

const cards = source.types.map(buildCard);

// 分批渲染：首屏只把前 BATCH 张卡片送进渲染层，触底再追加（与 Linux 速查同一范式）。
// 长列表一次性 setData 会明显拖慢首屏与首次滑动，未渲染的数据留在实例上（this._filtered）。
const BATCH = 24;

Page({
  data: {
    categories,
    activeCategory: '全部',
    keyword: '',
    cards: [],
    matchedCount: 0,
    totalCount: cards.length,
    isFavorite: false,
    showBackToTop: false,
    isSticky: false, scrollTop: 0
  },

  onLoad() { this._filtered = cards; this._renderCount = BATCH; this.refreshFavorite(); this.filterCards(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this._filtered = null; this._renderCount = BATCH; this.setData({ keyword: '', activeCategory: '全部' }); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },

  // 滚动：搜索栏吸顶状态 + 回顶按钮显隐（仅在状态变化时 setData，规范 2.4）
  onScrollView(e) {
    const scrollTop = e.detail.scrollTop; this._scrollTop = scrollTop;
    const isSticky = scrollTop > 180;
    const showBackToTop = scrollTop > 200;
    if (isSticky !== this.data.isSticky || showBackToTop !== this.data.showBackToTop) {
      this.setData({ isSticky, showBackToTop });
    }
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
    // 归一化关键词：去掉前导点，.png 与 png 等价，双向匹配后缀或类型
    const keyword = (this.data.keyword || '').trim().toLowerCase().replace(/^\./, '');
    let result = cards;
    if (this.data.activeCategory !== '全部') result = result.filter(item => item.category === this.data.activeCategory);
    if (keyword) {
      result = result.filter(item => (item.ext + ' ' + item.type + ' ' + item.desc).toLowerCase().indexOf(keyword) !== -1);
    }
    this._filtered = result;
    this._renderCount = BATCH;
    this.applyBatch();
  },

  copyItem(e) {
    const text = e.currentTarget.dataset.command;
    if (!text) return;
    wx.setClipboardData({
      data: text,
      success: () => wx.showToast({ title: '类型已复制', icon: 'success' }),
      fail: () => wx.showToast({ title: '复制失败', icon: 'none' })
    });
  },

  toggleFavorite() {
    const tool = tools.find(item => item.id === TOOL_ID);
    if (!tool) { wx.showToast({ title: '已并入开发速查，请收藏入口页', icon: 'none' }); return; }
    try {
      const result = storage.toggleFavorite(tool);
      this.setData({ isFavorite: result.added });
      wx.showToast({ title: result.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  }
});
