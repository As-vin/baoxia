// 日期测算台（原「商务日期助手」）：工期进度 / 账期到期 / 区间工作日 / 入离职补偿 / 考勤加班 五类常用测算。
// 设计取向：每项都要给出「今天离它还有多远」这种能直接决策的结论，而不是只回一个日期。
// 日期一律按 UTC 零点解析避免时区漂移；补偿、年假、加班费均为简化估算，仅供参考。
const storage = require('../../../utils/storage');
const calendar = require('../../../utils/phone-calendar');
const tools = require('../../../data/tools');

const TOOL_ID = 'date-plan';
const DAY = 86400000;
const NL = String.fromCharCode(10);
const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function pad(n) { return n < 10 ? '0' + n : '' + n; }
function toUTC(str) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec((str || '').trim());
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  const t = Date.UTC(y, mo - 1, d);
  const dt = new Date(t);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return t;
}
function toStr(t) { const d = new Date(t); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
function wd(t) { return WEEKDAYS[new Date(t).getUTCDay()]; }
function isWeekend(t) { const w = new Date(t).getUTCDay(); return w === 0 || w === 6; }
function num(v) { const s = String(v == null ? '' : v).trim(); if (!s) return null; const n = Number(s); return isFinite(n) ? n : null; }
function money(n) { return (Math.round(n * 100) / 100).toFixed(2); }
function dayDiff(a, b) { return Math.round((b - a) / DAY); }
// 'HH:MM' → 分钟；非法 null
function toMin(str) { const m = /^(\d{1,2}):(\d{2})$/.exec((str || '').trim()); if (!m) return null; const h = +m[1], mi = +m[2]; if (h > 23 || mi > 59) return null; return h * 60 + mi; }

// 从 from 起推进 n 天；skipWeekend 为真时只数工作日
function advance(from, n, skipWeekend) {
  if (!skipWeekend) return from + n * DAY;
  let cursor = from, counted = 0;
  while (counted < n) { cursor += DAY; if (!isWeekend(cursor)) counted++; }
  return cursor;
}
// 两个日期之间的工作日天数（含首不含尾由参数决定）
function workdayBetween(a, b, includeEnd) {
  let n = 0, cursor = a;
  const stop = includeEnd ? b : b - 1;
  while (cursor <= stop) { if (!isWeekend(cursor)) n++; cursor += DAY; }
  return n;
}
// 日期锚点：行政/商务填表最常落的几个点
function anchor(kind) {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
  if (kind === 'today') return toStr(Date.UTC(y, m, d));
  if (kind === 'monthStart') return toStr(Date.UTC(y, m, 1));
  if (kind === 'monthEnd') return toStr(Date.UTC(y, m + 1, 0));
  if (kind === 'nextMonthStart') return toStr(Date.UTC(y, m + 1, 1));
  if (kind === 'nextFriday') {
    const wdNow = now.getDay();
    const add = (5 - wdNow + 7) % 7 || 7;
    return toStr(Date.UTC(y, m, d + add));
  }
  return toStr(Date.UTC(y, m, d));
}

const OT_TYPES = [
  { name: '工作日 1.5 倍', mult: 1.5 },
  { name: '休息日 2 倍', mult: 2 },
  { name: '法定节假日 3 倍', mult: 3 }
];

Page({
  data: {
    isFavorite: false,
    tab: 'term',
    // 工期进度
    start: anchor('today'), days: '90', endInput: '', termMode: 'days', skipWeekend: false,
    // 账期到期
    invoice: anchor('today'), accDays: '60', avoidWeekend: true, amount: '50000', rate: '3.45',
    // 区间工作日
    from: anchor('monthStart'), to: anchor('monthEnd'), hoursPerDay: '8',
    // 入离职
    joinDate: '2021-03-01', leaveDate: anchor('today'), probation: '3', wage: '8000', cap: '0',
    // 考勤加班
    onTime: '09:00', offTime: '20:30', rest: '60', standard: '8',
    otType: 0, payMode: 'monthly', monthly: '12000', hourly: '60', otDays: '1',
    result: null, error: '',
    // calBusy：写入手机日历进行中（连点保护）
    calBusy: false,
    copied: false
  },

  onLoad() { this.refreshFavorite(); this.run(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this.setData({ result: null, error: '' }); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = tools.find((item) => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  setTab(e) { this.setData({ tab: e.currentTarget.dataset.tab }); this.run(); },
  setTermMode(e) { this.setData({ termMode: e.currentTarget.dataset.mode }); this.run(); },
  setPayMode(e) { this.setData({ payMode: e.currentTarget.dataset.mode }); this.run(); },
  setOtType(e) { this.setData({ otType: +e.currentTarget.dataset.index }); this.run(); },
  onField(e) { const key = e.currentTarget.dataset.key; const p = {}; p[key] = e.detail.value; this.setData(p); this.run(); },
  onDate(e) { const key = e.currentTarget.dataset.key; const p = {}; p[key] = e.detail.value; this.setData(p); this.run(); },
  onTimeChange(e) { const key = e.currentTarget.dataset.key; const p = {}; p[key] = e.detail.value; this.setData(p); this.run(); },
  toggleFlag(e) { const key = e.currentTarget.dataset.key; const p = {}; p[key] = !this.data[key]; this.setData(p); this.run(); },
  // 快捷锚点：填表时少翻日历
  setAnchor(e) {
    const target = e.currentTarget.dataset.target;
    const p = {}; p[target] = anchor(e.currentTarget.dataset.kind);
    this.setData(p); this.run();
  },
  // 账期快捷档：月结 30 / 60 / 90 / 120，点一下即可，不必再敲数字
  onQuickDays(e) {
    const ds = e.currentTarget.dataset;
    const p = {}; p[ds.target] = ds.val;
    this.setData(p); this.run();
  },

  out(title, lines, extra) {
    const copy = lines.map((l) => l.k + '：' + l.v).join(NL) + ((extra && extra.copyTail) ? NL + extra.copyTail : '');
    const patch = { error: '' };
    patch.result = {
      title: title, lines: lines, copy: copy,
      hero: (extra && extra.hero) || null,
      bar: (extra && extra.bar) || null,
      rows: (extra && extra.rows) || null,
      note: (extra && extra.note) || '',
      // cal：只有结果是「某个日子」的页签才给写入日历的入口（工期截止日 / 应收到期日 / 最晚通知日）
      cal: (extra && extra.cal) || null
    };
    this.setData(patch);
  },
  fail(msg) { this.setData({ result: null, error: msg }); },

  run() {
    const t = this.data.tab;
    if (t === 'account') return this.calcAccount();
    if (t === 'workday') return this.calcWorkday();
    if (t === 'employ') return this.calcEmploy();
    if (t === 'attendance') return this.calcAttendance();
    return this.calcTerm();
  },

  // ---------- 1. 工期进度：给截止日，也给「还剩几天、进度几成」 ----------
  calcTerm() {
    const s = toUTC(this.data.start);
    if (s === null) return this.fail('起始日期不正确');
    const today = toUTC(anchor('today'));
    let end, n;
    if (this.data.termMode === 'end') {
      end = toUTC(this.data.endInput);
      if (end === null) return this.fail('请输入正确的计划完成日期');
      if (end < s) return this.fail('完成日期不能早于起始日期');
      n = this.data.skipWeekend ? workdayBetween(s, end, true) : dayDiff(s, end);
    } else {
      n = num(this.data.days);
      if (n === null || n <= 0) return this.fail('工期天数需为正整数');
      end = advance(s, n, this.data.skipWeekend);
    }
    const unit = this.data.skipWeekend ? '个工作日' : '个日历日';
    const span = dayDiff(s, end);
    const elapsed = Math.max(0, Math.min(dayDiff(s, today), span));
    const remain = Math.max(0, span - elapsed);
    const pct = span > 0 ? Math.min(100, Math.round(elapsed / span * 100)) : 0;
    const lines = [
      { k: '起始日', v: this.data.start + '（' + wd(s) + '）' },
      { k: '工期', v: n + ' ' + unit },
      { k: '截止日', v: toStr(end) + '（' + wd(end) + '）' },
      { k: '自然日跨度', v: span + ' 天' }
    ];
    let status, stateClass;
    if (today < s) { status = '尚未开始'; stateClass = 'idle'; }
    else if (today > end) { status = '已到期 ' + dayDiff(end, today) + ' 天'; stateClass = 'late'; }
    else { status = '还剩 ' + remain + ' 天'; stateClass = 'run'; }
    lines.push({ k: '今天位置', v: status });
    if (today >= s && today <= end) lines.push({ k: '剩余工作日', v: workdayBetween(today, end, true) + ' 天' });
    this.out('工期进度', lines, {
      hero: { big: pct + '%', label: today < s ? '未开始' : (today > end ? '已超期' : '已走完'), state: stateClass },
      bar: { pct: pct, from: this.data.start, to: toStr(end), today: status },
      copyTail: '截止 ' + toStr(end),
      cal: { title: '工期截止：' + toStr(end), start: toStr(end), desc: '起始 ' + this.data.start + ' · 工期 ' + n + ' ' + unit }
    });
  },

  // ---------- 2. 账期到期：给到期日，也给「还剩几天 / 逾期几天 + 利息」 ----------
  calcAccount() {
    const s = toUTC(this.data.invoice);
    const n = num(this.data.accDays);
    if (s === null) return this.fail('开票日期不正确');
    if (n === null || n < 0) return this.fail('账期天数需为非负整数');
    let due = s + n * DAY;
    let shifted = 0;
    if (this.data.avoidWeekend) { while (isWeekend(due)) { due += DAY; shifted++; } }
    const today = toUTC(anchor('today'));
    const delta = dayDiff(due, today);
    const amount = num(this.data.amount) || 0;
    const rate = num(this.data.rate) || 0;
    const lines = [
      { k: '开票日', v: this.data.invoice + '（' + wd(s) + '）' },
      { k: '账期', v: n + ' 天' + (shifted ? '（顺延 ' + shifted + ' 天）' : '') },
      { k: '应收到期日', v: toStr(due) + '（' + wd(due) + '）' }
    ];
    let hero, note = '';
    if (delta > 0) {
      const interest = amount * rate / 100 / 365 * delta;
      lines.push({ k: '已逾期', v: delta + ' 天' });
      if (amount > 0) lines.push({ k: '按 ' + rate + '% 年息估算', v: money(interest) + ' 元' });
      hero = { big: delta, label: '天已逾期', state: 'late' };
      note = '逾期利息按单利日息折算，实际以合同约定的违约金口径（常见日万分之三～万分之五）为准。';
    } else if (delta === 0) {
      lines.push({ k: '状态', v: '今天到期' });
      hero = { big: '今天', label: '就是到期日', state: 'run' };
    } else {
      const left = -delta;
      lines.push({ k: '还剩', v: left + ' 天' });
      lines.push({ k: '剩余工作日', v: workdayBetween(today, due, true) + ' 天' });
      hero = { big: left, label: '天后到期', state: 'run' };
    }
    if (amount > 0) lines.push({ k: '票面金额', v: money(amount) + ' 元' });
    this.out('账期到期', lines, {
      hero: hero,
      bar: { pct: Math.min(100, Math.round(dayDiff(s, Math.min(today, due)) / Math.max(1, dayDiff(s, due)) * 100)), from: this.data.invoice, to: toStr(due), today: toStr(today) },
      note: note, copyTail: '到期 ' + toStr(due),
      cal: { title: '账款到期：' + toStr(due), start: toStr(due), desc: '开票 ' + this.data.invoice + ' · 账期 ' + n + ' 天' + (amount > 0 ? ' · 票面 ' + money(amount) + ' 元' : '') }
    });
  },

  // ---------- 3. 区间工作日：排期、租赁计费、考勤核对都要用的天数底稿 ----------
  calcWorkday() {
    const a = toUTC(this.data.from), b = toUTC(this.data.to);
    if (a === null || b === null) return this.fail('起止日期不正确');
    if (b < a) return this.fail('结束日期不能早于开始日期');
    if (dayDiff(a, b) > 3660) return this.fail('区间过长，请缩短到十年以内');
    const perDay = num(this.data.hoursPerDay);
    const total = dayDiff(a, b) + 1;
    let work = 0, rest = 0, cursor = a;
    const months = [];
    let cur = null;
    while (cursor <= b) {
      const d = new Date(cursor);
      const key = d.getUTCFullYear() + ' 年 ' + (d.getUTCMonth() + 1) + ' 月';
      if (!cur || cur.name !== key) { cur = { name: key, work: 0, rest: 0 }; months.push(cur); }
      if (isWeekend(cursor)) { rest++; cur.rest++; } else { work++; cur.work++; }
      cursor += DAY;
    }
    const maxMonth = months.reduce((mx, m) => Math.max(mx, m.work), 1);
    const lines = [
      { k: '区间', v: this.data.from + ' → ' + this.data.to },
      { k: '日历天', v: total + ' 天' },
      { k: '工作日', v: work + ' 天' },
      { k: '周末', v: rest + ' 天' }
    ];
    if (perDay !== null && perDay > 0) lines.push({ k: '折合工时', v: money(work * perDay) + ' 小时（按 ' + perDay + ' 小时/天）' });
    lines.push({ k: '口径提醒', v: '未扣除法定节假日，全年约 11 天，本段建议再减 ' + Math.round(total / 365 * 11) + ' 天左右' });
    this.out('区间工作日', lines, {
      hero: { big: work, label: '个工作日', state: 'run' },
      rows: months.map((m) => ({ name: m.name, val: m.work, sub: '周末 ' + m.rest + ' 天', pct: Math.round(m.work / maxMonth * 100) })),
      copyTail: '工作日 ' + work + ' 天'
    });
  },

  // ---------- 4. 入离职：工龄、年假、经济补偿一次算完 ----------
  calcEmploy() {
    const j = toUTC(this.data.joinDate), l = toUTC(this.data.leaveDate);
    const wage = num(this.data.wage);
    if (j === null || l === null) return this.fail('入职/离职日期不正确');
    if (l < j) return this.fail('离职日期不能早于入职日期');
    const prob = num(this.data.probation) || 0;
    const jd = new Date(j);
    const confirm = Date.UTC(jd.getUTCFullYear(), jd.getUTCMonth() + prob, jd.getUTCDate());
    const totalMonths = this.monthSpan(j, l);
    // 补偿月数：每满 1 年 1 个月；满 6 月不满 1 年按 1 个月；不满 6 月按半个月
    const full = Math.floor(totalMonths / 12);
    const rem = totalMonths % 12;
    let comp = full + (rem >= 6 ? 1 : (rem > 0 ? 0.5 : 0));
    // 年假：累计工龄 1–10 年 5 天，10–20 年 10 天，20 年以上 15 天
    const years = totalMonths / 12;
    const annual = totalMonths < 12 ? 0 : (years < 10 ? 5 : (years < 20 ? 10 : 15));
    const cap = num(this.data.cap) || 0;
    let base = wage || 0, capped = false, limitYears = false;
    if (cap > 0 && wage > cap) { base = cap; capped = true; if (comp > 12) { comp = 12; limitYears = true; } }
    const lines = [
      { k: '转正日期', v: prob > 0 ? toStr(confirm) + '（试用 ' + prob + ' 个月）' : '未填试用期' },
      { k: '在职工龄', v: this.ymd(j, l) },
      { k: '折合月数', v: totalMonths + ' 个月' },
      { k: '年假天数', v: annual > 0 ? annual + ' 天/年（按累计工龄档）' : '不满 1 年，暂无带薪年假' },
      { k: '补偿月数 N', v: comp + ' 个月工资' }
    ];
    if (wage) {
      lines.push({ k: '经济补偿 N', v: money(base * comp) + ' 元' + (capped ? '（按封顶基数）' : '') });
      lines.push({ k: 'N+1 含代通知金', v: money(base * comp + (wage || 0)) + ' 元' });
    }
    lines.push({ k: '最晚通知日', v: toStr(l - 30 * DAY) + '（提前 30 天书面通知）' });
    const notes = [];
    if (capped) notes.push('月工资超过当地社平三倍时，补偿基数按三倍封顶、年限最长 12 年（已在结果中体现）。');
    if (prob > 0) notes.push('试用期工资不得低于转正工资的 80%，且不低于当地最低工资。');
    notes.push('代通知金按离职前一个月工资标准，不受社平三倍封顶限制。');
    this.out('入离职核算', lines, {
      hero: wage ? { big: money(base * comp), label: '元 · 经济补偿 N', state: 'run' } : null,
      note: notes.join(NL), copyTail: wage ? ('经济补偿约 ' + money(base * comp) + ' 元') : '',
      cal: { title: '离职通知截止：' + toStr(l - 30 * DAY), start: toStr(l - 30 * DAY), desc: '离职日 ' + this.data.leaveDate + ' · 需提前 30 天书面通知' }
    });
  },
  ymd(a, b) {
    const s = new Date(a), e = new Date(b);
    let y = e.getUTCFullYear() - s.getUTCFullYear();
    let m = e.getUTCMonth() - s.getUTCMonth();
    let d = e.getUTCDate() - s.getUTCDate();
    if (d < 0) { m -= 1; d += new Date(Date.UTC(e.getUTCFullYear(), e.getUTCMonth(), 0)).getUTCDate(); }
    if (m < 0) { m += 12; y -= 1; }
    return y + ' 年 ' + m + ' 个月 ' + d + ' 天';
  },
  monthSpan(a, b) {
    const s = new Date(a), e = new Date(b);
    let m = (e.getUTCFullYear() - s.getUTCFullYear()) * 12 + (e.getUTCMonth() - s.getUTCMonth());
    if (e.getUTCDate() < s.getUTCDate()) m -= 1; // 未满整月不计
    return Math.max(0, m);
  },

  // ---------- 5. 考勤加班：不止当天时长，直接给出加班费 ----------
  calcAttendance() {
    const on = toMin(this.data.onTime), off = toMin(this.data.offTime);
    if (on === null || off === null) return this.fail('打卡时间格式应为 HH:MM');
    let span = off - on;
    if (span < 0) span += 24 * 60; // 夜班跨天
    const rest = num(this.data.rest) || 0;
    const std = num(this.data.standard) || 8;
    const days = num(this.data.otDays);
    const work = Math.max(0, (span - rest) / 60);
    const ot = Math.max(0, work - std);
    const mult = OT_TYPES[this.data.otType].mult;
    const monthly = num(this.data.monthly);
    const hourly = num(this.data.hourly);
    const pay = this.data.payMode === 'monthly'
      ? (monthly && monthly > 0 ? monthly / (21.75 * std) : null)
      : (hourly && hourly > 0 ? hourly : null);
    const lines = [
      { k: '在岗时长', v: (span / 60).toFixed(2) + ' 小时' + (off - on < 0 ? '（夜班跨天）' : '') },
      { k: '休息扣减', v: (rest / 60).toFixed(2) + ' 小时' },
      { k: '实际工时', v: work.toFixed(2) + ' 小时（标准 ' + std + ' 小时）' },
      { k: '加班时长', v: ot.toFixed(2) + ' 小时 × ' + mult + ' 倍' }
    ];
    if (pay !== null && ot > 0) {
      const one = ot * pay * mult;
      lines.push({ k: '单日加班费', v: money(one) + ' 元（时薪 ' + money(pay) + '）' });
      if (days && days > 1) lines.push({ k: days + ' 天合计', v: money(one * days) + ' 元' });
    } else if (pay === null) {
      lines.push({ k: '加班费', v: '填入月薪或时薪后自动计算' });
    }
    const total = Math.max(work, std);
    this.out('当日工时与加班', lines, {
      hero: (pay !== null && ot > 0)
        ? { big: money(ot * pay * mult * (days && days > 1 ? days : 1)), label: '元 · ' + (days && days > 1 ? days + ' 天合计' : '单日加班费'), state: 'run' }
        : null,
      bar: { pct: Math.round(std / total * 100), from: '标准 ' + std + 'h', to: '在岗 ' + total.toFixed(2) + 'h', today: '加班 ' + ot.toFixed(2) + 'h' },
      note: '休息日加班可优先安排补休，只有不安排补休时才按 2 倍支付；法定节假日加班必须按 3 倍支付且不能以补休替代。',
      copyTail: OT_TYPES[this.data.otType].name
    });
  },

  copyResult() {
    const text = this.data.result && this.data.result.copy;
    if (!text) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copied');
  },

  // 把算出来的截止/到期日直接写成全天日历事件（系统日历提前一天提醒），不必手抄
  addCalendar() {
    const cal = this.data.result && this.data.result.cal;
    if (!cal) { wx.showToast({ title: '这个页签没有可写入的日期', icon: 'none' }); return; }
    if (this.data.calBusy) return;
    const self = this;
    this.setData({ calBusy: true });
    wx.showLoading({ title: '写入日历…', mask: true });
    calendar.add(cal, function (err) {
      wx.hideLoading();
      self.setData({ calBusy: false });
      if (err === 'nosupport') {
        // 不支持直写日历：把日程文本复制走，用户粘贴进系统日历即可
        const text = calendar.describe(cal);
        wx.setClipboardData({
          data: text,
          success: () => wx.showModal({ title: '已复制日程文本', content: '当前微信版本不支持直接写入日历，日程内容已复制，可在系统日历里粘贴添加。', showCancel: false }),
          fail: () => wx.showToast({ title: '当前微信不支持写入日历', icon: 'none' })
        });
        return;
      }
      if (err) { wx.showToast({ title: err, icon: 'none' }); return; }
      try { wx.vibrateShort({ type: 'light' }); } catch (e) { wx.vibrateShort(); }
      wx.showToast({ title: '已写入手机日历', icon: 'success' });
    });
  }
});
