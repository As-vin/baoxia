// 元素周期表速查：顶部先给背诵口诀，下面是搜索 + 分类过滤 + 一键复制，数据来自 periodic-data.js。
// 复用规格速查的通用 B 型长列表骨架（吸顶搜索 / 分类横滑 / 徽章卡片 / 回顶 / 收藏）。
const tools = require('../../../data/tools');
const storage = require('../../../utils/storage');
const source = require('./periodic-data');

const TOOL_ID = 'periodic';
const categories = ['全部'].concat(source.categories);
// 9 个分类色调，按分类序号取模分配，保证同类别同色、视觉稳定
const TONES = ['tone-0', 'tone-1', 'tone-2', 'tone-3', 'tone-4', 'tone-5', 'tone-6', 'tone-7', 'tone-8', 'tone-9', 'tone-10', 'tone-11'];
function toneOf(cat) { const idx = source.categories.indexOf(cat); return TONES[(idx < 0 ? 0 : idx) % TONES.length]; }

// 口诀分两大块：①–⑨ 是顺着表的顺序背，⑩ 之后是规律与速记，加分组标题方便跳读
const GAP_A = '一、按顺序背下来（前 20 → 逐周期 1–118 → 镧系/锕系 → 主族同族）';
const GAP_B = '二、规律与速记（化合价 · 活动性 · 含量 · 原子量 · 周期族 · 偏旁 · 读音 · 符号）';
const BRIEF_LEN = 46;
// 折叠态只留一行摘要：取首行首句，避免整段口诀把元素列表顶到屏幕外
function briefOf(d) {
  const head = String(d || '').split(String.fromCharCode(10))[0];
  return head.length > BRIEF_LEN ? head.slice(0, BRIEF_LEN) + '…' : head;
}
const mnList = source.mnemonics.map((m, i) => ({
  idx: i, t: m.t, d: m.d, brief: briefOf(m.d),
  open: i === 0, gap: i === 0 ? GAP_A : (i === 9 ? GAP_B : '')
}));

const cards = source.items.map((it) => {
  const heavy = !it.cn;
  return {
    id: 'e' + it.Z,
    badge: it.sym,
    title: heavy ? it.sym : (it.cn + '（' + it.sym + '）'),
    sub: '第 ' + it.Z + ' 号 · 相对原子质量 ' + it.mass,
    desc: it.cat + (heavy ? ' · 超重人工合成，中文名超显示字符集' : ''),
    cat: it.cat,
    tone: toneOf(it.cat),
    copy: it.sym + (it.cn ? ' ' + it.cn : '') + ' 原子序数' + it.Z + ' 相对原子质量' + it.mass
  };
});

// 分批渲染：首屏只把前 BATCH 张卡片送进渲染层，触底再追加（与 Linux 速查同一范式）。
// 长列表一次性 setData 会明显拖慢首屏与首次滑动，未渲染的数据留在实例上（this._filtered）。
const BATCH = 24;

Page({
  data: { categories, activeCategory: '全部', mnemonics: mnList, mnOpen: true, mnAll: false, keyword: '', cards: [], matchedCount: 0, totalCount: cards.length, isFavorite: false, showBackToTop: false, isSticky: false, scrollTop: 0, copiedMn: false, copiedItem: '' },

  onLoad() { this._filtered = cards; this._renderCount = BATCH; this.refreshFavorite(); this.filterCards(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this._filtered = null; this._renderCount = BATCH; this.setData({ keyword: '', activeCategory: '全部' }); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },

  // 整卡收起：查元素时一键让口诀消失（保留此方法，别被逐条折叠替代）
  toggleMn() { this.setData({ mnOpen: !this.data.mnOpen }); },
  // 逐条手风琴：默认只展开第一条，想背哪条点哪条，篇幅不再失控
  toggleOne(e) {
    const i = Number(e.currentTarget.dataset.idx);
    const list = this.data.mnemonics;
    if (!(i >= 0 && list[i])) return;
    const open = !list[i].open;
    const patch = {};
    patch['mnemonics[' + i + '].open'] = open;
    patch.mnAll = list.every((m, k) => (k === i ? open : m.open));
    this.setData(patch);
  },
  toggleAll() {
    const open = !this.data.mnAll;
    const patch = { mnAll: open };
    for (let i = 0; i < this.data.mnemonics.length; i++) { patch['mnemonics[' + i + '].open'] = open; }
    this.setData(patch);
  },
  // 背的时候多半在别处，给一个「复制全部」把整套口诀带走
  copyMnemonics() {
    const text = this.data.mnemonics.map((m) => m.t + String.fromCharCode(10) + m.d).join(String.fromCharCode(10) + String.fromCharCode(10));
    storage.copyAndFlash(text, this, 'copiedMn');
  },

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
