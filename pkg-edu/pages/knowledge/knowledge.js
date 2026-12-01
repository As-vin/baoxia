// 学科常识速查：一级「学科」→ 二级「分支」两层查看，避免九个分支挤在一排里翻不动。
// 一级切换时同步换掉该学科的口诀卡（先背规律，再查条目）；输入关键词后自动跨全部学科搜索。
// 分批渲染沿用 Linux 速查范式：首屏只送 BATCH 张卡进渲染层，触底再追加，未渲染的留在 this._filtered。
const tools = require('../../../data/tools');
const storage = require('../../../utils/storage');
const source = require('./knowledge-data');

const TOOL_ID = 'knowledge';
const SUBJECTS = source.subjects;
const ALL = '全部分支';
const TONES = ['tone-0', 'tone-1', 'tone-2', 'tone-3', 'tone-4', 'tone-5', 'tone-6', 'tone-7', 'tone-8', 'tone-9', 'tone-10', 'tone-11'];
// 徽章配色按分支取色，同一分支颜色固定，方便一眼辨认学科归属
const CAT_ORDER = SUBJECTS.reduce((acc, s) => acc.concat(s.cats), []);
function toneOf(cat) { const idx = CAT_ORDER.indexOf(cat); return TONES[(idx < 0 ? 0 : idx) % TONES.length]; }

const cards = source.items.map((it, index) => ({
  id: 'k' + index,
  badge: it.badge,
  title: it.title,
  sub: it.sub || '',
  desc: it.desc || '',
  cat: it.cat,
  subject: it.subject,
  tone: toneOf(it.cat),
  copy: it.copy || (it.title + '：' + (it.sub || it.desc || ''))
}));

// 一级标签上直接显示条目数，点进去前先知道厚度
const SUBJECT_TABS = SUBJECTS.map((s) => ({
  name: s.name,
  n: cards.filter((c) => c.subject === s.name).length,
  cats: [ALL].concat(s.cats.map((c) => ({ name: c, n: cards.filter((x) => x.cat === c).length })))
}));

const BATCH = 24;

Page({
  data: {
    subjectTabs: SUBJECT_TABS, activeSubject: SUBJECT_TABS[0].name,
    categories: SUBJECT_TABS[0].cats, activeCategory: ALL,
    mnemonics: SUBJECTS[0].mnemonics,
    keyword: '', searchAll: false,
    cards: [], matchedCount: 0, totalCount: cards.length,
    isFavorite: false, showBackToTop: false, isSticky: false, scrollTop: 0,
    copiedItem: ''
  },

  onLoad() { this._filtered = cards; this._renderCount = BATCH; this.refreshFavorite(); this.filterCards(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this._filtered = null; this._renderCount = BATCH; this.setData({ keyword: '', activeCategory: ALL }); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },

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

  // 一级：换学科 → 换分支列表与口诀卡，分支选择复位到「全部分支」
  selectSubject(e) {
    const name = e.currentTarget.dataset.subject;
    if (name === this.data.activeSubject) return;
    const tab = SUBJECT_TABS.find((s) => s.name === name);
    const src = SUBJECTS.find((s) => s.name === name);
    this.setData({ activeSubject: name, categories: tab.cats, activeCategory: ALL, mnemonics: src.mnemonics }, () => this.filterCards());
  },
  selectCategory(e) { this.setData({ activeCategory: e.currentTarget.dataset.category }, () => this.filterCards()); },
  onSearchInput(e) { this.setData({ keyword: e.detail.value }, () => this.filterCards()); },
  clearSearch() { this.setData({ keyword: '' }, () => this.filterCards()); },

  filterCards() {
    const kw = (this.data.keyword || '').trim().toLowerCase();
    let result = cards;
    // 有关键词时跨学科搜，避免「公式明明有、却因为不在当前标签下而搜不到」
    if (!kw) {
      result = result.filter((c) => c.subject === this.data.activeSubject);
      if (this.data.activeCategory !== ALL) result = result.filter((c) => c.cat === this.data.activeCategory);
    } else {
      result = result.filter((c) => (c.badge + ' ' + c.title + ' ' + c.sub + ' ' + c.desc + ' ' + c.subject + ' ' + c.cat).toLowerCase().indexOf(kw) !== -1);
    }
    this._filtered = result;
    this._renderCount = BATCH;
    this.setData({ searchAll: !!kw }, () => this.applyBatch());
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
