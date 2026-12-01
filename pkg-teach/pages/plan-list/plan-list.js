// 课程表生成工具 · 模板列表（工具主入口）：本机私有模板一眼看全，进配置或上课表页。
// 顶部四个数字不只是展示：每一格都是入口（课表模板→最近一份、老师→配置页档案区、班级/学生→名单页）。
// 卡片上直接给出彩色课表缩略预览与科目色标，不点进去就能看出这份表排得怎么样。
// 这里同时是「拿来就用」的两扇门：导出的课表包（.json）里带课表 + 任课老师 + 学生名单，
// 同事导入即成本机模板，不必再录一遍；导入从不覆盖同名模板，重名自动加序号。
// 数据只在写入操作后立即整体落盘（storage 单 key），页面 onShow 重新读一次，跨页改动不会串台。
const store = require('../../utils/plan-store');
const pack = require('../../utils/plan-pack');
const file = require('../../utils/plan-file');
const engine = require('../../utils/plan-engine');
const pal = require('../../utils/plan-color');
const storage = require('../../../utils/storage');

const TOOL_ID = 'class-plan';
const RULE_NAMES = { random: '纯随机', spread: '均衡分散', tight: '保下限优先' };
const PATH_SETUP = '/pkg-teach/pages/plan-setup/plan-setup';
const PATH_BOARD = '/pkg-teach/pages/plan-board/plan-board';
const PATH_STU = '/pkg-teach/pages/plan-students/plan-students';
// 缩略预览只取前几节：卡片上要看的是「排得满不满、颜色分布均不均」，不是把整张表缩成一团
const PREVIEW_ROWS = 5;

function when(ts) {
  if (!ts) return '未生成';
  const diff = Date.now() - ts;
  if (diff < 6e4) return '刚刚';
  if (diff < 36e5) return Math.floor(diff / 6e4) + ' 分钟前';
  if (diff < 864e5) return Math.floor(diff / 36e5) + ' 小时前';
  const d = new Date(ts);
  return (d.getMonth() + 1) + '月' + d.getDate() + '日';
}

Page({
  data: {
    isFavorite: false,
    plans: [],
    stats: { plans: 0, teachers: 0, classes: 0, students: 0 },
    busy: '',        // 导入中的全局忙态（只影响顶部那个按钮）
    busyId: ''       // 逐张卡片的导出忙态，按模板 id 记
  },

  onLoad() { this.refresh(); },
  onShow() { this.refresh(); },
  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find((item) => item.id === TOOL_ID);
    if (!tool) return;
    this.setData({ isFavorite: storage.toggleFavorite(tool).added });
  },

  refresh() {
    this.refreshFavorite();
    const state = store.read();
    this.state = state;
    let students = 0;
    state.classes.forEach((c) => { students += c.students.length; });
    const rows = state.plans.map((p) => this.preview(p, state));
    this.setData({
      plans: rows,
      stats: { plans: rows.length, teachers: state.teachers.length, classes: state.classes.length, students: students }
    });
  },

  /* ---------- 卡片缩略预览：格子按科目身份色上色，与课表页、配置页同一套色板 ---------- */
  preview(p, state) {
    const days = engine.clampDays(p.days);
    const byId = {};
    (p.courses || []).forEach((c, i) => { byId[c.id] = { name: c.name, color: pal.safe(c.color, i), ink: pal.inkOf(pal.safe(c.color, i)) }; });
    const P = Math.min((p.periods || []).length, PREVIEW_ROWS);
    const grid = [];
    for (let i = 0; i < P; i++) {
      const line = [];
      for (let d = 0; d < days; d++) {
        const c = byId[(p.cells || {})[d + '-' + i]];
        // 空格不下发 background：靠 .pv-cell.gap 的类样式给弱底，inline 透明底会把它盖掉
        line.push(c ? { u: d, g: 0, nm: String(c.name || '').slice(0, 2), bg: c.color, fg: c.ink } : { u: d, g: 1 });
      }
      grid.push({ u: i, cells: line });
    }
    // 科目色标：按本周实际排到的节数从多到少排，一眼看出哪科主、哪科只有一节
    const cnt = {};
    Object.keys(p.cells || {}).forEach((k) => { const v = p.cells[k]; if (v) cnt[v] = (cnt[v] || 0) + 1; });
    const legend = (p.courses || []).map((c, i) => {
      const color = pal.safe(c.color, i);
      return { id: c.id, nm: c.name, n: cnt[c.id] || 0, bg: color, ink: pal.inkOf(color) };
    }).sort((a, b) => b.n - a.n).slice(0, 8);
    const cname = (state.classes.filter((c) => c.id === p.classId)[0] || {}).name || '';
    const fill = Object.keys(p.cells || {}).length;
    const total = days * (p.periods || []).length;
    return {
      id: p.id, name: p.name, temp: p.temp, locked: p.locked,
      className: cname, ruleName: RULE_NAMES[p.rule] || RULE_NAMES.spread,
      dLabel: days === 5 ? '周一至周五' : ('周' + '一二三四五六日'.charAt(days - 1)),
      pvNote: (p.periods || []).length > P ? ('前 ' + P + ' 节 / 共 ' + (p.periods || []).length + ' 节') : ('共 ' + P + ' 节'),
      fill: fill, total: total, percent: total ? Math.round(fill * 100 / total) : 0,
      meta: days + ' 天 · ' + (p.periods || []).length + ' 节',
      courses: (p.courses || []).length,
      grid: grid, legend: legend, empty: !fill,
      when: when(p.updatedAt)
    };
  },

  /* ---------- 顶部数字即入口 ---------- */
  openPlans() {
    if (!this.state.plans.length) { this.newPlan(); return; }
    this.openBoard({ currentTarget: { dataset: { id: this.state.plans[0].id } } });
  },
  // 老师档案是配置页第 3 区，带 sec=teachers 过去，配置页 onReady 会滚到那一带
  openTeachers() {
    if (!this.state.teachers.length && !this.state.plans.length) { wx.showToast({ title: '先新建一份课表，再录老师', icon: 'none' }); return; }
    const id = this.state.plans.length ? this.state.plans[0].id : '';
    wx.navigateTo({ url: PATH_SETUP + '?sec=teachers' + (id ? '&id=' + id : '') });
  },
  openClasses() {
    if (!this.state.classes.length) { wx.showToast({ title: '还没有班级，点「学生名单」新建', icon: 'none' }); return; }
    this.openStudents();
  },
  openStudents() { wx.navigateTo({ url: PATH_STU }); },

  /* ---------- 新建 / 临时试排 ---------- */
  newPlan() {
    wx.showModal({
      title: '新建课表',
      editable: true,
      placeholderText: '班级或用途，例如 高一(3)班',
      success: (res) => {
        if (!res.confirm) return;
        const name = String(res.content || '').trim() || '未命名课表';
        if (this.state.plans.length >= store.MAX_PLANS) { wx.showToast({ title: '模板已到 ' + store.MAX_PLANS + ' 份上限，先删掉不用的', icon: 'none' }); return; }
        const plan = store.createPlan(this.state, name);
        store.write(this.state);
        this.refresh();
        wx.navigateTo({ url: PATH_SETUP + '?id=' + plan.id });
      }
    });
  },
  // 临时课表：复制一份现有配置，换个生成规则重排，看完满意再「转正」
  tryTemp(e) {
    const id = e.currentTarget.dataset.id;
    const copy = store.clonePlan(this.state, id, (store.findPlan(this.state, id) || {}).name + ' 临时', true);
    if (!copy) return;
    if (copy.courses.length) {
      const g = engine.generate(copy);
      copy.cells = g.cells;
    }
    store.write(this.state);
    this.refresh();
    wx.showToast({ title: '已生成临时课表', icon: 'none' });
    wx.navigateTo({ url: PATH_BOARD + '?id=' + copy.id });
  },
  promote(e) {
    const id = e.currentTarget.dataset.id;
    const p = store.findPlan(this.state, id);
    if (!p) return;
    p.temp = false;
    p.name = p.name.replace(/\s*临时\s*$/, '').trim() || p.name;
    store.write(this.state);
    this.refresh();
    wx.showToast({ title: '已转正', icon: 'success' });
  },

  /* ---------- 跳转 ---------- */
  openSetup(e) { wx.navigateTo({ url: PATH_SETUP + '?id=' + e.currentTarget.dataset.id }); },
  openBoard(e) { wx.navigateTo({ url: PATH_BOARD + '?id=' + e.currentTarget.dataset.id }); },
  // 卡片整体可点，里面的小按钮需要靠 catchtap 拦住冒泡，否则一点「配置」连课表页也开了
  noop() {},

  /* ---------- 模板操作 ---------- */
  rename(e) {
    const id = e.currentTarget.dataset.id;
    const p = store.findPlan(this.state, id);
    if (!p) return;
    wx.showModal({
      title: '重命名', editable: true, placeholderText: p.name,
      success: (res) => {
        if (!res.confirm) return;
        const name = String(res.content || '').trim();
        if (!name) return;
        p.name = name;
        store.write(this.state);
        this.refresh();
      }
    });
  },
  duplicate(e) {
    const id = e.currentTarget.dataset.id;
    const copy = store.clonePlan(this.state, id);
    if (!copy) return;
    store.write(this.state);
    this.refresh();
    wx.showToast({ title: '已复制一份', icon: 'success' });
  },
  remove(e) {
    const id = e.currentTarget.dataset.id;
    const p = store.findPlan(this.state, id);
    if (!p) return;
    wx.showModal({
      title: '删除「' + p.name + '」',
      content: '只删这份课表模板，教师档案与学生名单保留。删除后无法恢复。',
      confirmText: '删除', confirmColor: '#B4453A',
      success: (res) => {
        if (!res.confirm) return;
        store.dropPlan(this.state, id);
        store.write(this.state);
        this.refresh();
      }
    });
  },

  /* ---------- 课表包：导出分享 / 导入拿来就用 ---------- */
  // busy 按模板 id 记：一份在导出时不要把整列表的卡片都变成「导出中…」
  exportPack(e) {
    const id = e.currentTarget.dataset.id;
    const p = store.findPlan(this.state, id);
    if (!p) return;
    if (!p.courses.length) { wx.showToast({ title: '这份课表还没有科目，先去配置', icon: 'none' }); return; }
    if (this.data.busyId) return;
    this.setData({ busyId: id });
    const name = pack.safeFileName(p.name) + '-课表包.json';
    file.shareText(name, pack.encodePack(pack.buildPack(this.state, p)), () => this.setData({ busyId: '' }));
  },
  exportText(e) {
    const id = e.currentTarget.dataset.id;
    const p = store.findPlan(this.state, id);
    if (!p) return;
    const text = pack.planToText(p, this.state);
    storage.copyAndFlash(text);
  },
  importPack() {
    if (this.data.busy) return;
    this.setData({ busy: 'import' });
    file.pickText(['json'], (err, res) => {
      // 不选也不能卡：所有分支（包括取消）都会回到这里一次，先把「导入中」收掉
      this.setData({ busy: '' });
      if (err) { wx.showToast({ title: err, icon: 'none', duration: 2600 }); return; }
      if (!res) return;
      const d = pack.decodePack(res.text);
      if (!d.ok) { wx.showToast({ title: d.msg, icon: 'none', duration: 2600 }); return; }
      const info = d.pack.plan || {};
      const kn = (info.courses || []).length;
      const sn = d.pack.klass ? (d.pack.klass.students || []).length : 0;
      wx.showModal({
        title: '导入「' + (info.name || '未命名') + '」',
        content: (info.periods || []).length + ' 个时段 · ' + kn + ' 门科目 · ' +
          (d.pack.teachers || []).length + ' 位老师' + (sn ? ' · ' + sn + ' 名学生' : '') +
          '。导入为本机新模板，不会覆盖你已有的课表。',
        confirmText: '导入',
        success: (r) => {
          if (!r.confirm) return;
          const out = store.importPack(this.state, d.pack);
          if (!out.ok) { wx.showToast({ title: out.msg, icon: 'none' }); return; }
          store.write(this.state);
          this.refresh();
          wx.showModal({
            title: out.msg,
            content: out.created ? '学生名单已一并建好（' + out.created + ' 人），可直接查看课表。' : '这份包里没有学生名单，课表可以照常使用。',
            confirmText: '看课表', cancelText: '留在列表',
            success: (r2) => { if (r2.confirm) wx.navigateTo({ url: PATH_BOARD + '?id=' + out.plan.id }); }
          });
        }
      });
    });
  },

  onShareAppMessage() {
    return { title: '课程表生成工具：配好权重一键生成，拖拽微调后锁定', path: '/pkg-teach/pages/plan-list/plan-list' };
  }
});
