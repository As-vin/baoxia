// 课程表生成工具 · 学生名单页：本机按班级维护名单，课表卡片的「班级人数 / 男女生」从这里取数。
// 录入口只有两种：手输一格、或用 CSV 批量导入（表头能认常见别名，如「名次/排名」都会归到「班内位次」）。
// CSV 的写法不靠「下载一个空模板」来讲，而是就地展开一份带示例行的范例并可一键复制，填完直接从微信导入。
// 合规口径：列表与导出都不显示成绩排名，位次只作为本机自用的可选字段；家长联系方式只存本机、只在主动分享时导出。
const store = require('../../utils/plan-store');
const pack = require('../../utils/plan-pack');
const file = require('../../utils/plan-file');
const storage = require('../../../utils/storage');

const TOOL_ID = 'class-plan';
const NUM_FIELDS = ['age', 'score', 'rank'];

function num(v) { const n = parseInt(v, 10); return isNaN(n) ? -1 : n; }
function stats(list) {
  let boy = 0, girl = 0, mon = 0, sum = 0, cnt = 0, max = -1, min = -1;
  list.forEach((s) => {
    if (s.sex === '男') boy++; else if (s.sex === '女') girl++;
    if (s.monitor) mon++;
    if (s.score >= 0) { cnt++; sum += s.score; if (max < 0 || s.score > max) max = s.score; if (min < 0 || s.score < min) min = s.score; }
  });
  return {
    total: list.length, boy: boy, girl: girl, mon: mon, scored: cnt,
    avg: cnt ? Math.round(sum / cnt * 10) / 10 : 0,
    range: cnt ? max + ' / ' + min : ''
  };
}

Page({
  data: {
    isFavorite: false,
    classNames: [], classIndex: -1, cls: null, clsNums: [],
    st: { total: 0, boy: 0, girl: 0, mon: 0, scored: 0, avg: 0, range: '' },
    kw: '', rows: [], all: 0,
    form: null, editing: false, sheetH: 340,
    example: false, exampleText: '',
    busy: ''
  },

  onLoad(query) {
    this.state = store.read();
    this._cur = (query && query.id) || '';
    // 抽屉里的 scroll-view 高度必须给实测 px，靠 max-height 推导在部分机型上会算成 0 高
    let wh = 667;
    try { wh = (wx.getWindowInfo() || wx.getSystemInfoSync()).windowHeight || 667; } catch (e) {}
    this.setData({ sheetH: Math.floor(wh * 0.56) });
    this.refresh();
  },
  onShow() { this.refresh(); },
  onUnload() { store.write(this.state); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find((t) => t.id === TOOL_ID);
    if (!tool) return;
    this.setData({ isFavorite: storage.toggleFavorite(tool).added });
  },

  /* ---------- 班级与列表 ---------- */

  refresh() {
    this.refreshFavorite();
    const classes = this.state.classes;
    const names = classes.map((c) => c.name);
    let i = classes.map((c) => c.id).indexOf(this._cur);
    if (i < 0) i = names.length ? 0 : -1;
    this._cur = i >= 0 ? classes[i].id : '';
    // 班名后面直接跟人数：多班时可以一眼看出哪个班还没录人
    this.setData({ classNames: names, classIndex: i, clsNums: classes.map((c) => c.students.length) });
    this.paint();
  },

  paint() {
    const klass = this._cur ? store.findClass(this.state, this._cur) : null;
    const kw = String(this.data.kw || '').trim();
    const list = klass ? klass.students : [];
    const rows = list.filter((s) => !kw || s.name.indexOf(kw) >= 0 || String(s.seat || '').indexOf(kw) >= 0).map((s) => ({
      id: s.id, name: s.name,
      line: [s.sex || '未填', s.age ? s.age + ' 岁' : '', s.seat ? '座位 ' + s.seat : ''].filter((x) => x).join(' · '),
      score: s.score >= 0 ? s.score : '—',
      mon: s.monitor ? (s.post || '班干部') : '',
      parent: s.parent || '',
      note: s.note || ''
    }));
    this.setData({
      cls: klass ? { id: klass.id, name: klass.name, grade: klass.grade } : null,
      rows: rows, all: list.length,
      st: klass ? stats(list) : { total: 0, boy: 0, girl: 0, mon: 0, scored: 0, avg: 0, range: '' }
    });
  },

  // 点班级 chip 切班（旧版是 picker 从下拉里选，班级名一长就被裁掉，看着像只有一个班）
  pickClass(e) {
    const ds = e.currentTarget.dataset;
    const i = ds.i === undefined || ds.i === '' ? Number(e.detail.value) : Number(ds.i);
    const klass = this.state.classes[i];
    if (!klass || i === this.data.classIndex) return;
    this._cur = klass.id;
    this.setData({ classIndex: i, kw: '' });
    this.paint();
  },

  newClass() {
    if (this.state.classes.length >= 40) { this.tip('本机班级已到 40 个上限'); return; }
    wx.showModal({
      title: '新建班级', editable: true, placeholderText: '例如 初一(3)班',
      success: (res) => {
        if (!res.confirm) return;
        const name = String(res.content || '').trim();
        if (!name) return;
        if (this.state.classes.some((c) => c.name === name)) { this.tip('已经有同名班级了'); return; }
        const c = store.addClass(this.state, { name: name });
        store.write(this.state);
        this._cur = c.id;
        this.refresh();
        this.tip('已建「' + name + '」，可以直接录名单');
      }
    });
  },
  renameClass() {
    const klass = this.cur();
    if (!klass) return;
    wx.showModal({
      title: '重命名班级', editable: true, placeholderText: klass.name,
      success: (res) => {
        if (!res.confirm) return;
        const name = String(res.content || '').trim();
        if (!name) return;
        klass.name = name;
        store.write(this.state);
        this.refresh();
      }
    });
  },
  dropClass() {
    const klass = this.cur();
    if (!klass) return;
    wx.showModal({
      title: '删除「' + klass.name + '」',
      content: '会一并删掉这个班的 ' + klass.students.length + ' 条名单。已生成的课表模板保留，只是不再关联班级。',
      confirmText: '删除', confirmColor: '#B4453A',
      success: (res) => {
        if (!res.confirm) return;
        store.dropClass(this.state, klass.id);
        store.write(this.state);
        this._cur = '';
        this.refresh();
      }
    });
  },
  cur() { return this._cur ? store.findClass(this.state, this._cur) : null; },
  onKeyword(e) { this.setData({ kw: e.detail.value }, () => this.paint()); },

  /* ---------- 单个学生增删改 ---------- */

  addStu() {
    const klass = this.cur();
    if (!klass) { this.tip('先建一个班级'); return; }
    if (klass.students.length >= store.MAX_STUDENTS) { this.tip('单班名单上限 ' + store.MAX_STUDENTS + ' 人'); return; }
    this.openForm(store.newStudent(this.state, { name: '' }));
  },
  editStu(e) {
    const klass = this.cur();
    if (!klass) return;
    const s = klass.students.filter((x) => x.id === e.currentTarget.dataset.id)[0];
    if (s) this.openForm(s, true);
  },
  openForm(s, editing) {
    this.setData({
      editing: !!editing,
      form: {
        id: s.id, name: s.name, sex: s.sex || '', age: s.age || '', seat: s.seat || '',
        score: s.score >= 0 ? s.score : '', rank: s.rank || '',
        monitor: !!s.monitor, post: s.post || '', parent: s.parent || '', note: s.note || ''
      }
    });
  },
  closeForm() { this.setData({ form: null }); },
  onForm(e) {
    const f = e.currentTarget.dataset.f;
    this.setData({ ['form.' + f]: NUM_FIELDS.indexOf(f) >= 0 ? num(e.detail.value) : e.detail.value });
  },
  setSex(e) {
    const v = e.currentTarget.dataset.v;
    this.setData({ 'form.sex': this.data.form.sex === v ? '' : v });
  },
  setMonitor(e) {
    const on = e.currentTarget.dataset.v === '1';
    this.setData({ 'form.monitor': on, 'form.post': on ? this.data.form.post : '' });
  },
  saveForm() {
    const klass = this.cur();
    const f = this.data.form;
    if (!klass || !f) return;
    const name = String(f.name || '').trim();
    if (!name) { this.tip('姓名不能空'); return; }
    const data = {
      id: f.id, name: name, sex: f.sex, age: f.age, seat: String(f.seat || '').trim(),
      score: f.score === '' ? -1 : f.score, rank: f.rank, monitor: f.monitor,
      post: String(f.post || '').trim(), parent: String(f.parent || '').trim(), note: String(f.note || '').trim()
    };
    const i = klass.students.map((s) => s.id).indexOf(f.id);
    if (i >= 0) klass.students[i] = store.normStudent(data);
    else klass.students.push(store.normStudent(data));
    store.write(this.state);
    this.setData({ form: null });
    this.paint();
  },
  delStu() {
    const klass = this.cur();
    const f = this.data.form;
    if (!klass || !f) return;
    const i = klass.students.map((s) => s.id).indexOf(f.id);
    if (i >= 0) klass.students.splice(i, 1);
    store.write(this.state);
    this.setData({ form: null });
    this.paint();
    this.tip('已删除');
  },
  copyParent() {
    const f = this.data.form;
    if (f && f.parent) storage.copyAndFlash(String(f.parent));
  },

  /* ---------- CSV：写法范例 / 导入 / 导出 ---------- */

  exportCsv() {
    const klass = this.cur();
    if (!klass || !klass.students.length) { this.tip('这个班还没有名单'); return; }
    if (this.data.busy) return;
    this.setData({ busy: 'export' });
    file.shareText(pack.safeFileName(klass.name) + '-学生名单.csv', pack.studentsToCsv(klass.students), () => this.setData({ busy: '' }));
  },
  // 范例就地展开：拿一份带两行示例的真实 CSV 给老师看列名，比“下载模板”直接得多
  toggleExample() {
    const on = !this.data.example;
    this.setData({ example: on, exampleText: on ? pack.templateCsv().replace(/^\ufeff/, '').replace(/\r\n/g, '\n') : this.data.exampleText });
  },
  copyExample() {
    const text = pack.templateCsv().replace(/^\ufeff/, '');
    wx.setClipboardData({ data: text, success: () => this.tip('范例已复制，粘到表格里填完名字再导入') });
  },
  importCsv(e) {
    const mode = e.currentTarget.dataset.mode;      // replace 覆盖本机名单 / append 追加到末尾
    const klass = this.cur();
    if (!klass) { this.tip('先建一个班级'); return; }
    if (this.data.busy) return;
    this.setData({ busy: 'import' });
    file.pickText(['csv', 'txt'], (err, res) => {
      // plan-file 的所有分支都会回调（包括“选了又不选”），这里必须先把忙态收掉；
      // res 为空且 err 也为空 = 用户自己取消了，静默恢复按钮就行，不能拿 res.text 去解
      this.setData({ busy: '' });
      if (err) { this.tip(err); return; }
      if (!res) return;
      // studentsFromCsv 返回的是 { students, skipped, header }，有效行与空姓名的行要分开报，
      // 否则「表头认不出」和「整列都是空姓名」这两种失败会看着一模一样。
      const out = pack.studentsFromCsv(res.text);
      const list = out.students;
      if (!list.length) {
        this.tip(out.header ? '表头认出来了，但没有一行填了姓名' : '没读到有效行，表头需要包含「姓名」');
        return;
      }
      const left = store.MAX_STUDENTS - (mode === 'append' ? klass.students.length : 0);
      if (left <= 0) { this.tip('名单已到 ' + store.MAX_STUDENTS + ' 人上限'); return; }
      const take = list.slice(0, left);
      const msg = '识别到 ' + list.length + ' 行' + (out.skipped ? '，另有 ' + out.skipped + ' 行没有姓名被跳过' : '') +
        (take.length < list.length ? '，本次只放得下 ' + take.length + ' 行' : '') +
        '。' + (mode === 'append' ? '追加到现有 ' + klass.students.length + ' 人后面。' : '覆盖当前 ' + klass.students.length + ' 人，覆盖后不可恢复。');
      wx.showModal({
        title: (mode === 'append' ? '追加' : '替换') + '导入名单', content: msg, confirmText: '导入',
        success: (r) => {
          if (!r.confirm) return;
          if (mode === 'append') {
            take.forEach((s) => klass.students.push(store.normStudent(Object.assign({}, s, { id: store.nextId(this.state, 's') }))));
            store.write(this.state);
          } else {
            store.setStudents(this.state, klass.id, take);
            store.write(this.state);
          }
          this.paint();
          this.tip('已导入 ' + take.length + ' 人');
        }
      });
    });
  },

  tip(msg) { if (msg) wx.showToast({ title: msg, icon: 'none', duration: 2000 }); },
  noop() {},

  onShareAppMessage() {
    return { title: '课程表生成工具：名单一次录入，全班课表拿来就用', path: '/pkg-teach/pages/plan-list/plan-list' };
  }
});
