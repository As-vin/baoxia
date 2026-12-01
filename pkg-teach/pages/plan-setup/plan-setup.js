// 课程表生成工具 · 约束配置：一天几节、每周几天、几位老师教什么、每科权重与每天/每周下限，都在这里定。
// 这页只负责「把约束说清楚」，不参与排课计算——每次改动实时跑 engine.allocate 做名额预演，
// 让老师在生成前就看到「数学每周会被分到 6 节」「下限合计超过可用节数」这类结论，而不是等生成失败才发现。
// 时段可一键载入 utils/school-periods 的学校作息（通用/小学/初中/高中），载入后每节的名称与时间仍可逐条改。
const store = require('../../utils/plan-store');
const engine = require('../../utils/plan-engine');
const pal = require('../../utils/plan-color');
const storage = require('../../../utils/storage');
const school = require('../../../utils/school-periods');

const TOOL_ID = 'class-plan';
const PATH_BOARD = '/pkg-teach/pages/plan-board/plan-board';
const PATH_STU = '/pkg-teach/pages/plan-students/plan-students';
// 科目色板集中在 utils/plan-color（与课表页格子、列表页缩略图同一套），这里只负责选与展示
const COLORS = pal.PALETTE;
const RULES = [['spread', '均衡分散', '同科摊到各天，日常推荐'], ['random', '纯随机', '只保证硬约束'], ['tight', '保下限', '先把「不少于」填满']];
const DAY_OPTS = [5, 6, 7];
const NO_TEACHER = '不指定';

function sexSplit(list) {
  let m = 0, f = 0;
  (list || []).forEach((s) => { if (s.sex === '男') m++; else if (s.sex === '女') f++; });
  return { m: m, f: f };
}

Page({
  data: {
    isFavorite: false,
    planId: '',
    name: '',
    classIndex: 0,
    classNames: [NO_TEACHER],
    classInfo: '',
    days: 5,
    dayOpts: DAY_OPTS,
    rule: 'spread',
    ruleOpts: RULES.map((r) => ({ key: r[0], name: r[1], hint: r[2] })),
    ruleIdx: 0,
    periods: [],
    stageNames: school.PERIOD_STAGES.map((s) => s.name),
    teachers: [],
    tNames: [NO_TEACHER],
    courses: [],
    colors: COLORS,
    colorNames: pal.NAMES,
    slots: 0,
    alloc: [],
    allocNote: '',
    allocSum: 0,
    hasCells: false
  },

  onLoad(query) {
    this.state = store.read();
    let plan = query && query.id ? store.findPlan(this.state, query.id) : null;
    if (!plan) plan = this.state.plans[0] || store.createPlan(this.state, '未命名课表');
    this.plan = plan;
    // 列表页顶部的「老师」数字点进来时带 sec=teachers，本页直接滚到老师那一区，不用自己往下翻
    this._sec = (query && query.sec) || '';
    this.setData({ isFavorite: storage.isFavorite(TOOL_ID), planId: plan.id });
    this.sync();
  },
  onReady() {
    if (!this._sec) return;
    const sel = '#sec-' + this._sec;
    this._sec = '';
    setTimeout(() => { wx.pageScrollTo({ selector: sel, duration: 320 }); }, 80);
  },
  onShow() {
    this.setData({ isFavorite: storage.isFavorite(TOOL_ID) });
  },
  // 退出前兼带落一次盘：防于某个改动只走了 touch() 的轻量分支时漏写
  onUnload() { store.write(this.state); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find((i) => i.id === TOOL_ID);
    if (!tool) return;
    this.setData({ isFavorite: storage.toggleFavorite(tool).added });
  },

  /* ---------- 视图模型：把 plan 翻成页面能直接渲染的结构 ---------- */
  sync() {
    const plan = this.plan;
    const tNames = [NO_TEACHER].concat(this.state.teachers.map((t) => t.name || '未命名老师'));
    const courses = plan.courses.map((c, i) => {
      const idx = this.state.teachers.map((t) => t.id).indexOf(c.teacherId);
      const color = pal.safe(c.color, i);
      return {
        id: c.id, name: c.name, color: color, ink: pal.inkOf(color), tint: pal.tintOf(color, 0.14),
        teacherId: c.teacherId,
        teacherIdx: idx + 1 > 0 ? idx + 1 : 0,
        teacherName: idx >= 0 ? (this.state.teachers[idx].name || '未命名老师') : '',
        weight: c.weight, dayMin: c.dayMin, dayMax: c.dayMax, weekMin: c.weekMin, weekMax: c.weekMax,
        forbid: (c.forbid || []).slice(),
        forbidChips: plan.periods.map((p, i) => ({
          p: i, label: p.label || ('第' + (i + 1) + '节'),
          on: (c.forbid || []).indexOf(String(i)) >= 0
        })),
        forbidText: (c.forbid || []).length ? '禁排 ' + (c.forbid || []).length + ' 节' : '不限禁排'
      };
    });
    const klass = store.findClass(this.state, plan.classId);
    const ss = sexSplit(klass && klass.students);
    const days = engine.clampDays(plan.days);
    this.setData({
      name: plan.name,
      days: days,
      rule: plan.rule,
      ruleIdx: Math.max(0, RULES.map((r) => r[0]).indexOf(plan.rule)),
      periods: plan.periods.map((p) => ({ label: p.label, start: p.start, end: p.end })),
      teachers: this.state.teachers.map((t) => ({
        id: t.id, name: t.name, subject: t.subject, phone: t.phone, avatar: t.avatar,
        initial: String(t.name || '师').charAt(0)
      })),
      tNames: tNames,
      courses: courses,
      classNames: [NO_TEACHER].concat(this.state.classes.map((c) => c.name)),
      classIndex: klass ? this.state.classes.map((c) => c.id).indexOf(klass.id) + 1 : 0,
      classInfo: klass ? (klass.students.length + ' 人 · 男 ' + ss.m + ' 女 ' + ss.f) : '还没建班级名单，可稍后在名单页补',
      slots: days * plan.periods.length,
      hasCells: Object.keys(plan.cells || {}).length > 0
    });
    this.preview();
  },
  // 名额预演：权重与下限折算成每科每周几节，合计与槽位对不上时当场说明差在哪
  preview() {
    const plan = this.plan;
    const days = engine.clampDays(plan.days);
    const slots = days * plan.periods.length;
    if (!plan.courses.length || !slots) { this.setData({ alloc: [], allocSum: 0, allocNote: plan.courses.length ? '先配置每天几节课' : '' }); return; }
    const a = engine.allocate(plan.courses, slots, days);
    let sum = 0;
    const rows = plan.courses.map((c, i) => {
      const n = a.need[c.id] || 0;
      sum += n;
      return { id: c.id, name: c.name, color: pal.safe(c.color, i), week: n, min: c.weekMin || 0, dayMin: c.dayMin || 0 };
    });
    this.setData({ alloc: rows, allocSum: sum, allocNote: a.note || '' });
  },

  /* ---------- 基本信息 ---------- */
  onField(e) {
    const f = e.currentTarget.dataset.field;
    const v = e.detail.value;
    if (f === 'name') { this.plan.name = v; this.setData({ name: v }); }
    this.touch();
  },
  setDays(e) {
    const d = parseInt(e.currentTarget.dataset.d, 10);
    if (!d || d === this.plan.days) return;
    this.plan.days = d;
    this.dropStaleCells('改动上课天数会清空已生成的课表');
    this.sync();
    this.touch(true);
  },
  setRule(e) {
    this.plan.rule = e.currentTarget.dataset.key;
    this.setData({ rule: this.plan.rule, ruleIdx: parseInt(e.currentTarget.dataset.i, 10) });
    this.touch();
  },
  pickClass(e) {
    const i = parseInt(e.detail.value, 10);
    this.plan.classId = i <= 0 ? '' : (this.state.classes[i - 1] || {}).id || '';
    this.sync();
    this.touch(true);
  },
  // 配课表时顺手建班：建完直接关联到这份课表，不用跑到名单页绕一圈
  newClass() {
    if (this.state.classes.length >= 40) { wx.showToast({ title: '本机班级已到 40 个上限', icon: 'none' }); return; }
    wx.showModal({
      title: '新建班级', editable: true, placeholderText: '例如 高一(3)班',
      success: (res) => {
        if (!res.confirm) return;
        const name = String(res.content || '').trim();
        if (!name) return;
        const c = store.addClass(this.state, { name: name });
        this.plan.classId = c.id;
        this.sync();
        this.touch(true);
        wx.showToast({ title: '已建「' + name + '」，去名单页导入学生', icon: 'none', duration: 2400 });
      }
    });
  },
  openStudents() {
    store.write(this.state);
    wx.navigateTo({ url: PATH_STU + (this.plan.classId ? '?id=' + this.plan.classId : '') });
  },

  /* ---------- 时段 ---------- */
  loadStage(e) {
    const i = parseInt(e.detail.value, 10);
    const stage = school.PERIOD_STAGES[i];
    if (!stage) return;
    const apply = () => {
      this.plan.periods = school.classPeriods(stage.key).map((p) => ({ label: p.label, start: p.start, end: p.end }));
      this.plan.cells = {};
      // 节次整套换了，“每天第 N 节不排”这种约束的指向已经不存在，跟着一起清空
      this.plan.courses.forEach((c) => { c.forbid = []; });
      this.sync();
      this.touch(true);
      wx.showToast({ title: stage.name + '作息已载入 ' + this.plan.periods.length + ' 节', icon: 'none' });
    };
    if (this.data.hasCells) {
      wx.showModal({ title: '载入' + stage.name + '作息', content: '会替换当前时段并清空已生成的课表，配置项保留。', confirmText: '载入', success: (r) => { if (r.confirm) apply(); } });
    } else apply();
  },
  addPeriod() {
    if (this.plan.periods.length >= 20) { wx.showToast({ title: '一天最多 20 节', icon: 'none' }); return; }
    const last = this.plan.periods[this.plan.periods.length - 1];
    const start = last ? last.end : '08:00';
    // 新加一节默认接在上一节下课后，时长按 45 分钟给，时间可再手改
    const end = school.toText(Math.min(23 * 60 + 59, school.toMin(start) + 45));
    this.plan.periods.push({ label: '第' + (this.plan.periods.length + 1) + '节', start: start, end: end });
    this.sync();
    this.touch(true);
  },
  delPeriod(e) {
    const i = parseInt(e.currentTarget.dataset.i, 10);
    this.plan.periods.splice(i, 1);
    // 删掉一节，后面的节次索引整体前移：整节禁排跟着前移，逐格禁排会错位所以直接丢弃；
    // 已生成的课表同理会整片错行，宁清不跳，让用户重新生成一版。
    this.plan.cells = {};
    this.plan.courses.forEach((c) => {
      const next = [];
      (c.forbid || []).forEach((k) => {
        if (!/^\d+$/.test(k)) return;
        const p = parseInt(k, 10);
        if (p === i) return;
        next.push(String(p > i ? p - 1 : p));
      });
      c.forbid = next;
    });
    this.sync();
    this.touch(true);
    wx.showToast({ title: '已删除，课表需重新生成', icon: 'none' });
  },
  onPeriod(e) {
    const i = parseInt(e.currentTarget.dataset.i, 10);
    const f = e.currentTarget.dataset.field;
    const p = this.plan.periods[i];
    if (!p) return;
    p[f] = typeof e.detail.value === 'string' ? e.detail.value.trim() : e.detail.value;
    this.setData({ ['periods[' + i + '].' + f]: p[f] });
    if (f === 'label') this.sync();
    this.preview();
    this.touch();
  },

  /* ---------- 教师档案（本机私有，不做账号，头像也不进导出包） ---------- */
  addTeacher() {
    if (this.state.teachers.length >= 40) { wx.showToast({ title: '老师档案已到 40 位上限', icon: 'none' }); return; }
    store.addTeacher(this.state, { name: '新老师' });
    this.sync();
    this.touch(true);
  },
  onTeacher(e) {
    const i = parseInt(e.currentTarget.dataset.i, 10);
    const f = e.currentTarget.dataset.field;
    const t = this.state.teachers[i];
    if (!t) return;
    t[f] = typeof e.detail.value === 'string' ? e.detail.value.trim() : e.detail.value;
    this.setData({ ['teachers[' + i + '].' + f]: t[f], ['tNames[' + (i + 1) + ']']: t.name || '未命名老师' });
    this.touch();
  },
  delTeacher(e) {
    const i = parseInt(e.currentTarget.dataset.i, 10);
    const t = this.state.teachers[i];
    if (!t) return;
    wx.showModal({
      title: '删除「' + t.name + '」', content: '该老师名下的任课归属会一并清空，科目本身保留。', confirmText: '删除', confirmColor: '#B4453A',
      success: (r) => {
        if (!r.confirm) return;
        store.dropTeacher(this.state, t.id);
        this.sync();
        this.touch(true);
      }
    });
  },
  // 头像只存本机：tempFilePath 重启即失效，必须 saveFile 落到本地用户文件目录
  pickAvatar(e) {
    const i = parseInt(e.currentTarget.dataset.i, 10);
    const t = this.state.teachers[i];
    if (!t) return;
    wx.chooseMedia({
      count: 1, mediaType: ['image'], sizeType: ['compressed'],
      success: (res) => {
        const tmp = (res.tempFiles || [])[0];
        if (!tmp || !tmp.tempFilePath) return;
        wx.getFileSystemManager().saveFile({
          tempFilePath: tmp.tempFilePath,
          success: (r) => {
            t.avatar = r.savedFilePath || tmp.tempFilePath;
            this.setData({ ['teachers[' + i + '].avatar']: t.avatar });
            this.touch(true);
          },
          fail: (err) => wx.showToast({ title: '头像保存失败：' + String(err && err.errMsg || '').replace(/^.*?:\s*/, '') || '请重试', icon: 'none' })
        });
      },
      fail: (err) => {
        const m = String((err && err.errMsg) || '');
        if (/cancel/i.test(m)) return;
        wx.showToast({ title: /privacy|declared/i.test(m) ? '头像需要后台在「隐私保护指引」里勾选相册/相机权限' : '没能打开相册，请在设置里授权', icon: 'none', duration: 2600 });
      }
    });
  },
  clearAvatar(e) {
    const i = parseInt(e.currentTarget.dataset.i, 10);
    const t = this.state.teachers[i];
    if (!t) return;
    t.avatar = '';
    this.setData({ ['teachers[' + i + '].avatar']: '' });
    this.touch(true);
  },

  /* ---------- 科目与权重约束 ---------- */
  addCourse() {
    if (this.plan.courses.length >= 30) { wx.showToast({ title: '一份课表最多 30 门科目', icon: 'none' }); return; }
    const n = this.plan.courses.length;
    const used = this.plan.courses.map((c) => c.name);
    const preset = ['语文', '数学', '英语', '物理', '化学', '生物', '历史', '地理', '政治', '体育', '音乐', '美术', '信息技术', '班会', '自习'];
    let name = '';
    for (let i = 0; i < preset.length; i++) { if (used.indexOf(preset[i]) < 0) { name = preset[i]; break; } }
    this.plan.courses.push(store.normCourse({
      id: store.nextId(this.state, 'k'), name: name || ('科目' + (n + 1)),
      color: COLORS[n % COLORS.length], weight: 3, dayMax: 2
    }));
    this.sync();
    this.touch(true);
  },
  // 常用科目的“快加”入口：预置表里取前六个未占用名，一下就能搭出主科架子
  quickAddCourses() {
    const preset = ['语文', '数学', '英语', '体育', '音乐', '美术'];
    const used = this.plan.courses.map((c) => c.name);
    let n = this.plan.courses.length, added = 0;
    preset.forEach((name) => {
      if (used.indexOf(name) >= 0 || this.plan.courses.length >= 30) return;
      this.plan.courses.push(store.normCourse({
        id: store.nextId(this.state, 'k'), name: name,
        color: COLORS[n % COLORS.length], weight: 3, dayMax: 2
      }));
      n++; added++;
    });
    if (!added) { wx.showToast({ title: '这六门都已加过', icon: 'none' }); return; }
    this.sync();
    this.touch(true);
    wx.showToast({ title: '已加入 ' + added + ' 门科目', icon: 'success' });
  },
  onCourse(e) {
    const i = parseInt(e.currentTarget.dataset.i, 10);
    const f = e.currentTarget.dataset.field;
    const c = this.plan.courses[i];
    if (!c) return;
    const raw = e.detail.value;
    if (f === 'name') c.name = String(raw).trim();
    else {
      const map = { weight: [0, 20, 3], dayMin: [0, 8, 0], dayMax: [0, 8, 0], weekMin: [0, 40, 0], weekMax: [0, 40, 0] };
      const lim = map[f];
      let v = parseInt(raw, 10);
      if (isNaN(v)) v = lim[2];
      c[f] = Math.min(lim[1], Math.max(lim[0], v));
    }
    this.setData({ ['courses[' + i + '].' + f]: c[f] });
    this.preview();
    this.touch();
  },
  // 数字输入失焦时回写规范值：手滑打成 007 或 -3 时，界面不能留着那个错值
  blurCourse(e) { this.onCourse(e); this.sync(); },
  setCourseTeacher(e) {
    const i = parseInt(e.currentTarget.dataset.i, 10);
    const idx = parseInt(e.detail.value, 10);
    const c = this.plan.courses[i];
    if (!c) return;
    c.teacherId = idx <= 0 ? '' : (this.state.teachers[idx - 1] || {}).id || '';
    this.setData({ ['courses[' + i + '].teacherIdx']: idx, ['courses[' + i + '].teacherId']: c.teacherId });
    this.touch();
  },
  setColor(e) {
    const i = parseInt(e.currentTarget.dataset.i, 10);
    // 只认色板里的值：dataset 被写成怪值时退回该科目在色板上的固定位，课表格子不会变成透明底
    const color = pal.safe(e.currentTarget.dataset.c, i);
    const c = this.plan.courses[i];
    if (!c) return;
    c.color = color;
    // 选中后立刻回写三个派生字段：色块本身、上面的字、以及「弱底 + 深字」的标签底
    this.setData({
      ['courses[' + i + '].color']: color,
      ['courses[' + i + '].ink']: pal.inkOf(color),
      ['courses[' + i + '].tint']: pal.tintOf(color, 0.14),
      ['alloc[' + i + '].color']: color
    });
    this.preview();
    this.touch();
  },
  toggleForbid(e) {
    const i = parseInt(e.currentTarget.dataset.i, 10);
    const p = String(e.currentTarget.dataset.p);
    const c = this.plan.courses[i];
    if (!c) return;
    const list = (c.forbid || []).slice();
    const at = list.indexOf(p);
    if (at >= 0) list.splice(at, 1); else list.push(p);
    c.forbid = list;
    this.setData({ ['courses[' + i + '].forbidChips']: this.data.courses[i].forbidChips.map((x) => ({ p: x.p, label: x.label, on: list.indexOf(String(x.p)) >= 0 })) });
    this.setData({ ['courses[' + i + '].forbidText']: list.length ? '禁排 ' + list.length + ' 节' : '不限禁排' });
    this.touch();
  },
  delCourse(e) {
    const i = parseInt(e.currentTarget.dataset.i, 10);
    const c = this.plan.courses[i];
    if (!c) return;
    this.plan.courses.splice(i, 1);
    this.dropStaleCells('');
    this.sync();
    this.touch(true);
  },

  /* ---------- 落盘与生成 ---------- */
  // 天数/科目一变，落在越界格或已删科目上的课就得先清掉，否则课表页会渲染出看不见的幽灵课
  dropStaleCells(msg) {
    const days = engine.clampDays(this.plan.days);
    const P = this.plan.periods.length;
    const ids = {};
    this.plan.courses.forEach((c) => { ids[c.id] = 1; });
    const cells = {};
    let lost = 0;
    Object.keys(this.plan.cells || {}).forEach((k) => {
      const s = engine.parseKey(k);
      if (s && s.d < days && s.p < P && ids[this.plan.cells[k]]) cells[k] = this.plan.cells[k];
      else lost++;
    });
    this.plan.cells = cells;
    if (lost && msg) wx.showToast({ title: msg, icon: 'none' });
  },
  touch() {
    this.dropStaleCells('');
    store.write(this.state);
    this.setData({ hasCells: Object.keys(this.plan.cells || {}).length > 0 });
  },
  saveOnly() {
    store.write(this.state);
    wx.showToast({ title: '已保存到本机', icon: 'success' });
  },
  generateNow() {
    if (!this.plan.courses.length) { wx.showToast({ title: '先加一门科目', icon: 'none' }); return; }
    if (!this.plan.periods.length) { wx.showToast({ title: '先配置每天几节课', icon: 'none' }); return; }
    const slots = engine.clampDays(this.plan.days) * this.plan.periods.length;
    const a = engine.allocate(this.plan.courses, slots, engine.clampDays(this.plan.days));
    if (a.note && /超过可用/.test(a.note)) { wx.showToast({ title: a.note, icon: 'none', duration: 2800 }); return; }
    wx.showLoading({ title: '排课中', mask: true });
    setTimeout(() => {
      const g = engine.generate(this.plan);
      this.plan.cells = g.cells;
      this.plan.locked = false;
      store.write(this.state);
      wx.hideLoading();
      this.setData({ hasCells: true });
      if (g.issues.length) {
        wx.showModal({
          title: '已排好，但有 ' + g.issues.length + ' 处不满足',
          content: g.issues.slice(0, 3).map((x) => x.text).join('\n') + (g.issues.length > 3 ? '\n……' : '') + '\n\n课表已按最接近的排法生成，进课表页可看标红位置并手动拖动调整。',
          confirmText: '去看课表', cancelText: '调约束',
          success: (r) => { if (r.confirm) this.goBoard(); }
        });
      } else this.goBoard();
    }, 30);
  },
  goBoard() { wx.redirectTo({ url: PATH_BOARD + '?id=' + this.plan.id }); },
  back() { store.write(this.state); wx.navigateBack({ delta: 1 }); },

  onShareAppMessage() {
    return { title: '课程表生成工具：权重与下限配好，一键生成可拖拽微调的课表', path: '/pkg-teach/pages/plan-list/plan-list' };
  }
});
