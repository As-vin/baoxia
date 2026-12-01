// 记账单：记录红白喜事的收礼 / 送礼，本机持久化，汇总总收 / 总送 / 净额，并按人头归集往来。
// 全屏账单浮层：搜索 + 收/送/事由/日期区间过滤，明细/按人头/按事由/按月四种分组，
// 汇总卡片可下钻回明细；时间/金额双向排序；行内编辑回填表单。与收藏、置顶隔离，
// 缓存通过 storage.setToolCache 以 { items: [...] } 结构整体保存，仅存本机不外传。
const storage = require('../../../utils/storage');

const TOOL_ID = 'gift-ledger';
// 常见事由预设，点选即填，也允许手输覆盖
const OCCASIONS = ['婚礼', '生育满月', '生日', '乔迁', '升学', '丧葬', '节日', '看病', '其他'];

function pad(n) { return n < 10 ? '0' + n : '' + n; }
function todayStr() { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
// 金额容错：去掉千分位与空格，非法值归零，保留两位小数
function toAmt(v) {
  const n = parseFloat(String(v == null ? '' : v).replace(/[,\s￥¥]/g, ''));
  return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
}
// 元 → 展示串：整数不带小数，否则保留两位
function fmt(n) { return Number.isInteger(n) ? String(n) : n.toFixed(2); }

Page({
  data: {
    isFavorite: false,
    occasions: OCCASIONS,
    today: todayStr(),
    // 表单
    person: '', kind: 'in', occasion: '', amount: '', date: '', note: '',
    editingId: null,
    exported: false,
    // 视图：list 明细 / person 按人头
    view: 'list',
    records: [],
    persons: [],
    stat: { totalIn: '0', totalOut: '0', net: '0', netIn: true, count: 0 },
    // 全屏账单浮层
    billOpen: false,
    billGroup: 'list',      // list 明细 / person 按人头 / occ 按事由 / month 按月
    billType: 'all',        // all / in / out
    billOcc: '',            // 事由单选 chip，空=全部
    billSearch: '',
    billFrom: '', billTo: '',
    billSort: 'date',       // date / amount
    billAsc: false,         // 默认新的在前 / 金额大的在前
    billRows: [],
    billGroups: [],
    billStat: { totalIn: '0', totalOut: '0', net: '0', netIn: true, count: 0 }
  },

  onLoad() { this.refreshFavorite(); this.load(); },
  onShow() { this.refreshFavorite(); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  // ---- 载入 / 加工展示模型 ----
  load() {
    const cache = storage.getToolCache(TOOL_ID);
    this.render(cache && Array.isArray(cache.items) ? cache.items : []);
  },
  render(raw) {
    this._raw = raw;
    let totalIn = 0, totalOut = 0;
    const records = raw.map((it) => {
      if (it.kind === 'in') totalIn += it.amount; else totalOut += it.amount;
      return { id: it.id, person: it.person, kind: it.kind, occasion: it.occasion, amount: fmt(it.amount), date: it.date, note: it.note };
    }).sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0)); // 新的在前
    // 按人头归集
    const map = {};
    raw.forEach((it) => {
      const key = it.person || '(未填)';
      const g = map[key] || (map[key] = { person: key, in: 0, out: 0, n: 0 });
      if (it.kind === 'in') g.in += it.amount; else g.out += it.amount;
      g.n += 1;
    });
    const persons = Object.keys(map).map((k) => {
      const g = map[k];
      const net = Math.round((g.in - g.out) * 100) / 100;
      return { person: g.person, cin: fmt(Math.round(g.in * 100) / 100), cout: fmt(Math.round(g.out * 100) / 100), n: g.n, net: fmt(Math.abs(net)), netIn: net >= 0 };
    }).sort((a, b) => (b.in + b.out) - (a.in + a.out));
    const net = Math.round((totalIn - totalOut) * 100) / 100;
    this.setData({
      records, persons,
      stat: { totalIn: fmt(Math.round(totalIn * 100) / 100), totalOut: fmt(Math.round(totalOut * 100) / 100), net: fmt(Math.abs(net)), netIn: net >= 0, count: raw.length }
    });
  },
  persist(raw) { storage.setToolCache(TOOL_ID, { items: raw }); this.render(raw); if (this.data.billOpen) this.applyBill(); },

  // ---- 表单交互 ----
  onPerson(e) { this.setData({ person: e.detail.value }); },
  onKind(e) { this.setData({ kind: e.currentTarget.dataset.kind }); },
  // 事由 chip 再点一次即取消选择
  onOccasion(e) {
    const v = e.currentTarget.dataset.occasion;
    this.setData({ occasion: this.data.occasion === v ? '' : v });
  },
  onAmount(e) { this.setData({ amount: e.detail.value }); },
  onDate(e) { this.setData({ date: e.detail.value }); },
  onNote(e) { this.setData({ note: e.detail.value }); },
  setView(e) { this.setData({ view: e.currentTarget.dataset.view }); },

  save() {
    const person = (this.data.person || '').trim();
    const amt = toAmt(this.data.amount);
    if (!person) { wx.showToast({ title: '请填写对方称呼', icon: 'none' }); return; }
    if (amt <= 0) { wx.showToast({ title: '请输入大于 0 的金额', icon: 'none' }); return; }
    const date = this.data.date || todayStr();
    const rec = {
      id: this.data.editingId || ('g' + Date.now()),
      person, kind: this.data.kind, occasion: (this.data.occasion || '').trim(), amount: amt, date, note: (this.data.note || '').trim()
    };
    const raw = (this._raw || []).slice();
    const wasEdit = !!this.data.editingId;
    if (wasEdit) { const i = raw.findIndex((x) => x.id === this.data.editingId); if (i >= 0) raw[i] = rec; }
    else raw.push(rec);
    this.persist(raw);
    this.resetForm();
    try { wx.vibrateShort({ type: 'light' }); } catch (e) { wx.vibrateShort(); }
    wx.showToast({ title: wasEdit ? '已修改' : '已记一笔', icon: 'success' });
  },
  resetForm() { this.setData({ person: '', kind: 'in', occasion: '', amount: '', date: '', note: '', editingId: null }); },
  cancelEdit() { this.resetForm(); },

  edit(e) {
    const id = e.currentTarget.dataset.id;
    const it = (this._raw || []).find((x) => x.id === id);
    if (!it) return;
    this.setData({ person: it.person, kind: it.kind, occasion: it.occasion, amount: fmt(it.amount), date: it.date, note: it.note, editingId: id });
    wx.pageScrollTo({ scrollTop: 0, duration: 300 });
  },
  remove(e) {
    const id = e.currentTarget.dataset.id;
    const self = this;
    wx.showModal({
      title: '删除这条记录？', content: '删除后不可恢复。',
      success(r) {
        if (!r.confirm) return;
        self.persist((self._raw || []).filter((x) => x.id !== id));
        if (self.data.editingId === id) self.resetForm();
      }
    });
  },

  // ---- 导出一张纯文本流水表，复制后可粘贴到备忘录 / 微信 ----
  exportText() {
    const raw = this._raw || [];
    if (!raw.length) { wx.showToast({ title: '还没有记录', icon: 'none' }); return; }
    const rows = raw.slice().sort((a, b) => (a.date > b.date ? 1 : a.date < b.date ? -1 : 0));
    const lines = ['记账单 · 共 ' + rows.length + ' 笔'];
    rows.forEach((it) => lines.push(it.date + '  ' + (it.kind === 'in' ? '收 ' : '送 ') + fmt(it.amount) + '  ' + it.person + (it.occasion ? '（' + it.occasion + '）' : '') + (it.note ? ' ' + it.note : '')));
    const st = this.data.stat;
    lines.push('', '合计：收 ' + st.totalIn + ' 元 / 送 ' + st.totalOut + ' 元 / 净' + (st.netIn ? '收入 ' : '支出 ') + st.net + ' 元');
    storage.copyAndFlash(lines.join('\n'), this, 'exported');
  },
  clearAll() {
    if (!(this._raw || []).length) { wx.showToast({ title: '本来就是空的', icon: 'none' }); return; }
    const self = this;
    wx.showModal({
      title: '清空全部记录？', content: '将删除本机保存的所有人情往来记录，不可恢复。',
      success(r) { if (r.confirm) { self.persist([]); self.resetForm(); } }
    });
  },

  // ---- 全屏账单浮层 ----
  openBill() { this.setData({ billOpen: true }); this.applyBill(); },
  closeBill() { this.setData({ billOpen: false }); },
  noop() {},
  onBillSearch(e) { this.setData({ billSearch: e.detail.value }); this.applyBill(); },
  setBillType(e) { this.setData({ billType: e.currentTarget.dataset.type }); this.applyBill(); },
  setBillOcc(e) {
    const v = e.currentTarget.dataset.occasion;
    this.setData({ billOcc: this.data.billOcc === v ? '' : v });
    this.applyBill();
  },
  onBillFrom(e) { this.setData({ billFrom: e.detail.value }); this.applyBill(); },
  onBillTo(e) { this.setData({ billTo: e.detail.value }); this.applyBill(); },
  clearBillFilter() { this.setData({ billType: 'all', billOcc: '', billSearch: '', billFrom: '', billTo: '' }); this.applyBill(); },
  setBillGroup(e) { this.setData({ billGroup: e.currentTarget.dataset.group }); this.applyBill(); },
  // 排序：同字段再点切方向，换字段默认大值在前
  setBillSort(e) {
    const k = e.currentTarget.dataset.k;
    if (this.data.billSort === k) this.setData({ billAsc: !this.data.billAsc });
    else this.setData({ billSort: k, billAsc: false });
    this.applyBill();
  },
  // 汇总卡片下钻：带回该过滤条件切明细视图
  billDrill(e) {
    const g = e.currentTarget.dataset.g, v = e.currentTarget.dataset.v;
    if (g === 'person') this.setData({ billSearch: v === '(未填)' ? '' : v, billGroup: 'list' });
    else if (g === 'occ') this.setData({ billOcc: v === '(未填事由)' ? '' : v, billGroup: 'list' });
    else {
      const y = parseInt(v.slice(0, 4), 10), m = parseInt(v.slice(5, 7), 10);
      const last = new Date(y, m, 0).getDate();
      this.setData({ billFrom: v + '-01', billTo: v + '-' + pad(last), billGroup: 'list' });
    }
    this.applyBill();
  },
  applyBill() {
    const d = this.data;
    const kw = (d.billSearch || '').trim().toLowerCase();
    const rows = (this._raw || []).filter((it) => {
      if (d.billType !== 'all' && it.kind !== d.billType) return false;
      if (d.billOcc && it.occasion !== d.billOcc) return false;
      if (d.billFrom && it.date < d.billFrom) return false;
      if (d.billTo && it.date > d.billTo) return false;
      if (kw) {
        const hay = ((it.person || '') + ' ' + (it.note || '') + ' ' + (it.occasion || '')).toLowerCase();
        if (hay.indexOf(kw) < 0) return false;
      }
      return true;
    });
    let totalIn = 0, totalOut = 0;
    rows.forEach((it) => { if (it.kind === 'in') totalIn += it.amount; else totalOut += it.amount; });
    const net = Math.round((totalIn - totalOut) * 100) / 100;
    const billStat = { totalIn: fmt(Math.round(totalIn * 100) / 100), totalOut: fmt(Math.round(totalOut * 100) / 100), net: fmt(Math.abs(net)), netIn: net >= 0, count: rows.length };
    let billRows = [], billGroups = [];
    if (d.billGroup === 'list') {
      const asc = d.billAsc;
      billRows = rows.slice().sort((a, b) => {
        let cmp;
        if (d.billSort === 'amount') cmp = a.amount - b.amount;
        else cmp = a.date < b.date ? -1 : (a.date > b.date ? 1 : 0);
        return asc ? cmp : -cmp;
      }).map((it) => ({ id: it.id, person: it.person, kind: it.kind, occasion: it.occasion, amount: fmt(it.amount), date: it.date, note: it.note }));
    } else {
      const keyOf = d.billGroup === 'person' ? ((it) => it.person || '(未填)') : (d.billGroup === 'occ' ? ((it) => it.occasion || '(未填事由)') : ((it) => it.date.slice(0, 7)));
      const map = {};
      rows.forEach((it) => {
        const key = keyOf(it);
        const g = map[key] || (map[key] = { key, in: 0, out: 0, n: 0 });
        if (it.kind === 'in') g.in += it.amount; else g.out += it.amount;
        g.n += 1;
      });
      billGroups = Object.keys(map).map((k) => {
        const g = map[k];
        const gn = Math.round((g.in - g.out) * 100) / 100;
        return { key: k, n: g.n, cin: fmt(Math.round(g.in * 100) / 100), cout: fmt(Math.round(g.out * 100) / 100), net: fmt(Math.abs(gn)), netIn: gn >= 0 };
      }).sort((a, b) => b.n - a.n);
    }
    this.setData({ billStat, billRows, billGroups });
  },
  // 账单行点「编辑」：关浮层回填表单
  editFromBill(e) { this.setData({ billOpen: false }); this.edit(e); }
});
