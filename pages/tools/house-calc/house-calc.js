// 房产·装修计算器：得房率/公摊、二手房税费粗估、装修主材用量估算三类，均为本地近似测算。
// 税费随城市政策差异较大，页面已标注“仅供参考，以不动产交易中心为准”。
const storage = require('../../../utils/storage');

const TOOL_ID = 'house-calc';

function num(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return null;
  const n = Number(s);
  return isFinite(n) ? n : null;
}
function money(n) { return (Math.round(n * 100) / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function area(n) { return (Math.round(n * 100) / 100).toFixed(2); }

Page({
  data: {
    isFavorite: false,
    tab: 'ratio',                    // ratio 得房率 | tax 二手房税费 | reno 装修估算
    // 得房率
    buildArea: '100', innerArea: '78',
    // 二手房税费
    price: '200', tArea: '90', first: true, full2: true, only5: true,
    // 装修估算
    rL: '5', rW: '4', rH: '2.8', doorWin: '8', loss: '5', tile: '0.8', paintCan: '5',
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
  toggleFlag(e) { const key = e.currentTarget.dataset.key; const p = {}; p[key] = !this.data[key]; this.setData(p); this.run(); },

  out(title, lines) {
    const copy = lines.map((l) => l.k + '：' + l.v).join('\n');
    this.setData({ error: '', result: { title: title, lines: lines, copy: copy } });
  },

  run() {
    if (this.data.tab === 'tax') return this.calcTax();
    if (this.data.tab === 'reno') return this.calcReno();
    return this.calcRatio();
  },

  // 得房率 / 公摊
  calcRatio() {
    const b = num(this.data.buildArea), inn = num(this.data.innerArea);
    if (b === null || inn === null) { this.setData({ result: null, error: '请输入建筑面积与套内面积' }); return; }
    if (b <= 0) { this.setData({ result: null, error: '建筑面积需大于 0' }); return; }
    if (inn > b) { this.setData({ result: null, error: '套内面积不能大于建筑面积' }); return; }
    const pub = b - inn;
    this.out('得房率分析', [
      { k: '得房率', v: (inn / b * 100).toFixed(2) + '%' },
      { k: '公摊面积', v: area(pub) + ' ㎡' },
      { k: '公摊率', v: (pub / b * 100).toFixed(2) + '%' }
    ]);
  },

  // 二手房税费粗估（契税 + 增值税 + 个税）
  calcTax() {
    const wan = num(this.data.price), a = num(this.data.tArea);
    if (wan === null || a === null) { this.setData({ result: null, error: '请输入网签价与面积' }); return; }
    const price = wan * 10000;
    // 契税：首套 90㎡ 及以下 1%，以上 1.5%；二套 3%
    let deedRate = this.data.first ? (a <= 90 ? 0.01 : 0.015) : 0.03;
    const deed = price * deedRate;
    // 增值税：满 2 年普通住宅免征，否则约 5.3%
    const vat = this.data.full2 ? 0 : price * 0.053;
    // 个税：满五唯一免征，否则按 1% 核定
    const incomeTax = this.data.only5 ? 0 : price * 0.01;
    const total = deed + vat + incomeTax;
    this.out('二手房税费粗估', [
      { k: '契税', v: money(deed) + ' 元（' + (deedRate * 100) + '%）' },
      { k: '增值税及附加', v: money(vat) + ' 元' },
      { k: '个人所得税', v: money(incomeTax) + ' 元' },
      { k: '税费合计', v: money(total) + ' 元' }
    ]);
  },

  // 装修主材用量：墙顶涂刷面积、乳胶漆、地砖片数
  calcReno() {
    const L = num(this.data.rL), W = num(this.data.rW), H = num(this.data.rH);
    if (L === null || W === null || H === null) { this.setData({ result: null, error: '请输入长、宽与墙高' }); return; }
    if (L <= 0 || W <= 0 || H <= 0) { this.setData({ result: null, error: '尺寸需大于 0' }); return; }
    const doorWin = num(this.data.doorWin) || 0;
    const loss = (num(this.data.loss) || 0) / 100;
    const tile = num(this.data.tile), can = num(this.data.paintCan) || 5;

    const floor = L * W;
    const wall = 2 * (L + W) * H - doorWin;
    const paintArea = Math.max(0, wall) + floor; // 墙面 + 顶面
    const paintNeed = paintArea * (1 + loss);
    const liters = paintNeed / 12;                // 每升约涂刷 12㎡（两遍）
    const cans = Math.ceil(liters / can);

    const lines = [
      { k: '地面面积', v: area(floor) + ' ㎡' },
      { k: '墙面面积', v: area(Math.max(0, wall)) + ' ㎡（已扣门窗 ' + area(doorWin) + '）' },
      { k: '墙顶涂刷', v: area(paintArea) + ' ㎡' },
      { k: '乳胶漆', v: area(liters) + ' 升 ≈ ' + cans + ' 桶（' + can + 'L/桶，含损耗）' }
    ];
    if (tile && tile > 0) {
      const per = tile * tile;                    // 单片砖面积（㎡）
      const tiles = Math.ceil(floor * (1 + loss) / per);
      lines.push({ k: '地砖片数', v: tiles + ' 片（' + tile + 'm 方砖，含损耗）' });
    }
    this.out('装修用量估算', lines);
  },

  copyResult() {
    const text = this.data.result && this.data.result.copy;
    if (!text) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copied');
  }
});
