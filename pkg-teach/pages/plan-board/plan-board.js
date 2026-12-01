// 课程表生成工具 · 课表页：横向周一到周日、纵向一天的节次，一张屏看全。
// 三个关键手感：
// 1) 长按「扣砖」——被按住的那节课浮起来跟着手指走，原格留虚线空心，拖到别的格子上停住时**目标格高亮 + 顶部明说跟谁换**，
//    松手即交换（拖到空格等于移课）。触点一律取 touchstart 记录的坐标，浮砖坐标一律相对课表容器换算，
//    避免「第一次拖拽偏到屏幕底部、第二次才正常」这类页面坐标与视口坐标混用的老问题。
// 2) 点一节课 → 卡片居中放大，再点卡片像翻书页一样翻面（正面任课老师与联系方式，背面班级人数与男女生），点遮罩或关闭收起。
// 3) 锁定后禁止拖动与重排，只留查看与导出，避免改完发群里又被自己手滑弄乱。
// 数据只走 plan-store 的本机缓存；违规与跨班撞课不拦用户，只在「校验」里逐格标红说清楚差在哪。
const store = require('../../utils/plan-store');
const engine = require('../../utils/plan-engine');
const pack = require('../../utils/plan-pack');
const file = require('../../utils/plan-file');
const pal = require('../../utils/plan-color');
const storage = require('../../../utils/storage');

const TOOL_ID = 'class-plan';
const RULES = [
  { key: 'spread', name: '均衡分散', hint: '同科尽量摊到各天' },
  { key: 'random', name: '纯随机', hint: '只保证硬约束，每次差异最大' },
  { key: 'tight', name: '保下限', hint: '先把「每天/每周不少于」填满' }
];
const LAB_RPX = 150;          // 左侧节次列宽（rpx，换算成 px 参与布局）
const ROW_MIN = 46;           // 行高下限，低于它科目名会挤成一团
const ROW_MAX = 96;
const TEA_MIN = 58;           // 行高到这个值以上才多写一行任课老师姓
const PATH_SETUP = '/pkg-teach/pages/plan-setup/plan-setup';
const PATH_STU = '/pkg-teach/pages/plan-students/plan-students';

function uniToPx(rpx) {
  let ww = 375;
  try { ww = (wx.getWindowInfo() || wx.getSystemInfoSync()).windowWidth || 375; } catch (e) {}
  return ww * rpx / 750;
}

Page({
  data: {
    isFavorite: false,
    name: '', temp: false, locked: false, rule: 'spread', ruleOpts: RULES, ruleName: RULES[0].name, meta: '',
    labW: 60, cellW: 40, rowH: 52, fs: 22, headH: 52, scroll: false, two: false,
    dayNames: [], rows: [],
    pick: null, dragTip: '',
    badCount: 0, note: '', crossN: 0,
    card: null, sheet: null, sheetH: 320,
    busy: ''
  },

  onLoad(query) {
    this.state = store.read();
    this.plan = (query && query.id && store.findPlan(this.state, query.id)) || this.state.plans[0] || null;
    if (!this.plan) {
      wx.showModal({
        title: '还没有课表', content: '先回列表新建一份课表模板，配好时段与科目再来生成。',
        showCancel: false, success() { wx.navigateBack({ delta: 1 }); }
      });
      return;
    }
    this._bad = {};
    this._ready = false;
    this.refreshMeta();
    this.paint();
  },
  onReady() { this.layout(); },
  onShow() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  onUnload() { store.write(this.state); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find((t) => t.id === TOOL_ID);
    if (!tool) return;
    this.setData({ isFavorite: storage.toggleFavorite(tool).added });
  },

  /* ---------- 几何：先按舞台剩余高度排行高，保证一张屏看完不抢页面滚动 ---------- */

  layout() {
    if (!this.plan) return;
    const q = wx.createSelectorQuery();
    q.select('.pb-stage').boundingClientRect();
    q.select('.pb-board').boundingClientRect();
    q.exec((res) => {
      const stage = res[0], board = res[1];
      if (!board || !board.width) return;
      this._stageH = stage && stage.height ? stage.height : 0;
      const days = engine.clampDays(this.plan.days);
      const P = this.plan.periods.length || 1;
      const labW = Math.round(uniToPx(LAB_RPX));
      const cellW = Math.max(36, Math.floor((board.width - labW) / days));
      let rowH = ROW_MAX;
      if (stage && stage.height) rowH = Math.floor((stage.height - uniToPx(20)) / (P + 1));
      const scroll = rowH < ROW_MIN;
      rowH = Math.max(ROW_MIN, Math.min(ROW_MAX, rowH));
      this.setData({
        labW: labW, cellW: cellW, rowH: rowH, headH: rowH, scroll: scroll,
        two: rowH >= TEA_MIN, fs: rowH >= 66 ? 24 : (rowH >= 52 ? 22 : 20)
      });
      this._ready = true;
      this.paint();
    });
  },

  refreshMeta() {
    const p = this.plan;
    this.setData({ name: p.name, temp: !!p.temp, locked: !!p.locked, rule: p.rule, ruleName: this.ruleName() });
  },

  /* ---------- 渲染快照：一格一项，颜色/任课/违规/空心都在这一次算好 ---------- */

  paint() {
    const p = this.plan;
    if (!p) return;
    const days = engine.clampDays(p.days);
    const cmap = {}, tmap = {}, ci = {};
    // 记下科目在列表里的序号（只放在局部表里，不写回 plan 对象，免得脏数据落本机）：
    // 导入进来的 color 可能是空值/怪值，pal.safe 要靠这个序号回到色板固定位
    p.courses.forEach((c, i) => { cmap[c.id] = c; ci[c.id] = i; });
    this._ci = ci;
    this.state.teachers.forEach((t) => { tmap[t.id] = t; });
    const bad = this._bad || {};
    const pickKey = this._pickKey || '';
    const overKey = this._overKey || '';
    const two = this.data.two;
    const rows = [];
    for (let i = 0; i < p.periods.length; i++) {
      const per = p.periods[i];
      const cells = [];
      for (let d = 0; d < days; d++) {
        const k = engine.slotKey(d, i);
        const c = cmap[p.cells[k]];
        const t = c && c.teacherId ? tmap[c.teacherId] : null;
        const hollow = pickKey === k;
        // 内联样式整串交出去：空格与「被拖起的那格」必须不写 background，
        // 否则 inline 的 transparent 会盖过 .gap / .hollow 的样式（inline 优先级高于类）
        let st = '';
        if (c && !hollow) {
          const color = pal.safe(c.color, ci[c.id] || 0);
          st = 'background: ' + color + '; color: ' + pal.inkOf(color);
        }
        cells.push({
          k: k, d: d, p: i,
          has: !!c, name: c ? c.name : '', st: st,
          tea: t && two ? String(t.name || '').charAt(0) : '',
          ghost: !!(p.cells[k] && !c),
          bad: !!bad[k], hollow: hollow, over: overKey === k && !hollow
        });
      }
      rows.push({
        i: i, label: per.label,
        time: per.start && per.end ? (per.start + '–' + per.end) : (per.start || per.end || ''),
        cells: cells
      });
    }
    const fill = Object.keys(p.cells).length;
    const total = days * p.periods.length;
    this.setData({
      rows: rows,
      dayNames: engine.DAY_NAMES.slice(0, days),
      meta: days + ' 天 · ' + p.periods.length + ' 节 · 已排 ' + fill + '/' + total
    });
  },

  /* ---------- 长按扣砖 → 跟随 → 落点交换 ---------- */

  // touchstart 先把触点记下来：longpress 事件的坐标字段各机型不一致，
  // 只靠它会让第一次拖拽的浮砖落在别处（要点两次才准）。
  onTouchStart(e) {
    const t = e.touches && e.touches[0];
    if (!t) return;
    const ds = e.currentTarget.dataset;
    this._tp = { x: t.clientX, y: t.clientY, d: ds.d, p: ds.p };
  },

  onHold(e) {
    if (!this.plan || !this._ready) return;
    const ds = e.currentTarget.dataset;
    const k = engine.slotKey(ds.d, ds.p);
    const id = this.plan.cells[k];
    if (this.data.locked) { this.tip('课表已锁定，点下方「解锁微调」后才能拖动'); return; }
    if (!id) { this.tip('这格还空着，长按有课的格子拖过来'); return; }
    const c = this.plan.courses.filter((x) => x.id === id)[0];
    if (!c) return;
    // 手势开始时一次性量完：容器矩形（浮砖按它换算相对坐标）+ 全部格子矩形（命中判定）
    const q = wx.createSelectorQuery();
    q.select('.pb-board').boundingClientRect();
    q.selectAll('.pb-cell').boundingClientRect();
    q.exec((res) => {
      const board = res[0], rects = res[1];
      if (!board || !rects || !rects.length) { this.tip('课表还没画好，稍等一下再拖'); return; }
      this._board = board;
      this._rects = rects;
      const days = engine.clampDays(this.plan.days);
      const self = rects[ds.p * days + ds.d] || { left: board.left, top: board.top, width: this.data.cellW, height: this.data.rowH };
      const t = this.originOf(e, self);
      const w = this.data.cellW, h = this.data.rowH;
      const color = pal.safe(c.color, (this._ci || {})[c.id] || 0);
      this._pickKey = k;
      this._overKey = '';
      this._dragAt = 0;
      this.setData({
        pick: {
          k: k, name: c.name, color: color, ink: pal.inkOf(color),
          // 相对课表容器定位：与渲染同一套坐标，不存在「手指在这、砖在那」
          x: t.clientX - board.left - w / 2, y: t.clientY - board.top - h / 2,
          w: w, h: h, to: '', act: ''
        },
        dragTip: '拖到另一节课上松手即交换，拖到空格等于移课'
      });
      this.paint();   // 重画一次，让被扣起的那格显示成虚线空心
      try { wx.vibrateShort({ type: 'light' }); } catch (err) {}
    });
  },

  onMove(e) {
    const pick = this.data.pick;
    if (!pick) return;
    const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
    if (!t) return;
    const board = this._board;
    const w = pick.w, h = pick.h;
    const x = t.clientX - board.left - w / 2, y = t.clientY - board.top - h / 2;
    const to = this.hitTest(t.clientX, t.clientY);
    // 跟手只改浮砖坐标（每帧）；高亮与提示文案只在「换了一格」时重画，否则每帧整套 rows 会拖帧
    const changed = to !== pick.to;
    const patch = { 'pick.x': x, 'pick.y': y };
    if (Math.abs(x - pick.x) < 1 && Math.abs(y - pick.y) < 1 && !changed) return;
    if (changed) {
      const act = this.actOf(to, pick.k);
      this._overKey = to === pick.k ? '' : to;
      patch['pick.to'] = to;
      patch['pick.act'] = act;
      patch.dragTip = act;
    }
    this.setData(patch);
    if (changed) this.paint();
  },

  // 落点说明：把「跟谁换」写在屏幕上方，因为格子太小，只靠描边根本看不出要对换
  actOf(to, from) {
    if (!to) return '离开课表范围，松手放回原处';
    if (to === from) return '放回原处，不做改动';
    const cmap = {};
    this.plan.courses.forEach((c) => { cmap[c.id] = c; });
    const days = engine.clampDays(this.plan.days);
    const s = engine.parseKey(to);
    const at = (s ? engine.DAY_NAMES[s.d] : '') + ' ' + ((this.plan.periods[s && s.p] || {}).label || '');
    const target = cmap[this.plan.cells[to]];
    return target ? '与「' + target.name + '」交换 · ' + at : '移到空格 · ' + at;
  },

  // 命中：按格子自己的视口矩形判；落点在课表外时就近夹到边缘格，避免「差两像素就换不上」
  hitTest(x, y) {
    const rects = this._rects;
    if (!rects || !rects.length) return '';
    const days = engine.clampDays(this.plan.days);
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
        return engine.slotKey(i % days, Math.floor(i / days));
      }
    }
    let best = -1, bd = 1e9;
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      const dx = Math.max(r.left - x, 0, x - r.right);
      const dy = Math.max(r.top - y, 0, y - r.bottom);
      const d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
    // 只在半格之内兜底，拖得老远（比如拖到按钮区）就当没选中
    if (best < 0 || bd > Math.pow(rects[0].width, 2) * 0.5) return '';
    return engine.slotKey(best % days, Math.floor(best / days));
  },

  onDrop(e) {
    const pick = this.data.pick;
    if (!pick) return;
    const t = (e.changedTouches && e.changedTouches[0]) || (e.touches && e.touches[0]) || null;
    const to = t ? this.hitTest(t.clientX, t.clientY) : pick.to;
    this._dragAt = Date.now();
    this._pickKey = '';
    this._overKey = '';
    this.setData({ pick: null, dragTip: '' });
    if (!to || to === pick.k) { this.paint(); return; }
    this.plan.cells = engine.swap(this.plan.cells, pick.k, to);
    store.write(this.state);
    this.validate(true);
    this.paint();
    const moved = !this.plan.cells[pick.k];
    try { wx.vibrateShort({ type: 'light' }); } catch (err) {}
    this.tip(moved ? '已移到空格里，原位空出' : '已与那节课交换，不满意可再拖回来');
  },

  tip(msg) { if (msg) wx.showToast({ title: msg, icon: 'none', duration: 1800 }); },
  noop() {},

  // longpress 的触点字段在各机型上不完全一致（有的只给 x/y）：优先用 touchstart 记的点，逐级退让
  originOf(e, rect) {
    if (this._tp) return { clientX: this._tp.x, clientY: this._tp.y };
    if (e.touches && e.touches[0]) return e.touches[0];
    if (typeof e.clientX === 'number') return { clientX: e.clientX, clientY: e.clientY };
    if (typeof e.x === 'number') return { clientX: e.x, clientY: e.y };
    if (rect) return { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 };
    return { clientX: 0, clientY: 0 };
  },

  /* ---------- 点击格子 → 居中放大卡，点卡片翻面 ---------- */

  onCellTap(e) {
    if (Date.now() - (this._dragAt || 0) < 400) return;   // 拖拽松手会补一发 tap，忽略
    const ds = e.currentTarget.dataset;
    const k = engine.slotKey(ds.d, ds.p);
    const id = this.plan.cells[k];
    if (!id) { this.tip('这格还空着，长按有课的可以拖过来'); return; }
    const c = this.plan.courses.filter((x) => x.id === id)[0];
    if (!c) { this.tip('这门科目已被删除，去配置页重新生成'); return; }
    const t = c.teacherId ? store.findTeacher(this.state, c.teacherId) : null;
    const klass = this.plan.classId ? store.findClass(this.state, this.plan.classId) : null;
    const st = (klass && klass.students) || [];
    let boy = 0, girl = 0, mon = 0;
    st.forEach((s) => {
      if (s.sex === '男') boy++; else if (s.sex === '女') girl++;
      if (s.monitor) mon++;
    });
    const per = this.plan.periods[ds.p] || {};
    const color = pal.safe(c.color, (this._ci || {})[c.id] || 0);
    this.setData({
      card: {
        color: color, ink: pal.inkOf(color), course: c.name,
        when: (engine.DAY_NAMES[ds.d] || '') + ' ' + (per.label || ('第' + (ds.p + 1) + '节')),
        time: per.start && per.end ? (per.start + ' – ' + per.end) : '',
        flipped: false,
        teacher: t ? { name: t.name, subject: t.subject || c.name, phone: t.phone, initial: String(t.name || '师').charAt(0) } : null,
        klass: klass ? { name: klass.name, total: st.length, boy: boy, girl: girl, mon: mon } : null,
        noStu: !klass || !st.length
      }
    });
  },
  flipCard() {
    if (!this.data.card) return;
    this.setData({ 'card.flipped': !this.data.card.flipped });
  },
  closeCard() { this.setData({ card: null }); },
  copyPhone() {
    const c = this.data.card;
    if (!c || !c.teacher || !c.teacher.phone) return;
    storage.copyAndFlash(c.teacher.phone);
  },
  goStudents() { this.setData({ card: null }); wx.navigateTo({ url: PATH_STU + '?id=' + (this.plan.classId || '') }); },

  /* ---------- 生成规则 / 重新生成 / 锁定 ---------- */

  setRule(e) {
    const key = e.currentTarget.dataset.key;
    if (key === this.plan.rule) return;
    this.plan.rule = key;
    store.write(this.state);
    this.setData({ rule: key, ruleName: this.ruleName() });
    if (Object.keys(this.plan.cells).length && !this.data.locked) this.regen(true);
  },

  regen(silent) {
    if (this.data.locked) { this.tip('已锁定，先解锁才能重新生成'); return; }
    if (!this.plan.courses.length) { this.tip('先去配置页加科目'); return; }
    if (!this.plan.periods.length) { this.tip('先去配置页配置每天几节课'); return; }
    wx.showLoading({ title: '排课中', mask: true });
    setTimeout(() => {
      const g = engine.generate(this.plan);
      this.plan.cells = g.cells;
      store.write(this.state);
      this._bad = {};
      g.issues.forEach((x) => { if (x.key) this._bad[x.key] = 1; });
      wx.hideLoading();
      this.setData({ note: g.note || '', badCount: g.issues.length });
      this.paint();
      if (g.issues.length && !silent) {
        wx.showModal({
          title: '已重排，但有 ' + g.issues.length + ' 处不满足',
          content: g.issues.slice(0, 3).map((x) => x.text).join('\n') + (g.issues.length > 3 ? '\n…' : ''),
          confirmText: '看校验', cancelText: '就这样',
          success: (r) => { if (r.confirm) this.openSheet(); }
        });
      } else if (!silent) {
        this.tip(g.issues.length ? '已重排，仍有 ' + g.issues.length + ' 处待调' : '已按' + this.ruleName() + '重排');
      }
    }, 30);
  },

  ruleName() {
    const r = RULES.filter((x) => x.key === this.plan.rule)[0];
    return r ? r.name : RULES[0].name;
  },

  toggleLock() {
    this.plan.locked = !this.plan.locked;
    store.write(this.state);
    this.setData({ locked: this.plan.locked });
    this.tip(this.plan.locked ? '已锁定，拖动与重排都关掉了，可以导出分享' : '已解锁，可按住课程拖拽交换');
  },

  promote() {
    this.plan.temp = false;
    this.plan.name = this.plan.name.replace(/\s*临时\s*$/, '').trim() || this.plan.name;
    store.write(this.state);
    this.refreshMeta();
    this.tip('已存为正式模板');
  },

  /* ---------- 校验面板：本格违规逐格标红 + 跨班撞课 ---------- */

  validate(quiet) {
    const out = engine.validate(this.plan, this.plan.cells);
    this._issues = out.issues;
    this._bad = {};
    out.issues.forEach((x) => { if (x.key) this._bad[x.key] = 1; });
    this.setData({ badCount: out.issues.length });
    this.paint();
    if (!quiet && !out.issues.length) this.tip('这节课表没有违反约束');
    return out;
  },

  openSheet() {
    const out = this.validate(true);
    const mine = this.state.plans.filter((p) => !p.temp && Object.keys(p.cells).length);
    const clash = engine.crossClash(mine, this.state.teachers);
    const stage = this._stageH || 0;
    this.setData({
      sheetH: stage ? Math.floor(stage * 0.58) : 320,
      crossN: clash.length,
      sheet: {
        issues: out.issues.map((x) => ({ text: x.text, type: x.type })),
        stats: out.stats.map((s) => ({
          name: s.name, color: pal.safe(s.color, (this._ci || {})[s.id] || 0),
          tint: pal.tintOf(pal.safe(s.color, (this._ci || {})[s.id] || 0), 0.14),
          week: s.week, weekMin: s.weekMin, weekMax: s.weekMax, dayMin: s.dayMin, dayMax: s.dayMax
        })),
        clash: clash.map((x) => ({ text: x.text })),
        empty: !out.issues.length && !clash.length
      }
    });
  },
  closeSheet() { this.setData({ sheet: null }); },

  /* ---------- 出口：分享课表包 / 复制文本 / 去配置 ---------- */

  exportPack() {
    if (this.data.busy) return;
    if (!this.plan.courses.length) { this.tip('这份课表还没有科目'); return; }
    this.setData({ busy: 'export' });
    const name = pack.safeFileName(this.plan.name) + '-课表包.json';
    file.shareText(name, pack.encodePack(pack.buildPack(this.state, this.plan)), () => this.setData({ busy: '' }));
  },
  exportText() { storage.copyAndFlash(pack.planToText(this.plan, this.state)); },
  openSetup() {
    store.write(this.state);
    wx.navigateTo({ url: PATH_SETUP + '?id=' + this.plan.id });
  },
  openStudents() { wx.navigateTo({ url: PATH_STU + '?id=' + (this.plan.classId || '') }); },

  onShareAppMessage() {
    return { title: (this.plan ? this.plan.name : '课程表') + '：自动排课 + 拖拽微调', path: '/pkg-teach/pages/plan-list/plan-list' };
  }
});
