// 分组排班助手：名单分组（按上限/按组数/随机打乱）与轮值排班（顺序轮转/随机抽班/均衡少值优先）。
// 排班可给起始日期并跳过周末，结果附每人值班次数分布与「最大差距」结论；可存为图片（图上带规则、全部名单与明细）；纯本地生成，无后端。
const storage = require('../../../utils/storage');
const calendar = require('../../../utils/phone-calendar');
const tools = require('../../../data/tools');

const TOOL_ID = 'group-tool';
const NL = String.fromCharCode(10);
const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
// 导出图片画布：宽固定 690，高按内容实测累加；超出上限只截断并提示用复制
const CW = 690, CPAD = 40, CMAX_H = 3200;
const CSTYLE = {
  title: { size: 32, weight: 'bold', color: '#242A3C', lh: 1.3, mt: 0 },
  meta: { size: 20, weight: '', color: '#57606F', lh: 1.5, mt: 6 },
  sec: { size: 22, weight: 'bold', color: '#2E5478', lh: 1.4, mt: 22 },
  item: { size: 20, weight: '', color: '#1C2130', lh: 1.5, mt: 4 },
  note: { size: 18, weight: '', color: '#98A0AE', lh: 1.5, mt: 16 }
};
// 图片底部水印（导出图会被转发，留个来源标识）
const BRAND_LINE = '藏宝侠 · 分组排班助手';
// 排班规则：seq 按名单顺序循环 | random 洗牌后循环（一轮内不重复）| balance 谁值班少就排谁，且不连值
const RULES = [
  { id: 'seq', name: '顺序轮转' },
  { id: 'random', name: '随机抽班' },
  { id: 'balance', name: '均衡补差' }
];

function join(arr) { return arr.join('、'); }
// 把各种异常 / fail 包成一句能看的失败原因（导出链路每一步都要能把原因说出来）
function why(e) { return (e && (e.errMsg || e.message)) || (typeof e === 'string' ? e : '未知原因'); }
function pad(n) { return n < 10 ? '0' + n : '' + n; }
function stampNow() { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
// 按可用宽度逐字折行（名单与明细都是长串顿号文本，不折行就会画出画布）
// api 为下面 twoDApi / legacyApi 统包装出来的绘制句柄，两条链路都提供 measure(text)
function wrapText(api, text, maxW) {
  const chars = String(text || '').split('');
  const lines = [];
  let cur = '';
  for (let i = 0; i < chars.length; i++) {
    const next = cur + chars[i];
    if (cur && api.measure(next) > maxW) { lines.push(cur); cur = chars[i]; }
    else { cur = next; }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}
// 解析名单：换行、逗号、顿号、分号皆可分隔
function parseNames(text) {
  return String(text || '').split(/[\n,，、;；]+/).map((s) => s.trim()).filter(Boolean);
}
// 种子随机（默认 1 表示不随机）：同样子必得同样结果，改名字不会把已排的班整体打乱
function rng(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
function shuffle(arr, seed) {
  const list = arr.slice();
  const r = rng(seed);
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = list[i]; list[i] = list[j]; list[j] = t; }
  return list;
}
function ymd(t) { const d = new Date(t); const week = WEEKDAYS[d.getDay()]; return { date: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()), week: week, label: (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 ' + week, weekend: d.getDay() === 0 || d.getDay() === 6 }; }

// 导出句柄：canvas 2d 用属性赋值，canvas-id 旧接口用 setFillStyle/setFontSize，名字完全不同；
// 统一包成同一组方法，同一份绘制计划（plan）就能在两条链路上画出同样的图。
function twoDApi(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    kind: '2d',
    size(w, h, dpr) { canvas.width = w * dpr; canvas.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); },
    font(st) { ctx.font = (st.weight ? st.weight + ' ' : '') + st.size + 'px sans-serif'; },
    color(c) { ctx.fillStyle = c; },
    strokeColor(c) { ctx.strokeStyle = c; ctx.lineWidth = 1; },
    align(a) { ctx.textAlign = a; },
    baseline(b) { ctx.textBaseline = b; },
    text(t, x, y) { ctx.fillText(t, x, y); },
    box(x, y, w, h) { ctx.fillRect(x, y, w, h); },
    line(x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); },
    measure(t) { return ctx.measureText(t).width; },
    flush(cb) { cb(); },
    temp(H, dpr, o) { wx.canvasToTempFilePath({ canvas, success: o.success, fail: o.fail }); }
  };
}
// 旧接口不依赖原生渲染层（真机上「2d 节点查不到」的机型普遍能走通这一条），
// 代价：不认 bold、按 CSS 尺寸绘制，清晰度靠 destWidth/destHeight 按 dpr 放大回来
function legacyApi(ctx) {
  return {
    kind: 'legacy',
    size() {},
    font(st) { if (ctx.setFontSize) ctx.setFontSize(st.size); },
    color(c) { if (ctx.setFillStyle) ctx.setFillStyle(c); else ctx.fillStyle = c; },
    strokeColor(c) { if (ctx.setStrokeStyle) ctx.setStrokeStyle(c); if (ctx.setLineWidth) ctx.setLineWidth(1); },
    align(a) { if (ctx.setTextAlign) ctx.setTextAlign(a); },
    baseline(b) { if (ctx.setTextBaseline) ctx.setTextBaseline(b); },
    text(t, x, y) { ctx.fillText(t, x, y); },
    box(x, y, w, h) { ctx.fillRect(x, y, w, h); },
    line(x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); },
    measure(t) {
      try { const m = ctx.measureText(t); if (m && m.width) return m.width; } catch (e) {}
      return String(t).length * 10;              // 鼓包时按经验字宽回退，保证能折行
    },
    flush(cb) { if (ctx.draw) ctx.draw(false, cb); else cb(); },
    temp(H, dpr, o) {
      wx.canvasToTempFilePath({ canvasId: 'exportLegacy', x: 0, y: 0, width: CW, height: H,
        destWidth: CW * dpr, destHeight: H * dpr, success: o.success, fail: o.fail });
    }
  };
}

Page({
  data: {
    isFavorite: false,
    tab: 'group',                       // group 名单分组 | shift 轮值排班
    names: '张三\n李四\n王五\n赵六\n孙七\n周八',
    // 分组
    groupMode: 'size',                  // size 给定每组上限 | count 给定组数
    limit: '3',
    groupCount: '4',
    groupShuffle: false,
    groups: [],
    groupNote: '',
    // 排班
    rule: 'seq',
    rules: RULES,
    perDay: '1',
    days: '7',
    startDate: '',
    skipWeekend: false,
    seed: 1,
    shift: [],
    duty: [],                            // 值班次数分布 [{name, n, pct}]
    hero: null,
    cvH: 700,                            // 离屏画布高（按导出内容实测后写入，与 buffer 保持一致）
    calBusy: false,                      // 写入手机日历进行中（连点保护）
    error: '',
    copied: false
  },

  onLoad() { this.refreshFavorite(); this.run(); },
  onShow() { this.refreshFavorite(); },
  onUnload() {
    // 导出未完就离开页面：清掉兜底计时，避免回来后弹一句不相干的 toast
    if (this._exportTimer) { clearTimeout(this._exportTimer); this._exportTimer = 0; }
    this._exporting = false;
  },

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
  setGroupMode(e) { this.setData({ groupMode: e.currentTarget.dataset.mode }); this.run(); },
  setRule(e) { this.setData({ rule: e.currentTarget.dataset.rule }); this.run(); },
  toggleShuffle() { this.setData({ groupShuffle: !this.data.groupShuffle }); this.run(); },
  toggleSkip() { this.setData({ skipWeekend: !this.data.skipWeekend }); this.run(); },
  onField(e) { const key = e.currentTarget.dataset.key; const p = {}; p[key] = e.detail.value; this.setData(p); this.run(); },
  onDate(e) { this.setData({ startDate: e.detail.value }); this.run(); },
  clearDate() { this.setData({ startDate: '' }); this.run(); },
  // 换一批：只换随机种子，名单与规则不动
  reshuffle() { this.setData({ seed: Date.now() % 2147483647 }); this.run(); wx.showToast({ title: '已换一批', icon: 'none' }); },

  run() { if (this.data.tab === 'shift') return this.calcShift(); return this.calcGroup(); },
  fail(msg) { this.setData({ error: msg, groups: [], groupNote: '', shift: [], duty: [], hero: null }); },
  listOf() {
    const list = parseNames(this.data.names);
    if (!list.length) { this.fail('请填写名单，每行一个名字'); return null; }
    return list;
  },

  /* ---------- 名单分组 ---------- */
  calcGroup() {
    const list = this.listOf();
    if (!list) return;
    const pool = this.data.groupShuffle ? shuffle(list, this.data.seed === 1 ? 20261101 : this.data.seed) : list;
    let groupCount;
    if (this.data.groupMode === 'count') {
      groupCount = parseInt(this.data.groupCount, 10);
      if (!groupCount || groupCount <= 0) return this.fail('组数需为正整数');
      if (groupCount > pool.length) return this.fail('组数不能大于人数（' + pool.length + ' 人）');
    } else {
      const limit = parseInt(this.data.limit, 10);
      if (!limit || limit <= 0) return this.fail('每组上限需为正整数');
      groupCount = Math.ceil(pool.length / limit);
    }
    // 组数定下后均分人数，避免出现「多数组满、最后一组只剩几人」
    const base = Math.floor(pool.length / groupCount);
    const extra = pool.length % groupCount;
    const groups = [];
    let cursor = 0;
    for (let g = 0; g < groupCount; g++) {
      const size = base + (g < extra ? 1 : 0);
      const members = pool.slice(cursor, cursor + size);
      cursor += size;
      groups.push({ title: '第 ' + (g + 1) + ' 组（' + members.length + ' 人）', text: join(members), members: members });
    }
    this.setData({
      error: '', groups: groups, shift: [], duty: [], hero: null,
      groupNote: (this.data.groupShuffle ? '已随机打乱后再均分，点「换一批」重新洗牌。' : '按名单顺序均分。')
        + '共 ' + pool.length + ' 人分 ' + groupCount + ' 组，每组 ' + base + (extra ? '~' + (base + 1) : '') + ' 人。'
    });
  },

  /* ---------- 轮值排班 ---------- */
  calcShift() {
    const list = this.listOf();
    if (!list) return;
    const perDay = parseInt(this.data.perDay, 10);
    const days = parseInt(this.data.days, 10);
    if (!perDay || perDay <= 0) return this.fail('每天值班人数需为正整数');
    if (!days || days <= 0) return this.fail('排班天数需为正整数');
    if (perDay > list.length) return this.fail('每天值班人数不能大于总人数');
    if (days > 366) return this.fail('排班天数请控制在 366 天以内');
    const rule = this.data.rule;
    // 起始日期决定每行的标题；跳过周末时自然日一直往后推，只在工作日落班
    const start = this.data.startDate ? new Date(this.data.startDate.replace(/-/g, '/')) : null;
    const rows = [];
    const count = {};
    list.forEach((n) => { count[n] = 0; });
    let order = rule === 'random' ? shuffle(list, this.data.seed === 1 ? 20261101 : this.data.seed) : list.slice();
    let cursor = 0;
    let yesterday = [];
    let dayNo = 0;
    let walked = 0;
    while (rows.length < days && walked < days * 8) {
      walked++;
      let stamp = null;
      if (start) {
        const t = ymd(new Date(start.getTime() + walked * 86400000 - 86400000).getTime());
        if (this.data.skipWeekend && t.weekend) continue;
        stamp = t;
      }
      const duty = [];
      if (rule === 'balance') {
        // 均衡补差：先按已值次数升序，再排除昨天刚值过的人（除非没人可换）
        for (let k = 0; k < perDay; k++) {
          const cand = list.slice().sort((a, b) => {
            if (count[a] !== count[b]) return count[a] - count[b];
            return list.indexOf(a) - list.indexOf(b);
          });
          let pick = null;
          for (let i = 0; i < cand.length; i++) { if (duty.indexOf(cand[i]) < 0 && yesterday.indexOf(cand[i]) < 0) { pick = cand[i]; break; } }
          if (!pick) for (let i = 0; i < cand.length; i++) { if (duty.indexOf(cand[i]) < 0) { pick = cand[i]; break; } }
          if (!pick) break;
          duty.push(pick); count[pick]++;
        }
      } else {
        // 本轮剩余不够排一天时先换轮，保证同一天内不撞名、一轮之内不重复
        if (order.length - cursor < perDay) {
          cursor = 0;
          if (rule === 'random') order = shuffle(list, (this.data.seed * 31 + dayNo * 7 + 11) % 2147483647);
        }
        for (let k = 0; k < perDay; k++) {
          const n = order[cursor++];
          if (duty.indexOf(n) < 0) { duty.push(n); count[n]++; }
        }
      }
      dayNo++;
      yesterday = duty;
      rows.push({
        title: (stamp ? stamp.date + ' ' + stamp.week : '第 ' + dayNo + ' 天'),
        no: 'D' + dayNo,
        text: join(duty)
      });
    }
    const vals = list.map((n) => count[n]);
    const max = Math.max.apply(null, vals);
    const min = Math.min.apply(null, vals);
    const hero = max - min <= 1
      ? { big: '均匀', label: '每人 ' + min + (max > min ? '~' + max : '') + ' 班，共 ' + rows.length * perDay + ' 人次', state: 'run' }
      : { big: '差 ' + (max - min) + ' 班', label: '最多 ' + max + ' 班 / 最少 ' + min + ' 班，可换均衡补差', state: 'warn' };
    this.setData({
      error: '', shift: rows, groups: [], groupNote: '', hero: hero,
      duty: list.map((n) => ({ name: n, n: count[n], pct: max ? Math.round(count[n] / max * 100) : 0 })).sort((a, b) => b.n - a.n)
    });
  },

  copyAll() {
    const isGroup = this.data.tab === 'group';
    const rows = isGroup ? this.data.groups : this.data.shift;
    if (!rows.length) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    let text = rows.map((r) => r.title + '：' + r.text).join(NL);
    if (!isGroup) {
      text += NL + '———值班次数———' + NL + this.data.duty.map((d) => d.name + ' ' + d.n + ' 班').join(NL);
    }
    storage.copyAndFlash(text, this, 'copied');
  },

  /* ---------- 把轮值表写进手机日历：每个值班日一条全天事件，值的人写进标题 ---------- */
  addShiftToCalendar() {
    if (this.data.tab !== 'shift') { wx.showToast({ title: '分组没有日期，切到轮值排班再写入', icon: 'none' }); return; }
    const rows = this.data.shift || [];
    if (!rows.length) { wx.showToast({ title: '先排好班再写入日历', icon: 'none' }); return; }
    // 行标题形如「2026-11-05 周四」；没给起始日期时排的是「第 N 天」，那种结果写日历没有意义
    const events = [];
    const miss = [];
    rows.forEach((r) => {
      const m = /(\d{4}-\d{2}-\d{2})/.exec(r.title);
      if (!m) { miss.push(r.title); return; }
      events.push({ title: '值班：' + r.text, start: m[1], desc: this.ruleText() + ' · ' + r.no });
    });
    if (!events.length) { wx.showToast({ title: '排班结果没有日期，请先选起始日期', icon: 'none' }); return; }
    if (this.data.calBusy) return;
    const self = this;
    this.setData({ calBusy: true });
    wx.showLoading({ title: '写入日历…', mask: true });
    calendar.addMany(events, function (err, r) {
      wx.hideLoading();
      self.setData({ calBusy: false });
      if (err === 'nosupport') {
        const text = events.map((ev) => calendar.describe(ev)).join(NL);
        wx.setClipboardData({
          data: text,
          success: () => wx.showModal({ title: '已复制排班文本', content: '当前微信版本不支持直接写入日历，排班内容已复制，可在系统日历里粘贴添加。', showCancel: false }),
          fail: () => wx.showToast({ title: '当前微信不支持写入日历', icon: 'none' })
        });
        return;
      }
      if (err) { wx.showToast({ title: err, icon: 'none' }); return; }
      const tail = (r.fail ? '，' + r.fail + ' 条失败' : '') + (miss.length ? '（' + miss.length + ' 行无日期已跳过）' : '');
      if (!r.ok) { wx.showToast({ title: '没有班次写入成功' + tail, icon: 'none' }); return; }
      try { wx.vibrateShort({ type: 'light' }); } catch (e) { wx.vibrateShort(); }
      wx.showToast({ title: '已写入 ' + r.ok + ' 个值班日' + tail, icon: 'none', duration: 2200 });
    });
  },

  /* ---------- 结果存为图片 ---------- */
  // 规则一行的文案：把当前 Tab 的全部规则参数写出来，看到图就知道班是怎么排的
  ruleText() {
    if (this.data.tab === 'group') {
      return '分组规则：' + (this.data.groupMode === 'count' ? '按组数 ' + this.data.groupCount + ' 组均分' : '每组上限 ' + this.data.limit + ' 人')
        + ' · ' + (this.data.groupShuffle ? '随机打乱后均分' : '按名单顺序均分');
    }
    const hit = RULES.filter((r) => r.id === this.data.rule)[0];
    return '排班规则：' + (hit ? hit.name : this.data.rule) + ' · 每天 ' + this.data.perDay + ' 人 · 排 ' + this.data.days + ' 天'
      + (this.data.startDate ? ' · 自 ' + this.data.startDate + ' 起' : '') + (this.data.skipWeekend ? ' · 跳过周末' : '');
  },

  // 拼装图片内容块：标题 / 规则 / 全部名单 / 明细 / 值班统计 / 口径注
  buildBlocks() {
    const isGroup = this.data.tab === 'group';
    const roster = parseNames(this.data.names);
    const b = [
      { t: 'title', s: isGroup ? '分组结果' : '轮值排班表' },
      { t: 'meta', s: this.ruleText() },
      { t: 'meta', s: '生成时间：' + stampNow() }
    ];
    if (roster.length) {
      b.push({ t: 'sec', s: '全部名单（' + roster.length + ' 人）' });
      b.push({ t: 'item', s: join(roster) });
    }
    if (isGroup) {
      b.push({ t: 'sec', s: '分组明细' });
      this.data.groups.forEach((g) => b.push({ t: 'item', s: g.title + '：' + g.text }));
      if (this.data.groupNote) b.push({ t: 'note', s: this.data.groupNote });
    } else {
      if (this.data.hero) b.push({ t: 'meta', s: '结论：' + this.data.hero.big + '，' + this.data.hero.label });
      b.push({ t: 'sec', s: '排班明细' });
      this.data.shift.forEach((r) => b.push({ t: 'item', s: r.title + '：' + r.text }));
      if (this.data.duty.length) {
        b.push({ t: 'sec', s: '每人值班次数' });
        b.push({ t: 'item', s: this.data.duty.map((d) => d.name + ' ' + d.n + ' 班').join('、') });
      }
      if (this.data.skipWeekend && this.data.startDate) b.push({ t: 'note', s: '已跳过周六周日，天数按自然日往后数，最后一行可能晚于直觉值。' });
    }
    return b;
  },

  saveImage() {
    // 每个入口都要有反馈：这里从点下去到写相册全程挂 loading，任一步失败都给一句带原因的 toast，
    // 不再出现“点了存为图片什么也没发生”。
    if (!(this.data.groups.length || this.data.shift.length)) { wx.showToast({ title: '先生成结果再保存', icon: 'none' }); return; }
    if (this._exporting) return;                       // 连点保护：上一张还没画完不再重起
    this._exporting = true;
    this.showBusy();
    const blocks = this.buildBlocks();
    // 兜底计时：两条链路都没回来时不能无限静默等待
    this._exportTimer = setTimeout(() => this.failExport('生成图片超时，请退出本页重进再试'), 12000);
    this.pickCanvas((err, api) => {
      if (err) { this.failExport(err); return; }
      let plan;
      try { plan = this.measure(api, blocks); }
      catch (e) { this.failExport('量尺寸失败：' + why(e)); return; }
      // 先把 CSS 尺子改对再画：画布高度是量完内容才知道的，
      // 不等布局刷新就导出，真机上轻易拿到一张只有一截的空白图
      this.setData({ cvH: plan.H }, () => {
        setTimeout(() => {
          try { this.paint(api, plan); } catch (e) { this.failExport('绘制失败：' + why(e)); }
        }, 30);
      });
    });
  },

  // 拿一个「能画」的句柄：先要 canvas 2d（可按 dpr 放大、带粗体，最清晰）；
  // 节点为空 / 查询回调不回来 / 取不到 2d 上下文时，退到 canvas-id 旧接口——
  // 上一版只在 2d 一条路上“查到就用、查不到就报错”，真机上那层原生渲染层根本没创建，于是永远报「画布未就绪」。
  pickCanvas(done) {
    const self = this;
    let tries = 0, answered = false, settled = false;
    function toLegacy() {
      if (settled) return;
      settled = true;
      try {
        const ctx = wx.createCanvasContext && wx.createCanvasContext('exportLegacy', self);
        if (ctx) { done(null, legacyApi(ctx)); return; }
      } catch (e) { /* 旧接口也不给，只能报错 */ }
      done('画布不可用，请升级微信后重试');
    }
    (function attempt() {
      if (settled) return;
      answered = false;
      // 部分机型 exec 回调根本不回来：给每次尝试挂个看门狗，超时直接走旧接口（而不是报错退出）
      const dog = setTimeout(() => { if (!answered) toLegacy(); }, 1300);
      let q = null;
      try { q = wx.createSelectorQuery().in(self).select('#exportCanvas').fields({ node: true, size: true }); }
      catch (e) { clearTimeout(dog); return toLegacy(); }
      if (!q) { clearTimeout(dog); return toLegacy(); }
      q.exec((res) => {
        clearTimeout(dog);
        if (settled) return;                           // 看门狗已经改走旧接口，回迟到就丢弃
        answered = true;
        const node = res && res[0] && res[0].node;
        if (node) {
          try { settled = true; done(null, twoDApi(node)); return; }
          catch (e) { return toLegacy(); }
        }
        if (++tries < 3) setTimeout(attempt, 90);      // 首屏刚渲染完时偶发查不到，重试两次
        else toLegacy();
      });
    })();
  },

  // 先量后画：逐块按字号折行累出总高；装不下就就地截断并补一行提示
  measure(api, blocks) {
    const maxW = CW - CPAD * 2;
    const dpr = (wx.getSystemInfoSync() || {}).pixelRatio || 2;
    const drawn = [];
    let y = 44, overflow = false;
    for (let i = 0; i < blocks.length; i++) {
      const st = CSTYLE[blocks[i].t] || CSTYLE.item;
      api.font(st);
      const lines = wrapText(api, blocks[i].s, maxW);
      const h = st.mt + lines.length * Math.round(st.size * st.lh);
      if (y + h > CMAX_H) { overflow = true; break; }
      drawn.push({ st: st, lines: lines });
      y += h;
    }
    const nst = CSTYLE.note;
    let noteLines = null;
    if (overflow) {
      api.font(nst);
      noteLines = wrapText(api, '内容较长，图片只呈现到这里，完整结果请用「复制全部」。', maxW);
      y += nst.mt + noteLines.length * Math.round(nst.size * nst.lh);
    }
    return { dpr: dpr, drawn: drawn, noteLines: noteLines, nst: nst, H: y + 56 };
  },

  // 按量好的计划把内容画到画布上，再交给系统转成临时文件
  paint(api, plan) {
    const H = plan.H, dpr = plan.dpr;
    api.size(CW, H, dpr);
    api.color('#FFFFFF'); api.box(0, 0, CW, H);
    api.baseline('top');
    let cy = 44;
    plan.drawn.forEach((blk) => {
      cy += blk.st.mt;
      api.font(blk.st); api.color(blk.st.color);
      blk.lines.forEach((ln) => { api.text(ln, CPAD, cy); cy += Math.round(blk.st.size * blk.st.lh); });
    });
    if (plan.noteLines) {
      cy += plan.nst.mt;
      api.font(plan.nst); api.color(plan.nst.color);
      plan.noteLines.forEach((ln) => { api.text(ln, CPAD, cy); cy += Math.round(plan.nst.size * plan.nst.lh); });
    }
    api.strokeColor('#E7EAEF');
    api.line(CPAD, H - 42.5, CW - CPAD, H - 42.5);
    api.font({ size: 18 }); api.color('#98A0AE'); api.align('center');
    api.text(BRAND_LINE, CW / 2, H - 30);
    api.align('left');
    // 旧接口必须 draw() 落笔后才有位图可转，2d 句柄的 flush 是空操作
    api.flush(() => api.temp(H, dpr, {
      success: (r2) => { this.doneExport(); this.doSaveAlbum(r2.tempFilePath); },
      fail: (e2) => this.failExport('生成图片失败：' + why(e2))
    }));
  },

  showBusy() { try { wx.showLoading({ title: '生成图片中', mask: true }); } catch (e) {} },
  hideBusy() { try { wx.hideLoading(); } catch (e) {} },
  // 图已经生成出来了，兜底计时就该清掉：不清的话十几秒后会凭空冒出一句「生成图片超时」
  doneExport() {
    if (this._exportTimer) { clearTimeout(this._exportTimer); this._exportTimer = 0; }
    this.hideBusy();
    this._exporting = false;
  },
  // 统一失败出口：收起 loading、解锁连点保护、把原因显在脸上（静默失败最难排查）
  failExport(msg) {
    if (this._exportTimer) { clearTimeout(this._exportTimer); this._exportTimer = 0; }
    this.hideBusy();
    this._exporting = false;
    wx.showToast({ title: msg, icon: 'none', duration: 2500 });
  },

  doSaveAlbum(filePath) {
    wx.saveImageToPhotosAlbum({
      filePath,
      success: () => {
        try { wx.vibrateShort({ type: 'medium' }); } catch (e) { wx.vibrateShort(); }
        wx.showToast({ title: '已保存到相册', icon: 'success' });
      },
      fail: (err) => {
        if (err && err.errMsg && err.errMsg.indexOf('auth') >= 0) {
          wx.showModal({
            title: '需要相册权限',
            content: '保存图片需要「保存到相册」权限，是否前往设置开启？',
            confirmText: '去设置',
            success: (r) => { if (r.confirm) wx.openSetting(); }
          });
        } else {
          wx.showToast({ title: '保存失败', icon: 'none' });
        }
      }
    });
  }
});
