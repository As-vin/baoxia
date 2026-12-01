// 到期倒计时：录入证件/药品/账户等多目标到期日，本地持久化，按剩余天数升序、临期标红。
// 与收藏、置顶隔离，缓存通过 storage.setToolCache 以 { items: [...] } 结构整体保存。
const storage = require('../../../utils/storage');
const calendar = require('../../../utils/phone-calendar');

const TOOL_ID = 'reminder';
const DAY = 86400000;
const CAL_MAX = 50; // 单次写日历上限，与 utils/phone-calendar 保持一致
const TAGS = ['证件', '药品', '合同', '账单', '其他'];

function pad(n) { return n < 10 ? '0' + n : '' + n; }
function todayStr() { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function toDay(str) { const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec((str || '').trim()); if (!m) return null; return Date.UTC(+m[1], +m[2] - 1, +m[3]); }
function todayUTC() { const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(todayStr()); return Date.UTC(+m[1], +m[2] - 1, +m[3]); }

Page({
  data: {
    isFavorite: false,
    items: [],
    name: '', tag: '证件', date: '',
    editingId: null,
    // calBusy：写日历进行中（连点保护，避开重复弹授权框）
    calBusy: false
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

  // 从缓存载入并按剩余天数升序加工展示模型
  load() {
    const cache = storage.getToolCache(TOOL_ID);
    const raw = cache && Array.isArray(cache.items) ? cache.items : [];
    this.render(raw);
  },
  render(raw) {
    const today = todayUTC();
    const items = raw.map((it) => {
      const t = toDay(it.date);
      const diff = t === null ? null : Math.round((t - today) / DAY);
      // 撕历展示字段：年/月/日/星期（按 UTC 解析避免时区偏移）
      const d = t === null ? null : new Date(t);
      return {
        id: it.id, name: it.name, tag: it.tag, date: it.date, diff: diff,
        cyear: d ? d.getUTCFullYear() : '',
        cmon: d ? (d.getUTCMonth() + 1) + '月' : '--',
        cday: d ? String(d.getUTCDate()).padStart(2, '0') : '--',
        cweek: d ? '周' + '日一二三四五六'.charAt(d.getUTCDay()) : ''
      };
    }).sort((a, b) => {
      if (a.diff === null) return 1;
      if (b.diff === null) return -1;
      return a.diff - b.diff; // 最近的排前
    });
    this._raw = raw;
    this.setData({ items });
  },
  persist(raw) { storage.setToolCache(TOOL_ID, { items: raw }); this.render(raw); },

  onName(e) { this.setData({ name: e.detail.value }); },
  onTag(e) { this.setData({ tag: e.currentTarget.dataset.tag }); },
  onDate(e) { this.setData({ date: e.detail.value }); },

  // 新增 / 保存编辑
  save() {
    const name = (this.data.name || '').trim();
    const date = this.data.date;
    if (!name) { wx.showToast({ title: '请填写名称', icon: 'none' }); return; }
    if (toDay(date) === null) { wx.showToast({ title: '请选择到期日期', icon: 'none' }); return; }
    const raw = (this._raw || []).slice();
    if (this.data.editingId) {
      const idx = raw.findIndex((x) => x.id === this.data.editingId);
      if (idx >= 0) raw[idx] = { id: this.data.editingId, name, tag: this.data.tag, date };
    } else {
      raw.push({ id: 'r' + Date.now(), name, tag: this.data.tag, date });
    }
    this.persist(raw);
    this.setData({ name: '', date: '', tag: '证件', editingId: null });
    try { wx.vibrateShort({ type: 'light' }); } catch (e) { wx.vibrateShort(); } // 落钉成功的轻量确认
    wx.showToast({ title: '已保存', icon: 'success' });
  },

  edit(e) {
    const id = e.currentTarget.dataset.id;
    const it = (this._raw || []).find((x) => x.id === id);
    if (!it) return;
    this.setData({ name: it.name, tag: it.tag, date: it.date, editingId: id });
    wx.pageScrollTo({ scrollTop: 0, duration: 300 });
  },

  cancelEdit() { this.setData({ name: '', date: '', tag: '证件', editingId: null }); },

  remove(e) {
    const id = e.currentTarget.dataset.id;
    const raw = (this._raw || []).filter((x) => x.id !== id);
    this.persist(raw);
    if (this.data.editingId === id) this.cancelEdit();
  },

  /* ---------- 写入手机日历：落历后由系统日历自己提醒，关掉小程序也有效 ---------- */
  // 把一条提醒翻成日历事件：标题带用途，描述带分类与剩余天数；全天事件，默认提前一天提醒
  toEvent(it) {
    const t = toDay(it.date);
    const left = t === null ? '' : (t - todayUTC() >= 0 ? '还剩 ' + Math.round((t - todayUTC()) / DAY) + ' 天' : '已过期 ' + Math.round((todayUTC() - t) / DAY) + ' 天');
    return { title: it.name + ' 到期', start: it.date, desc: '藏宝侠到期提醒 · ' + (it.tag || '其他') + (left ? ' · ' + left : '') };
  },

  addToCalendar(e) {
    const id = e.currentTarget.dataset.id;
    const it = (this._raw || []).find((x) => x.id === id);
    if (!it) { wx.showToast({ title: '该提醒不存在', icon: 'none' }); return; }
    this.pushCalendar([this.toEvent(it)]);
  },

  addAllToCalendar() {
    const raw = this._raw || [];
    if (!raw.length) { wx.showToast({ title: '还没有可写入的提醒', icon: 'none' }); return; }
    this.pushCalendar(raw.map(this.toEvent));
  },

  // 单条直接写，多条走批量（串行，只可一个授权框）；全程 loading + 连点保护 + 失败带原因
  pushCalendar(events) {
    if (this.data.calBusy) return;
    const self = this;
    const list = events.slice(0, CAL_MAX);
    const cut = events.length - list.length;
    this.setData({ calBusy: true });
    if (list.length > 1) wx.showLoading({ title: '写入日历…', mask: true });
    if (list.length === 1) {
      calendar.add(list[0], function (err) { self.finishCalendar(err, 1, 0, err === 'nosupport' ? list : null, cut); });
      return;
    }
    calendar.addMany(list, function (err, r) {
      if (err === 'nosupport') { self.finishCalendar(err, list.length, 0, list, cut); return; }
      if (err) { self.finishCalendar(err, 0, 0, null, cut); return; }
      self.finishCalendar(null, r.ok, r.fail, null, cut, r.firstErr);
    });
  },

  finishCalendar(err, ok, fail, fallbackList, cut, firstErr) {
    wx.hideLoading();
    this.setData({ calBusy: false });
    if (err === 'nosupport') { this.copyCalendarText(fallbackList || []); return; }
    if (err) { wx.showToast({ title: err, icon: 'none' }); return; }
    const tail = fail ? ('，' + fail + ' 条失败' + (firstErr ? '（' + firstErr + '）' : '')) : '';
    const more = cut > 0 ? ('，另有 ' + cut + ' 条超出单次上限') : '';
    if (!ok) { wx.showToast({ title: '没有条目写入成功' + tail, icon: 'none' }); return; }
    try { wx.vibrateShort({ type: 'light' }); } catch (e) { wx.vibrateShort(); }
    wx.showToast({ title: '已写入 ' + ok + ' 条日历' + tail + more, icon: 'none', duration: 2200 });
  },

  // 旧基础库或平台不支持直写日历：把日程文本复制走，用户粘贴到日历里即可，不报错了事
  copyCalendarText(list) {
    const text = list.map((ev) => calendar.describe(ev)).join('\n');
    if (!text) { wx.showToast({ title: '当前微信不支持写入日历', icon: 'none' }); return; }
    wx.setClipboardData({
      data: text,
      success: () => wx.showModal({ title: '已复制日程文本', content: '当前微信版本不支持直接写入日历。日程内容已复制，可在系统日历里粘贴添加。', showCancel: false }),
      fail: () => wx.showToast({ title: '当前微信不支持写入日历', icon: 'none' })
    });
  }
});
