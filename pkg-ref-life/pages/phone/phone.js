// 常用电话号码速查页面：搜索 + 分类过滤 + 一键拨号 / 拷贝号码，数据来自本地 phone-data.js。
// 复用端口对照表的长列表骨架：号码徽章 + 名称 + 分类 + 说明，卡片底部放「拨号 / 拷贝」两个操作。
const tools = require('../../../data/tools');
const storage = require('../../../utils/storage');
const source = require('./phone-data');

const TOOL_ID = 'phone';
const categories = ['全部'].concat(source.categories);

// 分类 → 徽章配色：不同业务大类用不同色相，便于快速区分。
const TONES = {
  '紧急报警': 'tone-red',
  '政务热线': 'tone-blue',
  '公共事业': 'tone-teal',
  '通信运营商': 'tone-indigo',
  '银行客服': 'tone-amber',
  '保险证券': 'tone-violet',
  '交通出行': 'tone-cyan',
  '邮政快递': 'tone-orange',
  '生活查号': 'tone-slate'
};

// 把一条电话记录加工成卡片展示模型
function buildCard(item, index) {
  return {
    id: 'ph-' + index,
    name: item.name,
    number: item.number,
    category: item.category,
    desc: item.desc || '',
    tone: TONES[item.category] || 'tone-slate'
  };
}

const cards = source.phones.map(buildCard);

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
    isSticky: false, scrollTop: 0,
    copiedNumber: ''
  },

  onLoad() { this._filtered = cards; this._renderCount = BATCH; this.refreshFavorite(); this.filterCards(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this._filtered = null; this._renderCount = BATCH; this.setData({ keyword: '', activeCategory: '全部' }); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },

  // 滚动：搜索栏吸顶状态 + 回顶按钮显隐（仅在状态变化时 setData，避免频繁渲染）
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
    const keyword = (this.data.keyword || '').trim().toLowerCase();
    let result = cards;
    if (this.data.activeCategory !== '全部') result = result.filter(item => item.category === this.data.activeCategory);
    if (keyword) {
      result = result.filter(item => (item.number + ' ' + item.name + ' ' + item.category + ' ' + item.desc).toLowerCase().indexOf(keyword) !== -1);
    }
    this._filtered = result;
    this._renderCount = BATCH;
    this.applyBatch();
  },

  // 一键拨号：调用系统电话（wx.makePhoneCall 对任意号码可用，无需域名白名单）。
  callItem(e) {
    const number = e.currentTarget.dataset.number;
    if (!number) return;
    wx.makePhoneCall({
      phoneNumber: number,
      fail: () => wx.showToast({ title: '已取消拨号', icon: 'none' })
    });
  },

  // 拷贝号码到剪贴板。
  copyItem(e) {
    const number = e.currentTarget.dataset.number;
    if (!number) return;
    storage.copyAndFlash(number, this, 'copiedNumber', 1200, number);
  },

  toggleFavorite() {
    const tool = tools.find(item => item.id === TOOL_ID);
    if (!tool) { wx.showToast({ title: '工具配置不存在', icon: 'none' }); return; }
    try {
      const result = storage.toggleFavorite(tool);
      this.setData({ isFavorite: result.added });
      wx.showToast({ title: result.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  }
});
