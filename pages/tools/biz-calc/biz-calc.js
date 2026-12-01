// 生意计算器：毛利/售价/折扣 与 良率/不良率 两类常用经营测算，结果可复制。
// 每个 Tab 只做本领域计算，纯本地完成，输入非法时给友好提示。
const storage = require('../../../utils/storage');

const TOOL_ID = 'biz-calc';

function num(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return null;
  const n = Number(s);
  return isFinite(n) ? n : null;
}
function money(n) { return (Math.round(n * 100) / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function pct(n) { return (Math.round(n * 100) / 100).toFixed(2) + '%'; }

Page({
  data: {
    isFavorite: false,
    tab: 'profit',                 // profit 毛利 | yield 良率
    pmode: 'margin',               // margin 售价算毛利 | target 目标反推售价 | discount 折扣
    cost: '80', price: '120',      // 成本 / 售价
    target: '30',                  // 目标毛利率 %
    orig: '299', disc: '8.8',      // 原价 / 折扣(几折)
    total: '1000', good: '980',    // 投入 / 良品
    result: null, error: '',
    copied: false
  },

  onLoad() { this.refreshFavorite(); this.run(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this.setData({ result: null, error: '' }); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  setTab(e) { this.setData({ tab: e.currentTarget.dataset.tab }); this.run(); },
  setPmode(e) { this.setData({ pmode: e.currentTarget.dataset.pmode }); this.run(); },
  onField(e) {
    const key = e.currentTarget.dataset.key;
    const patch = {}; patch[key] = e.detail.value;
    this.setData(patch); this.run();
  },

  out(title, lines) {
    const copy = lines.map((l) => l.k + '：' + l.v).join('\n');
    this.setData({ error: '', result: { title: title, lines: lines, copy: copy } });
  },

  run() {
    if (this.data.tab === 'yield') return this.calcYield();
    const m = this.data.pmode;
    if (m === 'margin') return this.calcMargin();
    if (m === 'target') return this.calcTarget();
    return this.calcDiscount();
  },

  // 已知成本、售价：算毛利额、销售毛利率、成本利润率
  calcMargin() {
    const cost = num(this.data.cost), price = num(this.data.price);
    if (cost === null || price === null) { this.setData({ result: null, error: '请输入成本与售价' }); return; }
    if (price <= cost) { this.setData({ result: null, error: '售价应高于成本才有毛利' }); return; }
    const profit = price - cost;
    this.out('毛利分析', [
      { k: '毛利额', v: money(profit) + ' 元' },
      { k: '销售毛利率', v: pct(profit / price * 100) },
      { k: '成本利润率', v: pct(profit / cost * 100) }
    ]);
  },

  // 已知成本、目标销售毛利率：反推定价
  calcTarget() {
    const cost = num(this.data.cost), target = num(this.data.target);
    if (cost === null || target === null) { this.setData({ result: null, error: '请输入成本与目标毛利率' }); return; }
    if (target >= 100) { this.setData({ result: null, error: '目标毛利率需小于 100%' }); return; }
    const price = cost / (1 - target / 100);
    this.out('目标毛利反推', [
      { k: '建议售价', v: money(price) + ' 元' },
      { k: '毛利额', v: money(price - cost) + ' 元' },
      { k: '成本利润率', v: pct((price - cost) / cost * 100) }
    ]);
  },

  // 原价 + 折扣（几折，如 8.8 折）→ 折后价、省额、折扣率
  calcDiscount() {
    const orig = num(this.data.orig), disc = num(this.data.disc);
    if (orig === null || disc === null) { this.setData({ result: null, error: '请输入原价与折扣' }); return; }
    if (disc <= 0 || disc > 10) { this.setData({ result: null, error: '折扣应在 0～10 之间（如 8.8 折填 8.8）' }); return; }
    const now = orig * disc / 10;
    this.out('折扣计算', [
      { k: '折后价', v: money(now) + ' 元' },
      { k: '到手省', v: money(orig - now) + ' 元' },
      { k: '相当于', v: disc.toFixed(2) + ' 折（' + pct(disc / 10 * 100) + '）' }
    ]);
  },

  // 投入 / 良品 → 良率、不良率、不良数、PPM
  calcYield() {
    const total = num(this.data.total), good = num(this.data.good);
    if (total === null || good === null) { this.setData({ result: null, error: '请输入投入数与良品数' }); return; }
    if (total <= 0) { this.setData({ result: null, error: '投入数需大于 0' }); return; }
    if (good > total) { this.setData({ result: null, error: '良品数不能大于投入数' }); return; }
    const bad = total - good;
    const yieldRate = good / total * 100;
    this.out('良率分析', [
      { k: '良品率', v: pct(yieldRate) },
      { k: '不良率', v: pct(100 - yieldRate) },
      { k: '不良数', v: money(bad) + ' 个' },
      { k: '不良 PPM', v: money((100 - yieldRate) * 10000) }
    ]);
  },

  copyResult() {
    const text = this.data.result && this.data.result.copy;
    if (!text) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copied');
  }
});
