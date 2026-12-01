// 个税计算器：工资薪金综合所得，按年度汇算近似测算到手与税负。
// 应纳税所得额 = 年收入 − 6 万起征 − 三险一金 − 专项附加 − 其他扣除，套用年度七级超额累进税率。纯本机计算。
const storage = require('../../../utils/storage');

const TOOL_ID = 'income-tax';

// 综合所得年度税率表：[级距上限(元), 税率, 速算扣除数]
const BRACKETS = [
  [36000, 0.03, 0],
  [144000, 0.10, 2520],
  [300000, 0.20, 16920],
  [420000, 0.25, 31920],
  [660000, 0.30, 52920],
  [960000, 0.35, 85920],
  [Infinity, 0.45, 181920]
];

function num(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return null;
  const n = Number(s);
  return isFinite(n) ? n : null;
}
function money(n) { return (Math.round(n * 100) / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
// 命中级距：返回 [税率, 速算扣除数]
function findBracket(taxable) {
  for (let i = 0; i < BRACKETS.length; i++) {
    if (taxable <= BRACKETS[i][0]) return [BRACKETS[i][1], BRACKETS[i][2]];
  }
  return [0.45, 181920];
}

Page({
  data: {
    isFavorite: false,
    salary: '10000',      // 税前月薪
    insurance: '1050',    // 三险一金（个人月缴）
    special: '1000',      // 专项附加扣除（月）
    other: '0',           // 其他扣除（月）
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

  onField(e) {
    const key = e.currentTarget.dataset.key;
    const patch = {}; patch[key] = e.detail.value;
    this.setData(patch); this.run();
  },

  run() {
    const salary = num(this.data.salary);
    if (salary === null || salary < 0) { this.setData({ result: null, error: '请输入有效的税前月薪' }); return; }
    const insurance = num(this.data.insurance) || 0;
    const special = num(this.data.special) || 0;
    const other = num(this.data.other) || 0;

    const yearIncome = salary * 12;
    const yearDeduct = 60000 + insurance * 12 + special * 12 + other * 12;
    let taxable = yearIncome - yearDeduct;
    if (taxable < 0) taxable = 0;

    const [rate, qd] = findBracket(taxable);
    const yearTax = Math.max(0, taxable * rate - qd);
    const monthTax = yearTax / 12;
    const yearNet = yearIncome - insurance * 12 - yearTax; // 到手不扣专项附加（仅为计税减免）
    const monthNet = yearNet / 12;
    const burden = yearIncome > 0 ? (yearTax / yearIncome * 100) : 0;

    const lines = [
      { k: '年应纳税所得额', v: money(taxable) + ' 元' },
      { k: '适用税率', v: (rate * 100) + '%（速算扣除 ' + money(qd) + '）' },
      { k: '全年个税', v: money(yearTax) + ' 元' },
      { k: '月均个税', v: money(monthTax) + ' 元' },
      { k: '年税前收入', v: money(yearIncome) + ' 元' },
      { k: '年三险一金', v: money(insurance * 12) + ' 元' },
      { k: '年到手收入', v: money(yearNet) + ' 元' },
      { k: '月均到手', v: money(monthNet) + ' 元' },
      { k: '综合税负率', v: burden.toFixed(2) + '%' }
    ];
    const copy = lines.map((l) => l.k + '：' + l.v).join('\n');
    this.setData({ error: '', result: { title: '个税测算结果', lines: lines, copy: copy } });
  },

  copyResult() {
    const text = this.data.result && this.data.result.copy;
    if (!text) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copied');
  }
});
