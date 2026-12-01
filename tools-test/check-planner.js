// 课程表生成工具回归：排课引擎口径、本机存储层、课表包与 CSV 编解码、四页接线，一次跑清。
// 为什么脚本化：这个工具的正确性全在「约束有没有被算错」与「文件通道能不能收尾」上——权重折算差一节、
// 删一节时段后禁排键错位、导入选了又不选把按钮卡在「导入中」、课表格子没下发颜色，页面上都不报错，
// 但发给同事的课表就废了。跑法：node tools-test/check-planner.js
let errs = 0;
function ok(cond, msg) { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) errs++; }

const fs = require('fs');
const path = require('path');

/* ---------- 小程序运行时替身 ---------- */
const MEM = {};
let toasts = [], modals = [], shares = [], clips = [], jumps = [], fileText = '', rects = [], rectMap = {}, confirm = true;
let files = [];                                  // writeFileSync 落盘记录（分享必须与写文件同栈）
global.__confirm = true;
Object.defineProperty(global, '__fileText', { set(v) { fileText = v; }, get() { return fileText; } });
Object.defineProperty(global, '__rects', { set(v) { rects = v; }, get() { return rects; } });
Object.defineProperty(global, '__rects2', { set(v) { rectMap = v; }, get() { return rectMap; } });
function mkQuery() {
  const reqs = [];
  const q = {
    select(sel) { reqs.push({ sel: sel, all: false }); return q; },
    selectAll(sel) { reqs.push({ sel: sel, all: true }); return q; },
    boundingClientRect(cb) { reqs[reqs.length - 1].cb = cb; return q; },
    exec(cb) {
      const out = reqs.map((r) => (r.all ? rects : (rectMap[r.sel] || null)));
      reqs.forEach((r, i) => { if (r.cb) r.cb(out[i]); });
      if (cb) cb(out);
    }
  };
  return q;
}
global.wx = {
  env: { USER_DATA_PATH: 'wxfile://usr' },
  getStorageSync(k) { return MEM[k] === undefined ? '' : MEM[k]; },
  setStorageSync(k, v) { MEM[k] = v; },
  removeStorageSync(k) { delete MEM[k]; },
  showToast(o) { toasts.push(o.title); },
  showLoading() {}, hideLoading() {},
  showModal(o) {
    modals.push({ title: o.title, content: o.content, confirmText: o.confirmText });
    // editable 弹输入框（新建模板 / 新建班级）要能回文字，否则页面永远拿不到名字
    if (o.success) o.success({ confirm: global.__confirm, content: global.__modalContent || '' });
  },
  setClipboardData(o) { clips.push(o.data); if (o.success) o.success(); },
  vibrateShort() {}, makePhoneCall() {},
  navigateTo(o) { jumps.push(o.url); }, redirectTo(o) { jumps.push(o.url); }, navigateBack() {},
  pageScrollTo() {},
  getWindowInfo() { return { windowWidth: 375, windowHeight: 700 }; },
  getSystemInfoSync() { return { windowWidth: 375, windowHeight: 700 }; },
  createSelectorQuery: mkQuery,
  chooseMedia(o) { if (o.success) o.success({ tempFiles: [{ tempFilePath: 'tmp://a.jpg' }] }); },
  // 选了又不选（cancel）是最容易漏的一条分支：页面必须从「导入中」里出来
  chooseMessageFile(o) {
    if (global.__pickCancel) { o.fail({ errMsg: 'chooseMessageFile:fail cancel' }); return; }
    if (global.__pickNone) { o.success({ tempFiles: [] }); return; }
    if (global.__pickBig) { o.success({ tempFiles: [{ path: 'wxfile://chat/big.csv', size: 3 * 1024 * 1024, name: 'big.csv' }] }); return; }
    if (global.__pickReadFail) { global.__readFail = true; o.success({ tempFiles: [{ path: 'wxfile://chat/x.csv', size: 100, name: 'x.csv' }] }); return; }
    o.success({ tempFiles: [{ path: 'wxfile://chat/box.csv', size: 1024, name: 'box.csv' }] });
  },
  shareFileMessage(o) {
    if (global.__shareFail) { o.fail({ errMsg: global.__shareFail }); return; }
    shares.push(o.fileName); if (o.success) o.success();
  },
  getFileSystemManager() {
    return {
      writeFile(o) { if (o.data === undefined) o.fail({ errMsg: 'writeFile:fail empty' }); else if (o.success) o.success({ filePath: o.filePath }); },
      // 同步写：分享必须紧跟在同一个调用栈里，所以测试也得能装同步接口
      writeFileSync(p, data, enc) {
        if (global.__writeFail) throw new Error('writeFile:fail disk full');
        if (data === undefined) throw new Error('writeFile:fail empty');
        files.push({ path: p, data: data });
        return p;
      },
      readFile(o) {
        if (global.__readFail) { global.__readFail = false; o.fail({ errMsg: 'readFile:fail permission denied' }); return; }
        if (o.success) o.success({ data: fileText });
      },
      saveFile(o) { if (o.success) o.success({ savedFilePath: 'wxfile://save/a.jpg' }); }
    };
  }
};
global.Page = function (cfg) { global.__pageCfg = cfg; };
// 生成与重排都是「showLoading + 下一帧再算」，测试里不真等：把 setTimeout 截下来手动放行
const TIMERS = [];
global.setTimeout = function (fn) { TIMERS.push(fn); return TIMERS.length; };
function runTimers() { const list = TIMERS.splice(0, TIMERS.length); list.forEach((f) => f()); return list.length; }

/* ---------- 页面挂载器：与 check-schedule-gen 同一口径，支持 setData 路径写法 ---------- */
function setPath(data, key, val) {
  const parts = String(key).replace(/\[(\d+)\]/g, '.$1').split('.');
  let cur = data;
  for (let i = 0; i < parts.length - 1; i++) { if (cur[parts[i]] == null) cur[parts[i]] = {}; cur = cur[parts[i]]; }
  cur[parts[parts.length - 1]] = val;
}
function mount(rel) {
  global.__pageCfg = null;
  require(path.join(__dirname, '..', rel));
  const cfg = global.__pageCfg;
  const p = Object.create(null);
  Object.keys(cfg).forEach((k) => { if (k !== 'data') p[k] = cfg[k]; });
  p.data = JSON.parse(JSON.stringify(cfg.data || {}));
  p.setData = function (patch, cb) { Object.keys(patch).forEach((k) => setPath(p.data, k, patch[k])); if (cb) cb(); };
  return p;
}
function tap(dataset, detail) { return { currentTarget: { dataset: dataset || {} }, detail: detail || {} }; }
function touch(x, y) { return { touches: [{ clientX: x, clientY: y }], changedTouches: [{ clientX: x, clientY: y }] }; }
function rnd(seed) { let s = seed; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; }

const tools = require('../data/tools');
const app = require('../app.json');
const icons = require('../config/icon-config');
const sp = require('../utils/school-periods');
const E = require('../pkg-teach/utils/plan-engine');
const store = require('../pkg-teach/utils/plan-store');
const pack = require('../pkg-teach/utils/plan-pack');

/* ---------- 0. 目录、分包与引用边界 ---------- */
const tool = tools.filter((t) => t.id === 'class-plan')[0];
ok(!!tool && tool.name === '课程表生成工具', '目录条目已改名为「课程表生成工具」');
ok(!!tool && tool.categoryId === 'life' && tool.path === 'pkg-teach/pages/plan-list/plan-list', '课程表生成工具登记为生活办公条目，入口在 pkg-teach 分包');
ok(fs.readFileSync('pkg-teach/pages/plan-list/plan-list.json', 'utf8').indexOf('课程表生成工具') >= 0, '列表页导航标题同步改名');
ok(!!tool && tool.tags.length >= 3 && !!icons['class-plan'], '目录条目带搜索词与图标');
const sub = (app.subPackages || []).filter((s) => s.root === 'pkg-teach')[0];
ok(!!sub && ['plan-list', 'plan-setup', 'plan-board', 'plan-students'].every((id) => sub.pages.indexOf('pages/' + id + '/' + id) >= 0), 'app.json 分包注册四页');
['plan-list', 'plan-setup', 'plan-board', 'plan-students'].forEach((id) => {
  ['js', 'wxml', 'wxss', 'json'].forEach((ext) => ok(fs.existsSync('pkg-teach/pages/' + id + '/' + id + '.' + ext), id + '.' + ext + ' 四件套齐'));
});
['plan-list', 'plan-setup', 'plan-board', 'plan-students'].forEach((id) => {
  ok(!tools.some((t) => t.id === id), id + ' 不重复占首页条目（只有列表页是入口）');
});
// 分包之间不得互相 require（微信硬规则），只允许引主包 utils 或本包文件
const pkgJs = [];
(function walk(dir) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { walk(p); return; }
    if (/\.js$/.test(e.name)) pkgJs.push(p);
  });
})(path.join(__dirname, '..', 'pkg-teach'));
const cross = pkgJs.filter((f) => /require\('[^']*pkg-[a-z0-9-]+\//.test(fs.readFileSync(f, 'utf8')));
ok(cross.length === 0, 'pkg-teach 无跨分包引用（' + (cross[0] || '干净') + '）');
ok(!/wx\.setStorageSync|removeStorage/.test(pkgJs.map((f) => fs.readFileSync(f, 'utf8')).join('')), '页面与包内模块不自行拼 storage，统一走 utils/storage');

/* ---------- 1. 作息节次单一来源（schedule-gen 与课表共用） ---------- */
ok(sp.STAGES.length === 5 && sp.PERIOD_STAGES.length === 4 && !sp.PERIOD_STAGES.some((s) => s.key === 'kindergarten'), '学段 5 档，可载入作息 4 档（幼儿园不分节不列入）');
const school = sp.classPeriods('school');
ok(school.length >= 5 && school[0].label === '早读', '学校通用作息首节是早读（实际 ' + school.length + ' 节）');
ok(school.slice(1).every((x, i) => x.label === '第' + (i + 1) + '节'), '后续按第 N 节命名（实际 ' + school[1].label + '）');
ok(school.every((x) => /^\d{2}:\d{2}$/.test(x.start) && /^\d{2}:\d{2}$/.test(x.end)), '起止时间都是 HH:MM');
ok(school.every((x) => { const d = sp.toMin(x.end) - sp.toMin(x.start); return d > 0 && d <= 90; }), '单节时长不超 90 分钟（早读/晚自习封顶，普通 60）');
const junior = sp.classPeriods('junior');
const senior = sp.classPeriods('senior');
ok(junior.length > school.length && junior.some((x) => x.label === '第6节'), '初中作息比通用多一节课（' + junior.length + ' 节）');
ok(senior.some((x) => /晚自习/.test(x.label)) && senior.length > junior.length, '高中作息把晚自习也当成可排课节次（' + senior.length + ' 节）');
ok(sp.classPeriods('kindergarten').length === 0, '幼儿园作息不产节次');
const sgSrc = fs.readFileSync('pages/tools/schedule-gen/schedule-gen.js', 'utf8');
ok(/require\('\.\.\/\.\.\/\.\.\/utils\/school-periods'\)/.test(sgSrc), 'schedule-gen 的作息模板改引同一条数据来源');
ok(sp.toText(sp.toMin('08:30') + 45) === '09:15', '分钟换算往返');

/* ---------- 2. 权重折算名额 ---------- */
const P = junior.length, DAYS = 5, SLOTS = P * DAYS;
function course(name, o) {
  // dayMax 默认 3：主科一天三节是常见量级，低于它会把下面的权重用例拖进「约束本来就不兼容」
  return Object.assign({ id: 'k' + name, name: name, color: '#2E5478', weight: 3, dayMin: 0, dayMax: 3, weekMin: 0, weekMax: 0, forbid: [] }, o || {});
}
const cs = [course('语文', { weight: 5 }), course('数学', { weight: 5 }), course('英语', { weight: 4 }), course('体育', { weight: 1, dayMax: 1 }), course('班会', { weight: 1, weekMax: 1 })];
let a = E.allocate(cs, SLOTS, DAYS);
const sumOf = (x) => Object.keys(x.need).reduce((s, k) => s + x.need[k], 0);
ok(sumOf(a) === SLOTS && !a.note, '权重名额合计刚好占满 ' + SLOTS + ' 格（实占 ' + sumOf(a) + '，note: ' + a.note + '）');
ok(a.need['k语文'] >= a.need['k体育'], '权重高的科目分到的节数不少于权重低的');
a = E.allocate([course('数学', { weekMin: 8 }), course('语文', { weekMin: 6 })], 20, 5);
ok(a.need['k数学'] >= 8 && a.need['k语文'] >= 6, '每周下限先兜住再按权重分剩余');
a = E.allocate([course('体育', { dayMin: 1 }), course('语文', {})], 20, 5);
ok(a.need['k体育'] >= 5, '每天不少于 1 节折算成每周 ≥ 5 节（实际 ' + a.need['k体育'] + '）');
a = E.allocate([course('A', { weekMax: 2 }), course('B', { weekMax: 2 })], 20, 5);
ok(/空课时段/.test(a.note) && a.need['kA'] + a.need['kB'] === 4, '全设上限时空位如实说明（note: ' + a.note + '）');
a = E.allocate([course('A', { weekMin: 20 }), course('B', { weekMin: 20 })], 20, 5);
ok(/超过可用/.test(a.note) && a.need['kA'] + a.need['kB'] === 20, '下限本身就排不下时按比例压缩并给结论');

/* ---------- 3. 生成：硬约束、可复现、失败也给最接近版 ---------- */
function plan(o) {
  return Object.assign({ id: 'p1', name: '初三(1)班', days: DAYS, periods: junior.map((x) => ({ label: x.label, start: x.start, end: x.end })), courses: cs, cells: {}, rule: 'spread', locked: false, temp: false }, o || {});
}
const g1 = E.generate(plan({}), rnd(7));
const g2 = E.generate(plan({}), rnd(7));
ok(JSON.stringify(g1.cells) === JSON.stringify(g2.cells), '同一随机序列生成结果可复现');
ok(Object.keys(g1.cells).length === SLOTS, '排满 ' + SLOTS + ' 格（实际 ' + Object.keys(g1.cells).length + '）');
['random', 'spread', 'tight'].forEach((rule) => {
  const out = E.generate(plan({ rule: rule }), rnd(21));
  const bad = out.issues.filter((x) => x.type === 'forbid' || x.type === 'dayMax');
  ok(bad.length === 0, rule + ' 规则下禁排与每天上限都没被破（违规 ' + bad.length + '）');
});
const noSport = E.generate(plan({ courses: [course('体育', { forbid: ['0'] }), course('语文', { weight: 9 })] }), rnd(3));
ok(!noSport.issues.some((x) => x.type === 'forbid'), '整节禁排键「0」让所有天的第一节都不排体育');
const dayMaxOk = E.generate(plan({ courses: [course('数学', { weight: 1, dayMax: 1 }), course('语文', { weight: 4 }), course('英语', { weight: 3 })] }), rnd(5));
const mathPerDay = {};
Object.keys(dayMaxOk.cells).forEach((k) => {
  const s = E.parseKey(k);
  if (dayMaxOk.cells[k] === 'k数学') mathPerDay[s.d] = (mathPerDay[s.d] || 0) + 1;
});
ok(!dayMaxOk.issues.some((x) => x.type === 'dayMax') && Object.keys(mathPerDay).every((d) => mathPerDay[d] === 1), '每天上限 1 节被硬住（违规 ' + dayMaxOk.issues.filter((x) => x.type === 'dayMax').length + '）');
const over = E.generate(plan({ courses: [course('数学', { weight: 9, dayMax: 1 }), course('语文', { weight: 1 })] }), rnd(6));
const overMath = Object.keys(over.cells).filter((k) => over.cells[k] === 'k数学').length;
ok(overMath <= DAYS && !over.issues.some((x) => x.type === 'dayMax'), '每天上限 1 节不会被权重推成一周五六节（实排 ' + overMath + ' 节）');
const overAlloc = E.allocate([course('数学', { weight: 9, dayMax: 1 }), course('语文', { weight: 1 })], SLOTS, DAYS);
ok(/空课时段/.test(overAlloc.note), '上限卡住名额时如实说明会空几格（' + overAlloc.note + '）');
ok(Object.keys(over.cells).length === sumOf(overAlloc), '排出的格数正好等于折算后的名额合计，不会凭空多一排');
const tight = E.generate(plan({ rule: 'tight', courses: [course('数学', { weight: 3, dayMin: 1 }), course('体育', { weight: 1, dayMin: 1 })] }), rnd(9));
ok(!tight.issues.some((x) => x.type === 'dayMin'), '保下限优先规则把「每天不少于」填满');
const impossible = E.generate(plan({ courses: [course('数学', { weekMin: 60 })] }), rnd(11));
ok(Object.keys(impossible.cells).length > 0 && impossible.issues.length > 0, '不可行配置也出课表并逐条说明差在哪（不报「生成失败」）');
const v = E.validate(plan({}), g1.cells);
ok(v.stats.length === cs.length && v.stats.every((s) => s.week > 0), 'stats 每科都有节数口径');
const hole = Object.assign({}, g1.cells);
delete hole[Object.keys(hole)[3]];
hole['0-0'] = 'k科目已被删';
const gv = E.validate(plan({}), hole);
ok(gv.issues.some((x) => x.type === 'ghost') && gv.issues.some((x) => x.type === 'empty'), 'validate 认得出幽灵课与空格');
// 拖拽交换：换两格、拖进空格等于移动、换回原样
const base = { '0-0': 'kA', '1-2': 'kB' };
const sw = E.swap(base, '0-0', '1-2');
ok(sw['0-0'] === 'kB' && sw['1-2'] === 'kA' && base['0-0'] === 'kA', '两格有课时互换且不改原对象');
const mv = E.swap(base, '0-0', '3-3');
ok(!mv['0-0'] && mv['3-3'] === 'kA', '拖到空格即移课，原位空出来');
ok(JSON.stringify(E.swap(E.swap(base, '0-0', '1-2'), '1-2', '0-0')) === JSON.stringify(base), '连换两次回到原样');
// 跨班撞课：单班永远不撞，两位老师同节出现在两个班才算
const one = plan({ id: 'pa', name: '初三(1)班' });
one.cells = g1.cells;
ok(E.crossClash([one], []).length === 0, '只有一张表时不存在跨班撞课');
const b2 = plan({ id: 'pb', name: '初三(2)班', courses: [course('数学', { teacherId: 't1', weight: 6 }), course('语文', { teacherId: 't2', weight: 4 })] });
const a2 = plan({ id: 'pa2', name: '初三(1)班', courses: [course('数学', { teacherId: 't1', weight: 6 }), course('语文', { teacherId: 't2', weight: 4 })] });
a2.cells = E.generate(a2, rnd(4)).cells;
b2.cells = E.generate(b2, rnd(4)).cells;
const clash = E.crossClash([a2, b2], [{ id: 't1', name: '王老师' }, { id: 't2', name: '李老师' }]);
ok(clash.some((x) => /王老师 在 /.test(x.text)), '同老师两班同节被点名（' + clash.length + ' 条）');
ok(clash.every((x) => x.planNames.length >= 2), '撞课记录带上两个班名');

/* ---------- 4. 本机存储层 ---------- */
const CK = require('../config/app-config').storageKeys.toolCachePrefix + 'class-plan';
let st = store.read();
ok(st.plans.length === 0 && st.teachers.length === 0, '首次读取为空态');
const p1 = store.createPlan(st, '高一(3)班');
ok(p1.days === 5 && p1.periods.length === school.length && p1.rule === 'spread', '新建模板默认 5 天 + 学校通用节次 + 均衡分散');
p1.courses = [store.normCourse(course('语文', {})), store.normCourse(course('数学', {}))];
p1.cells = { '0-0': p1.courses[0].id, '9-9': p1.courses[1].id, '0-1': 'k幽灵' };
store.write(st);
const st2 = store.read();
const p2 = store.findPlan(st2, p1.id);
ok(Object.keys(p2.cells).length === 1 && p2.cells['0-0'], '越界格与幽灵课在读取时被丢掉（剩 ' + Object.keys(p2.cells).length + ' 格）');
store.addTeacher(st2, { name: '王老师', subject: '数学', phone: '13800000000' });
st2.plans[0].courses[0].teacherId = st2.teachers[0].id;
store.dropTeacher(st2, st2.teachers[0].id);
ok(st2.plans[0].courses[0].teacherId === '', '删老师时级联清掉任课归属');
const klass = store.addClass(st2, { name: '高一(3)班' });
st2.plans[0].classId = klass.id;
store.dropClass(st2, klass.id);
ok(st2.plans[0].classId === '', '删班级时级联解绑课表');
ok(store.setStudents(st2, store.addClass(st2, { name: 'X 班' }).id, [{ name: '张三' }, { name: '' }]) === 1, '名单写入自动补 id 并剔掉无姓名行');
// 课表包导入：同名复用、重名加序号、从不覆盖、老师 id 重映射
const st3 = store.read();
const srcPlan = plan({ name: '初二(2)班', classId: '' });
srcPlan.courses = [store.normCourse(course('数学', { teacherId: 't1' })), store.normCourse(course('语文', { teacherId: 't9' }))];
srcPlan.cells = E.generate(srcPlan, rnd(6)).cells;
const PACK = { type: pack.PACK_TYPE, v: pack.PACK_VERSION, plan: srcPlan, teachers: [{ id: 't1', name: '赵老师', subject: '数学', phone: '139' }], klass: { name: '初二(2)班', students: [{ name: '小明', sex: '男' }] } };
const first = store.importPack(st3, PACK);
ok(first.ok && st3.plans.length === 2 && st3.teachers.length === 1, '导入建出课表与老师（本机已有 ' + (st3.plans.length - 1) + ' 份）');
const mapped = first.plan.courses.filter((c) => c.name === '数学')[0];
ok(mapped.teacherId === st3.teachers[0].id && first.plan.courses.filter((c) => c.name === '语文')[0].teacherId === '', '包内老师 id 重映射到本机，找不到的清空');
const second = store.importPack(st3, PACK);
ok(second.plan.name === '初二(2)班 2' && st3.teachers.length === 1 && st3.classes.length === 1, '重复导入加序号、老师与班级复用（' + second.plan.name + '）');
ok(st3.plans.length === 3 && st3.plans.filter((x) => x.name === '初二(2)班').length === 1 && Object.keys(second.plan.cells).length > 0, '导入只新增模板，不覆盖用户已有的表');
const reSeq = store.normalize(Object.assign({}, st3, { seq: 1 }));
ok(reSeq.seq > 1, 'seq 被抬到已用序号之上，导入不会撞 id');

/* ---------- 5. 课表包与 CSV ---------- */
ok(pack.STU_HEADER.indexOf('班内位次') >= 0 && pack.STU_HEADER.indexOf('排名') < 0, '名单表头用「班内位次」替代排名（合规口径）');
const stu = [{ name: '张三,家', sex: '男', age: 14, seat: '3排2号', score: 88.5, rank: 2, monitor: true, post: '班长', parent: '13800000000', note: '近视' }, { name: '李四', sex: '女', score: '' }];
const csv = pack.studentsToCsv(stu);
const back = pack.studentsFromCsv(csv).students;
ok(back.length === 2 && back[0].name === '张三,家' && back[0].score === 89, 'CSV 往返保住带逗号姓名与四舍五入成绩（' + back.length + ' 行）');
ok(back[0].monitor && back[0].post === '班长' && back[1].sex === '女' && back[1].score === -1, '班干部/职务/性别/未填成绩口径正确');
const alias = pack.studentsFromCsv('\ufeff学生姓名,名次,家长电话,分数\n王五,3,13900001111,95\n').students;
ok(alias.length === 1 && alias[0].name === '王五' && alias[0].rank === 3 && alias[0].parent === '13900001111' && alias[0].score === 95, '别名表头与 BOM 都能认（名次→位次）');
const mfx = pack.studentsFromCsv('姓名,性别,成绩\n赵六,M,60\n孙七,2,70\n').students;
ok(mfx[0].sex === '男' && mfx[1].sex === '女', '性别 m/f/1/2 归一化');
ok(pack.studentsFromCsv('姓名,备注\n,没有名字的行\n').students.length === 0, '整列空姓名的行不假装导入成功');
ok(pack.templateCsv().split('\n')[0].indexOf('班内位次') >= 0, '导入模板表头与解析口径一致');
const txt = pack.planToText(first.plan, st3);
const lines = txt.split('\n');
const PL = first.plan.periods.length;
ok(lines[0] === first.plan.name && lines[1].indexOf('周一') >= 0 && lines[1].indexOf('周六') < 0, '文本课表首行是表名，表头只列实际上课天数');
ok(lines[2].indexOf('早读') >= 0 && lines[2 + PL - 1].indexOf('第6节') >= 0, '一行一节且节次名在行首（' + PL + ' 行）');
ok(/数学|语文/.test(txt) && /权重/.test(txt), '文本课表里有科目名与权重口径');
ok(!/[\\/:*?"<>|]/.test(pack.safeFileName('高一(3)班 / 实验:版')) && pack.safeFileName('///') === '课表', '文件名去掉非法字符，空名退回「课表」');
ok(pack.safeFileName('一个很长很长很长很长很长很长很长很长很长很长很长很长很长很长很长的班级名').length <= 40, '文件名长度封顶 40');
const enc = pack.encodePack(PACK);
const dec = pack.decodePack(enc);
ok(dec.ok && dec.pack.plan.name === '初二(2)班' && dec.pack.teachers.length === 1, '课表包编解码往返');
ok(!/avatar/.test(pack.encodePack(pack.buildPack(st3, first.plan))), '课表包不带本机头像路径');
[
  ['', /空/], ['{坏 json', /JSON|解析/], ['{"type":"x"}', /不是|本工具|工具导出的文件/],
  ['{"type":"baoxia-class-plan","v":1,"plan":null}', /没有课表|不完整|无内容/],
  ['{"type":"baoxia-class-plan","v":99,"plan":{"name":"x","periods":[],"courses":[]}}', /版本/]
].forEach(([bad, re]) => {
  const out = pack.decodePack(bad);
  ok(!out.ok && re.test(out.msg), '坏包给中文原因：' + (out.msg || ''));
});

/* ---------- 5.6 科目色板与文件通道（这两个模块的坑在页面上看不见） ---------- */
const pal = require('../pkg-teach/utils/plan-color');
ok(pal.PALETTE.length >= 16 && pal.PALETTE.every((c) => /^#[0-9A-Fa-f]{6}$/.test(c)), '色板至少 16 档且都是十六进制（' + pal.PALETTE.length + '）');
ok(pal.NAMES.length === pal.PALETTE.length, '每档色都有名字，选色器能念出来');
ok(pal.inkOf('#FFFFFF') === '#1C2130' && pal.inkOf('#2F5D8C') === '#FFFFFF', '浅底配墨字、深底配白字（白字白底那次隐形 bug 就在这）');
ok(pal.safe('', 3) === pal.PALETTE[3] && pal.safe('red', 0) === pal.PALETTE[0] && pal.safe('#abc', 0) === '#AABBCC', '导入包里的怪色退回色板固定位，短十六进制补全');
ok(/^rgba\(/.test(pal.tintOf('#2F5D8C', 0.14)), '弱底用同色 rgba，不另配一组灰');

const pf = require('../pkg-teach/utils/plan-file');
let pickCalls = 0, pickErr = null, pickRes = null;
global.__pickCancel = true;
pf.pickText(['json'], (e, r) => { pickCalls++; pickErr = e; pickRes = r; });
ok(pickCalls === 1 && pickErr === '' && pickRes === null, '选了又不选：回调照样回来且 res 为空，页面能从「导入中」里出来');
global.__pickCancel = false;
global.__pickNone = true;
pickCalls = 0; pf.pickText(['json'], (e, r) => { pickCalls++; pickErr = e; pickRes = r; });
ok(pickCalls === 1 && !!pickErr && !pickRes, '拿到空列表也如实报错，不静默');
global.__pickNone = false;
global.__pickBig = true; pickCalls = 0; pickErr = null;
pf.pickText(['json'], (e) => { pickCalls++; pickErr = e; });
ok(pickCalls === 1 && /2MB/.test(String(pickErr)), '超过 2MB 当场说清原因，不卡在忙态');
global.__pickBig = false;
global.__pickReadFail = true; pickCalls = 0; pickErr = null;
pf.pickText(['csv'], (e, r) => { pickCalls++; pickErr = e; pickRes = r; });
ok(pickCalls === 1 && !!pickErr && !pickRes, '读文件失败也只回调一次且把原因交出去');
global.__pickReadFail = false;

shares = []; clips = []; toasts = []; files = [];
let shareDone = 0;
pf.shareText('课表包.json', '{}', () => shareDone++);
ok(shareDone === 1 && files.length === 1 && /课表包\.json$/.test(files[0].path) && shares.length === 1, '导出先同步落盘再同栈拉起分享（shareFileMessage 只认 tap 调用链）');
ok(files[0].data === '{}', '写出的就是那份文本');
shares = []; clips = []; toasts = []; shareDone = 0;
global.__shareFail = 'shareFileMessage:fail can only be invoked by user TAP gesture';
pf.shareText('a.json', 'x', () => shareDone++);
ok(shareDone === 1 && clips.join('|') === 'x', '分享发不出去时降级复制内容，且只回调一次');
global.__shareFail = '';
shares = []; clips = []; toasts = []; shareDone = 0; files = [];
global.__writeFail = true;
pf.shareText('b.json', 'y', () => shareDone++);
ok(shareDone === 1 && shares.length === 0 && files.length === 0 && toasts.length > 0, '连文件都写不出来时也如实收尾并提示');
global.__writeFail = false;

/* ---------- 5.7 样式令牌不能被页面各写一份 ---------- */
const appWxss = fs.readFileSync('app.wxss', 'utf8');
ok(/\.mini-row \{/.test(appWxss) && /\.mini-btn \{/.test(appWxss), '.mini-row/.mini-btn 已抬到全局（只在某一页定义会让另两页变成裸文字）');
['plan-board', 'plan-students'].forEach((id) => {
  const w = fs.readFileSync('pkg-teach/pages/' + id + '/' + id + '.wxss', 'utf8');
  ok(!/^\s*\.mini-btn\s*\{/m.test(w), id + ' 不再自带一份 mini-btn，避免两套定义各自漂');
});

/* ---------- 6. 列表页接线 ---------- */
MEM[CK] = '';
const list = mount('pkg-teach/pages/plan-list/plan-list');
list.onLoad();
ok(list.data.plans.length === 0 && list.data.stats.plans === 0, '列表页空态不报错');
modals = []; jumps = [];
global.__modalContent = '高一(3)班';
list.newPlan(tap());
ok(list.data.plans.length === 1 && list.data.plans[0].name === '高一(3)班' && /plan-setup/.test(jumps[0] || ''), '新建模板带上输入的名称并跳配置页');
const firstId = list.data.plans[0].id;
list.openSetup(tap({ id: firstId }));
const sun = store.addTeacher(list.state, { name: '孙老师', subject: '数学', phone: '13611112222' });
store.addClass(list.state, { name: '测试班' });
list.state.plans[0].classId = list.state.classes[0].id;
store.setStudents(list.state, list.state.classes[0].id, [{ name: '甲', sex: '男' }, { name: '乙', sex: '女' }, { name: '丙', sex: '女' }]);
list.state.plans[0].periods = junior.map((x) => ({ label: x.label, start: x.start, end: x.end }));
list.state.plans[0].courses = cs.map((c) => store.normCourse(Object.assign({}, c, { id: c.id, teacherId: c.name === '语文' ? sun.id : '' })));
store.write(list.state);
list.refresh();
const pv0 = list.data.plans[0];
ok(pv0.fill === 0 && pv0.total === SLOTS && pv0.empty, '卡片如实说这份还没排（' + pv0.fill + '/' + pv0.total + '）');
ok(pv0.grid.length === 5 && pv0.grid[0].cells.length === 5 && pv0.grid[0].cells.every((c) => c.g === 1), '缩略预览按「前 5 节 × 上课天数」铺开，没排时全是空格（' + pv0.grid.length + '×' + pv0.grid[0].cells.length + '）');
ok(/前 5 节|共 5 节/.test(pv0.pvNote) && /周/.test(pv0.dLabel), '缩略图讲清截了哪几节、横着是哪几天（' + pv0.pvNote + '）');
ok(list.data.stats.plans === 1 && list.data.stats.teachers === 1 && list.data.stats.classes === 1 && list.data.stats.students === 3, '顶部四个数字口径对（老师 ' + list.data.stats.teachers + ' 班级 ' + list.data.stats.classes + ' 学生 ' + list.data.stats.students + '）');
jumps = [];
list.openPlans();
ok(/plan-board/.test(jumps[0] || ''), '「课表模板」那格点了直接打开最近一份（数字不是装饰）');
jumps = [];
list.openTeachers();
ok(/plan-setup\?sec=teachers&id=/.test(jumps[0] || ''), '「老师」那格跳配置页并带 sec=teachers 定位到档案区（' + jumps[0] + '）');
jumps = [];
list.openClasses();
ok(/plan-students/.test(jumps[0] || ''), '「班级」那格能打开名单页切班');
const listWxml = fs.readFileSync('pkg-teach/pages/plan-list/plan-list.wxml', 'utf8');
ok(['openPlans', 'openTeachers', 'openClasses', 'openStudents'].every((h) => new RegExp('bindtap="' + h + '"').test(listWxml)), '四个数字在 wxml 里都真的挂了点击');
ok(/catchtap="noop"/.test(listWxml) && /\{\{c\.g \? '' :/.test(listWxml), '卡片里的按钮拦住冒泡（点配置不会顺带打开课表页），空格不下发 inline 底色');
toasts = []; jumps = []; clips = []; files = [];
list.tryTemp(tap({ id: firstId }));
ok(list.data.plans.length === 2 && list.data.plans[1].temp && /临时/.test(list.data.plans[1].name) && /plan-board/.test(jumps[0]), '临时课表复制并直接进课表页');
list.promote(tap({ id: list.data.plans[1].id }));
ok(list.data.plans[1].temp === false && !/临时$/.test(list.data.plans[1].name), '临时课表可转正');
jumps = [];
list.openBoard(tap({ id: firstId }));
ok(new RegExp('id=' + firstId + '$').test(jumps[0]), '课表页按模板 id 打开');
shares = [];
list.exportPack(tap({ id: firstId }));
ok(shares.length === 1 && /课表包\.json$/.test(shares[0]) && list.data.busyId === '', '列表页导出课表包并收回逐卡忙态（' + shares[0] + '）');
shares = []; clips = [];
global.__shareFail = 'shareFileMessage:fail can only be invoked by user TAP gesture';
list.exportPack(tap({ id: firstId }));
ok(list.data.busyId === '' && clips.length === 1, '分享弹不出来时卡片不会永远「导出中…」，内容降级成复制');
global.__shareFail = '';
// 选了又不选：这是「按钮卡在导入中」那条 bug 的回归位
global.__pickCancel = true;
list.importPack();
ok(list.data.busy === '', '导入课表包时直接返回，忙态必须收回');
global.__pickCancel = false;
global.__fileText = '{这不是 json';
list.importPack();
ok(list.data.busy === '' && toasts.length > 0, '选中坏文件也只回到可点状态，并说清原因（' + toasts.join('|') + '）');
global.__fileText = '';

/* ---------- 7. 配置页接线 ---------- */
const PRESETS = ['语文', '数学', '英语', '物理', '化学', '生物', '历史', '地理', '政治', '体育', '音乐', '美术', '信息技术', '班会', '自习'];
const setup = mount('pkg-teach/pages/plan-setup/plan-setup');
setup.onLoad({ id: firstId });
ok(setup.data.periods.length === P && setup.data.slots === SLOTS, '配置页读到初中作息 ' + P + ' 节 × 5 天');
ok(setup.data.alloc.length === cs.length && setup.data.allocSum === SLOTS, '名额预演把 ' + SLOTS + ' 格分完（实分 ' + setup.data.allocSum + '）');
ok(setup.data.courses[0].teacherIdx > 0 && setup.data.tNames[setup.data.courses[0].teacherIdx] === '孙老师', '任课老师下拉按 id 对上本机档案');
setup.addCourse();
const added = setup.plan.courses[setup.plan.courses.length - 1];
ok(setup.plan.courses.length === cs.length + 1 && PRESETS.indexOf(added.name) >= 0 && setup.plan.courses.filter((c) => c.name === added.name).length === 1, '加科目从预置表取未占用名（' + added.name + '）');
setup.onCourse(tap({ i: 1, field: 'weight' }, { value: '99' }));
ok(setup.plan.courses[1].weight === 20, '权重输入被夹到 0–20');
setup.onCourse(tap({ i: 1, field: 'dayMin' }, { value: '-4' }));
ok(setup.plan.courses[1].dayMin === 0, '负数输入退回 0');
setup.onCourse(tap({ i: 1, field: 'weight' }, { value: '5' }));
setup.toggleForbid(tap({ i: 0, p: 4 }));
ok(setup.plan.courses[0].forbid.join() === '4', '禁排按整节键写入');
// 科目选色：不能只给一个默认蓝，选完字色与弱底得跟着底色走（“无法自行选择颜色”那条 bug 的回归位）
ok(setup.data.colors.length === pal.PALETTE.length && setup.data.colorNames.length === pal.PALETTE.length, '选色器把整张色板都交给用户（' + setup.data.colors.length + ' 档）');
setup.setColor(tap({ i: 0, c: pal.PALETTE[5] }));
ok(setup.plan.courses[0].color === pal.PALETTE[5] && setup.data.courses[0].color === pal.PALETTE[5], '选中的颜色当场写回科目本体');
ok(setup.data.courses[0].ink === pal.inkOf(pal.PALETTE[5]) && /^rgba\(/.test(setup.data.courses[0].tint), '选色后同时下发对比字色与同色弱底（深色底配白字，不会白字白底）');
ok(setup.data.alloc[0].color === pal.PALETTE[5], '名额预演条里的那一档也跟着换色');
setup.setColor(tap({ i: 0, c: '不是颜色' }));
ok(pal.PALETTE.indexOf(setup.data.courses[0].color) >= 0 && setup.data.courses[0].color !== '不是颜色', '怪值写不进科目颜色，退回色板固定一档（格子不会变成透底）');
setup.setColor(tap({ i: 0, c: pal.PALETTE[5] }));
// 逐科都挑一档（模拟老师自己配色）：后面列表缩略图与课表格子的颜色断言全部靠这一步
[5, 0, 7, 11, 3, 15].forEach((n, i) => { if (setup.plan.courses[i]) setup.setColor(tap({ i: i, c: pal.PALETTE[n] })); });
ok(setup.plan.courses.length === 6 && new Set(setup.plan.courses.map((c) => c.color)).size === 6 && new Set(setup.data.courses.map((c) => c.color)).size === 6, '六门科目六档颜色，不会满屏一个色');
setup.delPeriod(tap({ i: 2 }));
ok(setup.plan.courses[0].forbid.join() === '3' && Object.keys(setup.plan.cells).length === 0, '删中间一节：禁排节次整体前移、课表清空待重排');
setup.delPeriod(tap({ i: 3 }));
ok(setup.plan.courses[0].forbid.length === 0, '删掉被禁排的那一节：这条约束跟着一起消失');
setup.loadStage(tap({}, { value: '1' }));
ok(setup.plan.periods.length === sp.classPeriods('primary').length, '载入小学作息换了整套节次');
setup.generateNow();
runTimers();
ok(Object.keys(setup.plan.cells).length === setup.plan.periods.length * 5, '生成后按新时段排满格子（' + Object.keys(setup.plan.cells).length + ' 格）');
store.write(setup.state);
// 配完回到列表页：卡片缩略图必须把颜色与科目显示出来（“生成的课表不显示颜色及科目”那条）
jumps = [];
setup.openStudents();
ok(/plan-students\?id=/.test(jumps[0] || ''), '配置页上可直接去录本班名单（' + jumps[0] + '）');
list.refresh();
const pvG = list.data.plans[0];
const pvCells = [];
pvG.grid.forEach((r) => { r.cells.forEach((c) => { if (!c.g) pvCells.push(c); }); });
ok(pvG.fill === pvG.total && pvG.percent === 100 && pvG.empty === false, '生成后卡片占用与进度条口径一致（' + pvG.fill + '/' + pvG.total + '）');
ok(pvCells.length === 25 && pvCells.every((c) => /^#[0-9A-F]{6}$/i.test(c.bg) && /^#[0-9A-F]{6}$/i.test(c.fg)), '缩略课表每格都下发底色与对比字色（实上色 ' + pvCells.length + ' 格）');
ok(pvCells.every((c) => !/\s/.test(String(c.nm)) && String(c.nm).length <= 2), '缩略格子里写的是科目名而不是空字');
ok(pvG.legend.length > 1 && pvG.legend.every((x) => /^#/.test(x.bg)) && pvG.legend[0].n > 0 && pvG.legend.every((x, i) => i === 0 || pvG.legend[i - 1].n >= x.n), '科目色标按本周节数递减排出（' + pvG.legend.length + ' 科）');
ok(pvG.legend.filter((x) => x.nm === '语文')[0].bg === pal.PALETTE[5], '色标、缩略格、配置页三处颜色同源');
const setupWxml = fs.readFileSync('pkg-teach/pages/plan-setup/plan-setup.wxml', 'utf8');
ok(['sec-base', 'sec-periods', 'sec-teachers', 'sec-courses', 'sec-alloc'].every((a) => setupWxml.indexOf('id="' + a + '"') >= 0), '配置页五个分区都有锁定 id，列表页数字点进来能滚到位');

/* ---------- 8. 课表页：拖拽扣砖、放大翻页、锁定 ---------- */
const board = mount('pkg-teach/pages/plan-board/plan-board');
board.onLoad({ id: firstId });
rectMap = { '.pb-stage': { height: 520, width: 340, top: 140, left: 20 }, '.pb-board': { width: 340, height: 470, top: 140, left: 20 } };
rects = [];
board.layout();
ok(board.data.cellW > 20 && board.data.rowH >= 44, '课表页按舞台高度算出行列尺寸（' + board.data.cellW + '×' + board.data.rowH + '）');
ok(board.data.rows.length === board.plan.periods.length && board.data.rows[0].cells.length === 5, '渲染行数与列数与配置一致');
const boardWxml = fs.readFileSync('pkg-teach/pages/plan-board/plan-board.wxml', 'utf8');
ok(/\{\{c\.st\}\}/.test(boardWxml) && /\{\{pick\.color\}\}/.test(boardWxml), '格子与浮砖都吃同一串颜色（拖起来的砖也是那节课的颜色）');
ok(/class="pb-dragbar">\{\{dragTip\}\}/.test(boardWxml), '拖拽时有说明条挂在页面上');
const shown = [];
board.data.rows.forEach((r) => { r.cells.forEach((c) => { if (c.has && !c.hollow) shown.push(c); }); });
ok(shown.length === board.plan.periods.length * 5 && shown.every((c) => /background: #[0-9A-F]{6}/i.test(c.st) && /color: #[0-9A-F]{6}/i.test(c.st)), '每节有课的格子都下发底色与对比字色（原来一片白认不出科目）');
ok(new Set(shown.map((c) => c.st)).size === board.plan.courses.length, '几门科目就几种底色，与配置页同一档（' + new Set(shown.map((c) => c.st)).size + ' 种）');
ok(shown.filter((c) => c.name === '语文')[0].st.indexOf(pal.PALETTE[5]) >= 0, '配置页选的色在课表页原样生效');
ok(shown.every((c) => c.name.length <= 4 && /#[0-9A-F]{6}/i.test(c.st)), '格子里写得出科目名（颜色不是唯一信息载体）');
const dd = board.data.cellW, hh = board.data.rowH, lab = board.data.labW, cols = board.data.rows[0].cells.length;
rects = [];
for (let p = 0; p < board.data.rows.length; p++) {
  for (let d = 0; d < cols; d++) {
    rects.push({ left: lab + d * dd, top: hh + p * hh, right: lab + (d + 1) * dd, bottom: hh + (p + 1) * hh, width: dd, height: hh });
  }
}
const before = Object.assign({}, board.plan.cells);
const kA = '0-0', kB = '2-1';
toasts = [];
board.onHold(Object.assign(tap({ d: 0, p: 0 }), touch(lab + dd / 2, hh + hh / 2)));
ok(!!board.data.pick && board.data.pick.k === kA && board.data.rows[0].cells[0].hollow, '长按把课「扣」起来，原位留虚线空心');
ok(board.data.rows[0].cells[0].st === '', '被扣起的那格不下发底色（空心砖不会带着色底冒充在位）');
const bo = rectMap['.pb-board'];
ok(Math.abs(board.data.pick.x - (lab - bo.left)) < 1 && Math.abs(board.data.pick.y - (hh - bo.top)) < 1, '第一下长按砖就落在手指底下（坐标相对课表容器换算，不会「拖的是底部」）');
const pickC = board.plan.courses.filter((c) => c.id === before[kA])[0];
ok(board.data.pick.color === pal.safe(pickC.color, board.plan.courses.indexOf(pickC)) && board.data.pick.ink === pal.inkOf(board.data.pick.color) && board.data.pick.name === pickC.name, '浮砖带着那节课的原色、对比字色与科目名');
ok(/交换/.test(board.data.dragTip), '一起手先告诉用户松手会发生什么');
board.onMove(touch(lab + 2 * dd + dd / 2, hh * 2.5));
ok(board.data.pick.to === kB, '拖到目标格停住时高亮落点（' + board.data.pick.to + '）');
ok(board.data.rows[1].cells[2].over === true && !board.data.rows[0].cells[0].over, '只有落点那一格被抬起来，原位不再算落点');
ok(/与「.+」交换/.test(board.data.pick.act) && board.data.dragTip === board.data.pick.act, '落点说明直接念出跟哪门课换（“完全不知道跟谁换”那条）');
board.onDrop({ changedTouches: [{ clientX: lab + 2 * dd + dd / 2, clientY: hh * 2.5 }] });
ok(!board.data.pick && board.plan.cells[kA] === before[kB] && board.plan.cells[kB] === before[kA], '松手即与目标格交换');
ok(!board.data.pick && board.data.dragTip === '' && !board.data.rows[0].cells[0].hollow, '松手后砖落下、说明条收起、原位不再空心');
ok(!/_ci|\bci\b/.test(JSON.stringify(board.plan.cells)) && !/_ci/.test(JSON.stringify(board.plan)), '颜色序号只留在页面缓存里，不会跟着课表落本机');
ok(store.read().plans.filter((x) => x.id === firstId)[0].cells[kB] === before[kA], '交换结果当场落本机');
const gapCell = Object.keys(board.plan.cells).filter((k) => !board.plan.cells[k])[0];
if (gapCell) { const gs = E.parseKey(gapCell); board.onHold(Object.assign(tap({ d: gs.d, p: gs.p }), touch(lab + gs.d * dd + dd / 2, hh + hh / 2))); }
ok(!board.data.pick, '空格子长按不动，只提示');
// 拖拽松手会补发一次 tap，这里模拟下一次独立点击
board._dragAt = 0;
const yuwen = board.plan.courses.filter((c) => c.name === '语文')[0];
const ys = E.parseKey(Object.keys(board.plan.cells).filter((k) => board.plan.cells[k] === yuwen.id)[0]);
board.onCellTap(tap({ d: ys.d, p: ys.p }));
ok(!!board.data.card && board.data.card.course === '语文', '点一节课弹出放大卡');
ok(/^#[0-9A-F]{6}$/i.test(board.data.card.color) && board.data.card.ink === pal.inkOf(board.data.card.color), '放大卡的顶栏也用那门课的色，字色保证看得清');
ok(!!board.data.card.teacher && board.data.card.teacher.phone === '13611112222', '卡片正面带任课老师与联系方式');
ok(!!board.data.card.klass && board.data.card.klass.total === 3 && board.data.card.klass.boy === 1 && board.data.card.klass.girl === 2, '卡片背面带班级人数与男女生');
ok(Object.keys(board.data.card).indexOf('rank') < 0 && !/位次|rank/.test(fs.readFileSync('pkg-teach/pages/plan-board/plan-board.wxml', 'utf8')), '课表卡片不出现位次');
clips = [];
board.copyPhone();
ok(clips.length === 1 && clips[0] === '13611112222', '卡片上可以直接复制老师电话');
board.flipCard();
ok(board.data.card.flipped === true, '再点卡片像翻书页一样翻面');
board.closeCard();
ok(board.data.card === null, '点遮罩或关闭收起放大卡');
board.toggleLock();
toasts = [];
board.onHold(Object.assign(tap({ d: 0, p: 0 }), touch(lab + dd / 2, hh + hh / 2)));
ok(!board.data.pick && /锁定/.test(toasts.join()), '锁定后拒绝拖动');
const lockedN = Object.keys(board.plan.cells).length;
board.regen();
ok(Object.keys(board.plan.cells).length === lockedN && /锁定/.test(toasts.join()), '锁定后不能重新生成');
board.toggleLock();
board.setRule(tap({ key: 'random' }));
runTimers();
ok(board.plan.rule === 'random' && board.data.ruleName === '纯随机' && Object.keys(board.plan.cells).length === lockedN && lockedN > 0, '切规则自动重排且仍排满');
board.openSheet();
ok(!!board.data.sheet && board.data.sheet.stats.length === board.plan.courses.length && board.data.sheetH > 100, '校验面板带每科节数与逐条问题');
ok(board.data.sheet.stats.every((s) => /^#[0-9A-F]{6}$/i.test(s.color) && /^rgba\(/.test(s.tint)), '校验面板的科目行也是同一套色（弱底 + 深字，不靠实心色块）');
board.closeSheet();
shares = []; clips = []; toasts = [];
board.exportPack();
ok(shares.length === 1 && /课表包\.json$/.test(shares[0]) && board.data.busy === '', '课表页也能直接导出课表包并收回忙态（' + shares[0] + '）');
global.__shareFail = 'shareFileMessage:fail appservice 不允许调用';
board.exportPack();
ok(board.data.busy === '' && clips.length === 1, '发不出去时课表页按钮不会永远转圈，内容降级成复制');
global.__shareFail = '';
clips = [];
board.exportText();
ok(clips.length === 1 && /周一/.test(clips[0]), '复制文本课表走剪贴板');

/* ---------- 9. 名单页：CRUD 与 CSV 出入 ---------- */
const stuPage = mount('pkg-teach/pages/plan-students/plan-students');
stuPage.onLoad({});
ok(stuPage.data.classNames.length >= 1 && stuPage.data.st.total === 3, '名单页读到一个班与 3 人');
ok(stuPage.data.sheetH > 200, '抽屉高度按窗口实测换算（' + stuPage.data.sheetH + 'px）');
stuPage.addStu();
ok(!!stuPage.data.form && stuPage.data.editing === false, '加一个人弹出编辑抽屉');
stuPage.onForm(tap({ f: 'name' }, { value: ' 周八 ' }));
stuPage.onForm(tap({ f: 'age' }, { value: '15' }));
stuPage.onForm(tap({ f: 'score' }, { value: '91.6' }));
stuPage.onForm(tap({ f: 'rank' }, { value: 'abc' }));
stuPage.setSex(tap({ v: '男' }));
stuPage.setMonitor(tap({ v: '1' }));
stuPage.onForm(tap({ f: 'post' }, { value: '体育委员' }));
stuPage.saveForm();
ok(stuPage.data.st.total === 4 && stuPage.data.st.boy === 2 && stuPage.data.st.mon === 1, '保存后统计跟着变（男 ' + stuPage.data.st.boy + '，班干部 ' + stuPage.data.st.mon + '）');
const saved = stuPage.cur().students[3];
ok(saved.name === '周八' && saved.age === 15 && saved.score === 91 && saved.rank === 0 && saved.monitor && saved.post === '体育委员', '字段按规范落库（成绩取整、乱填的位次退回 0、姓名去空格）');
stuPage.editStu(tap({ id: saved.id }));
ok(stuPage.data.editing && stuPage.data.form.name === '周八', '点行进入修改态');
stuPage.delStu();
ok(stuPage.data.st.total === 3 && !stuPage.data.form, '抽屉里可删除');
global.__modalContent = '初一(2)班';
stuPage.newClass(tap());
ok(stuPage.data.classNames.length >= 2 && stuPage.cur().name === '初一(2)班' && stuPage.cur().students.length === 0, '新建班级后自动切到这个空班');
ok(stuPage.data.clsNums.join(',') === '3,0', '班名后面直接跟人数，一眼看出哪个班还没录人（' + stuPage.data.clsNums.join('/') + '）');
stuPage.pickClass(tap({ i: 0 }));
ok(stuPage.data.classIndex === 0 && stuPage.cur().name === '测试班' && stuPage.data.st.total === 3, '点班级 chip 就能切班（旧版下拉被裁掉，看着只有一个班）');
stuPage.pickClass(tap({ i: 1 }));
ok(stuPage.cur().name === '初一(2)班' && stuPage.data.st.total === 0, '切回另一个班时统计跟着重算');
global.__modalContent = '测试班';
toasts = [];
stuPage.newClass(tap());
ok(stuPage.state.classes.length === 2 && /同名/.test(toasts.join()), '重名班级被拦下来，不会建出两个一样的班');
global.__fileText = '\ufeff姓名,性别,成绩,家长电话\n甲甲,男,70,13711112222\n乙乙,女,80,13811112222\n丙丙,女,,\n';
stuPage.importCsv(tap({ mode: 'replace' }));
ok(stuPage.cur().students.length === 3 && stuPage.cur().students[2].score === -1, 'CSV 替换导入覆盖原名单（未填成绩记成 -1）');
global.__fileText = '姓名,性别\n丁丁,男\n';
stuPage.importCsv(tap({ mode: 'append' }));
ok(stuPage.cur().students.length === 4 && stuPage.cur().students[3].name === '丁丁', '追加导入接在末尾');
toasts = [];
global.__fileText = '姓名,备注\n,这行没有名字\n,也没名字\n';
stuPage.importCsv(tap({ mode: 'replace' }));
ok(stuPage.cur().students.length === 4 && stuPage.data.busy === '' && /姓名/.test(toasts.join()), '整份文件都没姓名时不改名单、不卡在忙态');
shares = [];
stuPage.exportCsv();
ok(shares.length === 1 && /学生名单\.csv$/.test(shares[0]), '导出名单走文件分享（' + shares[0] + '）');
// 「下载模板」这种没有模板可下的按钮换成就地范例：先展开看格式，再复制去表格里填
clips = [];
stuPage.toggleExample();
ok(stuPage.data.example && /姓名/.test(stuPage.data.exampleText) && stuPage.data.exampleText.split('\n').length >= 2, 'CSV 写法就地展开，带表头与示例行');
ok(!/^\ufeff/.test(stuPage.data.exampleText) && stuPage.data.exampleText.indexOf('\r') < 0, '范例文本不带 BOM 与 CR，粘进表格不会多一行空行');
stuPage.copyExample();
ok(clips.length === 1 && /姓名/.test(clips[0]), '范例可以一键复制去表格里填');
stuPage.toggleExample();
ok(!stuPage.data.example, '再点一次收起范例');
const stuWxml = fs.readFileSync('pkg-teach/pages/plan-students/plan-students.wxml', 'utf8');
ok(!/下载模板|downloadTpl/.test(stuWxml) && /CSV 应该怎么写/.test(stuWxml), '页面不再出现「下载模板」这种无模板可下的按钮');
ok(/bindtap="dropClass"/.test(stuWxml) && /bindtap="renameClass"/.test(stuWxml) && /bindtap="pickClass"/.test(stuWxml), '改名、删除、切班三个动作都在页面上点得到（旧版被标题栏裁掉）');
ok(!/排名/.test(stuWxml), '名单页不出现「排名」字样（用位次且默认不展示）');
global.__pickCancel = true;
stuPage.importCsv(tap({ mode: 'append' }));
ok(stuPage.data.busy === '' && stuPage.cur().students.length === 4, '名单导入选了又不选：按钮收回、名单不动');
global.__pickCancel = false;
const roundTrip = pack.studentsFromCsv(pack.studentsToCsv(stuPage.cur().students)).students;
ok(roundTrip.length === 4 && roundTrip.filter((x) => x.parent).length === 2, '导出的名单另一个老师打开还能原样导进来');
// 多班不是只能建不能删：改名与删除都在当前班那一行
global.__modalContent = '初一(2)班（试验）';
stuPage.renameClass();
ok(stuPage.cur().name === '初一(2)班（试验）' && stuPage.data.classNames[1] === '初一(2)班（试验）', '班级可以就地改名');
modals = [];
const clsN = stuPage.state.classes.length;
stuPage.dropClass();
ok(stuPage.state.classes.length === clsN - 1 && /删除/.test((modals[0] || {}).title || ''), '班级可以删掉，删之前先说清会带走几条名单');
ok(stuPage.data.classIndex === 0 && stuPage.data.st.total === 3 && stuPage.data.clsNums.length === clsN - 1, '删完自动回到还剩的那个班，人数标记同步少一档');

console.log(errs ? 'ERRORS: ' + errs : 'ALL CHECKS PASSED');
process.exit(errs ? 1 : 0);
