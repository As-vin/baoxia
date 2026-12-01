// 房贷计算器：商贷 / 公积金 / 组合贷，等额本息与等额本金两种还款方式。
// 计算在本地纯 JS 完成，给出月供、总利息、还款总额与首末期明细，结果可一键复制。
const storage = require('../../../utils/storage');

const TOOL_ID = 'mortgage';

// 数值解析：空/非法返回 null，避免 NaN 污染结果
function num(v) {
  const s = String(v == null ? '' : v).trim();
  if (!s) return null;
  const n = Number(s);
  return isFinite(n) ? n : null;
}
function money(n) { return (Math.round(n * 100) / 100).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

// 逐月本金/利息序列（多笔按本金占比合并），供还款曲线图使
function monthSeries(parts, years, method) {
  const n = Math.round(years * 12);
  const totalAmt = parts.reduce((s, p) => s + p.amount, 0);
  const arr = [];
  for (let k = 1; k <= n; k++) {
    let pr = 0, it = 0;
    parts.forEach(p => {
      const i = p.rate / 100 / 12;
      let mp, mi;
      if (method === 'equal') {
        const f = Math.pow(1 + i, n);
        const pay = i === 0 ? p.amount / n : p.amount * i * f / (f - 1);
        mi = p.amount * i * (1 - Math.pow(1 + i, k - 1)); // 利息随剩余本金递减
        mp = pay - mi;
      } else {
        mp = p.amount / n;
        mi = (p.amount - p.amount * (k - 1) / n) * i;
      }
      if (parts.length > 1) { const w = p.amount / totalAmt; mp *= w; mi *= w; }
      pr += mp; it += mi;
    });
    arr.push({ p: pr, i: it });
  }
  return arr;
}

// 降采样为最多 48 根柱子，并换算为百分比高度
function buildChart(series) {
  if (!series.length) return [];
  const S = 48;
  const step = Math.max(1, Math.floor(series.length / S));
  const bars = [];
  for (let k = 0; k < series.length; k += step) bars.push(series[k]);
  let max = 0;
  bars.forEach(b => { const t = b.p + b.i; if (t > max) max = t; });
  if (!max) return [];
  return bars.map((b, idx) => ({
    h: +(b.p / max * 100).toFixed(1),
    hi: +(b.i / max * 100).toFixed(1),
    d: idx * 10
  }));
}

// 计算单笔贷款：amount 元，annualRate 年利率百分数，years 年数，method equal|principal
function calcPart(amount, annualRate, years, method) {
  const n = Math.round(years * 12);                 // 总期数（月）
  const i = annualRate / 100 / 12;                  // 月利率
  if (n <= 0) return null;
  if (method === 'equal') {
    let month;
    let totalInterest;
    if (i === 0) { month = amount / n; totalInterest = 0; }
    else {
      const f = Math.pow(1 + i, n);
      month = amount * i * f / (f - 1);
      totalInterest = month * n - amount;
    }
    return { method: 'equal', month: month, firstInterest: amount * i, totalInterest: totalInterest, totalPayment: amount + totalInterest };
  }
  // 等额本金：每月本金固定，利息随剩余本金递减
  const principalPerMonth = amount / n;
  const first = principalPerMonth + amount * i;     // 首月月供（最高）
  const last = principalPerMonth + principalPerMonth * i; // 末月月供（最低）
  const decrease = principalPerMonth * i;           // 每月递减额
  const totalInterest = amount * i * (n + 1) / 2;   // 总利息等差数列求和
  return { method: 'principal', first: first, last: last, decrease: decrease, totalInterest: totalInterest, totalPayment: amount + totalInterest };
}

Page({
  data: {
    isFavorite: false,
    loanType: 'normal',          // normal 商贷 | fund 公积金 | combo 组合
    method: 'equal',             // equal 等额本息 | principal 等额本金
    cAmount: '100', cRate: '4.2',// 商贷：金额(万) 利率(%)
    fAmount: '60', fRate: '3.1', // 公积金：金额(万) 利率(%)
    years: '30',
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

  setType(e) { this.setData({ loanType: e.currentTarget.dataset.type }); this.run(); },
  setMethod(e) { this.setData({ method: e.currentTarget.dataset.method }); this.run(); },
  onField(e) {
    const key = e.currentTarget.dataset.key;
    const patch = {}; patch[key] = e.detail.value;
    this.setData(patch); this.run();
  },

  run() {
    const d = this.data;
    const years = num(d.years);
    const parts = [];
    if (d.loanType !== 'fund') {
      const amt = num(d.cAmount), rate = num(d.cRate);
      if (amt === null || amt <= 0) { this.setData({ result: null, error: '请填写有效的商贷金额' }); return; }
      parts.push({ label: '商业贷款', amount: amt * 10000, rate: rate || 0 });
    }
    if (d.loanType !== 'normal') {
      const amt = num(d.fAmount), rate = num(d.fRate);
      if (amt === null || amt <= 0) { this.setData({ result: null, error: '请填写有效的公积金贷款金额' }); return; }
      parts.push({ label: '公积金贷款', amount: amt * 10000, rate: rate || 0 });
    }
    if (years === null || years <= 0) { this.setData({ result: null, error: '请填写有效的贷款年限' }); return; }

    const isCombo = parts.length > 1;
    const lines = [];
    let sumMonth = 0, sumInterest = 0, sumPrincipal = 0, totalAmount = 0;
    let ok = true;
    parts.forEach((p) => {
      const r = calcPart(p.amount, p.rate, years, d.method);
      if (!r) { ok = false; return; }
      totalAmount += p.amount; sumInterest += r.totalInterest; sumPrincipal += p.amount;
      if (d.method === 'equal') {
        sumMonth += r.month;
        if (isCombo) lines.push({ k: p.label + '月供', v: money(r.month) + ' 元' });
      } else {
        sumMonth += r.first; // 合计首月月供
        if (isCombo) lines.push({ k: p.label + '首月', v: money(r.first) + ' 元' });
      }
    });
    if (!ok) { this.setData({ result: null, error: '参数有误，请检查金额与利率' }); return; }

    const totalPayment = sumPrincipal + sumInterest;
    if (d.method === 'equal') {
      if (!isCombo) lines.push({ k: '每月月供', v: money(sumMonth) + ' 元（全期固定）' });
      else lines.push({ k: '合计月供', v: money(sumMonth) + ' 元（全期固定）' });
    } else {
      lines.push({ k: '首月月供', v: money(sumMonth) + ' 元（逐月递减）' });
      if (!isCombo) {
        // 单笔时补充末期与递减额
        const r = calcPart(parts[0].amount, parts[0].rate, years, d.method);
        lines.push({ k: '末月月供', v: money(r.last) + ' 元' });
        lines.push({ k: '每月递减', v: money(r.decrease) + ' 元' });
      }
    }
    lines.push({ k: '贷款总额', v: money(totalAmount) + ' 元' });
    lines.push({ k: '支付利息', v: money(sumInterest) + ' 元' });
    lines.push({ k: '还款总额', v: money(totalPayment) + ' 元' });
    lines.push({ k: '贷款年限', v: years + ' 年（' + Math.round(years * 12) + ' 期）' });

    const copy = lines.map((l) => l.k + '：' + l.v).join('\n');
    const chart = buildChart(monthSeries(parts, years, d.method));
    this.setData({ error: '', result: { title: '还款测算结果', lines: lines, chart: chart, copy: copy } });
  },

  copyResult() {
    const text = this.data.result && this.data.result.copy;
    if (!text) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copied');
  },

  reset() {
    this.setData({ cAmount: '100', cRate: '4.2', fAmount: '60', fRate: '3.1', years: '30' });
    this.run();
  }
});
