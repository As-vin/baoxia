// 用车计算器：百公里油耗测算 与 行程油费/过路费预估，本地完成，结果可复制。
const storage = require('../../../utils/storage');

const TOOL_ID = 'car-calc';

function num(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return null;
  const n = Number(s);
  return isFinite(n) ? n : null;
}
function money(n) { return (Math.round(n * 100) / 100).toFixed(2); }

Page({
  data: {
    isFavorite: false,
    tab: 'fuel',                       // fuel 油耗 | trip 行程费用
    distance: '500', liters: '45', oilPrice: '7.8',   // 油耗：里程/加油量/油价
    tDistance: '300', tConsume: '8', tPrice: '7.8', toll: '120', // 行程：里程/百公里油耗/油价/过路费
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
  onField(e) { const key = e.currentTarget.dataset.key; const p = {}; p[key] = e.detail.value; this.setData(p); this.run(); },

  out(title, lines) {
    const copy = lines.map((l) => l.k + '：' + l.v).join('\n');
    this.setData({ error: '', result: { title: title, lines: lines, copy: copy } });
  },

  run() { if (this.data.tab === 'trip') return this.calcTrip(); return this.calcFuel(); },

  calcFuel() {
    const dist = num(this.data.distance), liters = num(this.data.liters), price = num(this.data.oilPrice);
    if (dist === null || liters === null) { this.setData({ result: null, error: '请输入里程与加油量' }); return; }
    if (dist <= 0) { this.setData({ result: null, error: '行驶里程需大于 0' }); return; }
    const per100 = liters / dist * 100;
    const lines = [{ k: '百公里油耗', v: per100.toFixed(2) + ' L/100km' }];
    if (price && price > 0) lines.push({ k: '每公里油费', v: money(per100 / 100 * price) + ' 元' });
    this.out('油耗测算', lines);
  },

  calcTrip() {
    const dist = num(this.data.tDistance), consume = num(this.data.tConsume), price = num(this.data.tPrice), toll = num(this.data.toll) || 0;
    if (dist === null || consume === null) { this.setData({ result: null, error: '请输入里程与百公里油耗' }); return; }
    if (dist <= 0) { this.setData({ result: null, error: '行驶里程需大于 0' }); return; }
    const liters = dist / 100 * consume;
    const fuelCost = price ? liters * price : 0;
    const total = fuelCost + toll;
    this.out('行程费用预估', [
      { k: '预计耗油', v: liters.toFixed(2) + ' L' },
      { k: '油费', v: money(fuelCost) + ' 元' },
      { k: '过路费', v: money(toll) + ' 元' },
      { k: '单程总成本', v: money(total) + ' 元' },
      { k: '每公里成本', v: money(total / dist) + ' 元' }
    ]);
  },

  copyResult() {
    const text = this.data.result && this.data.result.copy;
    if (!text) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copied');
  }
});
