// 常用网址大全页面：搜索 + 分类过滤 + 一键复制链接，数据来自本地 website-data.js。
// 卡片优先用站点自己的 favicon（官方真图标，直接拼 https://域名/favicon.ico，无需域名白名单）；
// 图标加载失败或站点不让外链时，自动降级回首字母彩色徽章，不会开天窗。
const tools = require('../../../data/tools');
const storage = require('../../../utils/storage');
const source = require('./website-data');

const TOOL_ID = 'website';
const categories = ['全部'].concat(source.categories);

// 分类 → 徽章配色（12 种预置色循环分配，未命中回落 tone-slate）
const TONES = {
  '搜索引擎': 'tone-blue', '综合门户': 'tone-red', '新闻资讯': 'tone-amber', '社交媒体': 'tone-pink',
  '视频音乐': 'tone-violet', '技术社区': 'tone-slate', '代码托管': 'tone-indigo', '开发文档': 'tone-teal',
  '框架生态': 'tone-green', '包管理': 'tone-cyan', '在线工具': 'tone-orange', 'API调试': 'tone-magenta',
  'AI工具': 'tone-pink', '云计算': 'tone-blue', '文档办公': 'tone-teal', '邮箱网盘': 'tone-indigo',
  '设计素材': 'tone-magenta', '图片工具': 'tone-cyan', '学习课程': 'tone-green', '学术文献': 'tone-violet',
  '金融财经': 'tone-red', '招聘求职': 'tone-orange', '购物生活': 'tone-amber', '参考查询': 'tone-slate'
};

// 取站点名首字作为徽章：拉丁字母取大写首字母，中文取首字。
function logoOf(name) {
  const first = (name || '').trim().charAt(0) || '站';
  return /[a-zA-Z]/.test(first) ? first.toUpperCase() : first;
}

// 站点官方图标：绝大多数站点都在根路径挂了 favicon.ico（部分只提供 favicon.png，
// 加载失败时走 onIconError 降级）。只用站点自身域名，不依赖第三方图标服务。
function iconOf(url) {
  const m = /^https?:\/\/([^/]+)/i.exec(url || '');
  return m ? 'https://' + m[1] + '/favicon.ico' : '';
}

function buildCard(item, index) {
  return {
    id: 'web-' + index,
    name: item.name,
    url: item.url,
    category: item.category,
    desc: item.desc || '',
    logo: logoOf(item.name),
    icon: iconOf(item.url),
    tone: TONES[item.category] || 'tone-slate'
  };
}

const cards = source.sites.map(buildCard);
const cardIndex = {};
cards.forEach(item => { cardIndex[item.id] = item; });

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
    copiedUrl: ''
  },

  onLoad() { this._filtered = cards; this._renderCount = BATCH; this.refreshFavorite(); this.filterCards(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this._filtered = null; this._renderCount = BATCH; this.setData({ keyword: '', activeCategory: '全部' }); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },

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
      result = result.filter(item => (item.name + ' ' + item.url + ' ' + item.category + ' ' + item.desc).toLowerCase().indexOf(keyword) !== -1);
    }
    this._filtered = result;
    this._renderCount = BATCH;
    this.applyBatch();
  },

  // 官方图标加载失败（站点没挂 favicon / 禁止外链）：清掉这一条的 icon，回退到字母徽章。
  // 失败标记写回模块级 cards 对象，所以重新搜索/切分类不会再去拉一个注定失败的地址。
  onIconError(e) {
    const id = e.currentTarget.dataset.id;
    const base = cardIndex[id];
    if (!base || !base.icon) return;
    base.icon = '';
    const i = this.data.cards.findIndex(item => item.id === id);
    if (i >= 0) this.setData({ ['cards[' + i + '].icon']: '' });
  },

  // 拷贝链接到剪贴板，提示去浏览器粘贴打开。
  copyItem(e) {
    const url = e.currentTarget.dataset.url;
    if (!url) return;
    storage.copyAndFlash(url, this, 'copiedUrl', 1200, url);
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
