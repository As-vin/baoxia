// 课程表生成工具的本机存储层：教师档案 / 班级名单 / 课表模板三类数据统一收在这一个缓存 key 下。
// 页面不要直接碰 storage key，也不要在页内拼数据结构——所有读写走这里，字段缺省由 normalize 兜住，
// 旧版本缓存或被截断的脏数据只会退回空态，不会把页面搞崩。
// 头像存的是 saveFile 后的本机持久路径，属于设备本地信息，因此不随课表包导出（见 plan-pack.js）。
const storage = require('../../utils/storage');
const schoolPeriods = require('../../utils/school-periods');

const TOOL_ID = 'class-plan';
const VERSION = 1;
const DEFAULT_DAYS = 5;
const MAX_PLANS = 40;      // 模板上限：一份约 4KB，40 份远小于 storage 单 key 1MB 上限
const MAX_STUDENTS = 200;  // 单班名单上限（中学班级规模留足余量，也防导入失控）

function blank() {
  return { v: VERSION, seq: 1, teachers: [], classes: [], plans: [] };
}
function arr(v) { return Array.isArray(v) ? v : []; }
function obj(v) { return v && typeof v === 'object' && !Array.isArray(v) ? v : null; }
function str(v, def) { return typeof v === 'string' && v !== '' ? v : (def || ''); }
function int(v, def) { const n = parseInt(v, 10); return isNaN(n) ? def : n; }
function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
function nextId(state, prefix) { return prefix + (state.seq = int(state.seq, 0) + 1) + '-' + Date.now().toString(36).slice(-4); }

function normPeriod(p) {
  return { label: str(p && p.label, '节课'), start: str(p && p.start), end: str(p && p.end) };
}
function normCourse(c) {
  return {
    id: str(c && c.id), name: str(c && c.name, '未命名'),
    color: str(c && c.color, '#2E5478'), teacherId: str(c && c.teacherId),
    weight: clamp(int(c && c.weight, 3), 0, 20),
    dayMin: clamp(int(c && c.dayMin, 0), 0, 8), dayMax: clamp(int(c && c.dayMax, 0), 0, 8),
    weekMin: clamp(int(c && c.weekMin, 0), 0, 40), weekMax: clamp(int(c && c.weekMax, 0), 0, 40),
    // 禁排格两种口径：“d-p” 逐格，“p” 整节（所有天的这一节），见 plan-engine.forbidHit
    forbid: arr(c && c.forbid).filter((k) => /^(\d+-\d+|\d+)$/.test(String(k))).map(String)
  };
}
function normStudent(s) {
  return {
    id: str(s && s.id), name: str(s && s.name, '未命名'), sex: str(s && s.sex),
    age: clamp(int(s && s.age, 0), 0, 120), seat: str(s && s.seat),
    score: clamp(int(s && s.score, -1), -1, 100000),   // -1 表示没填，不参与统计
    rank: clamp(int(s && s.rank, 0), 0, 9999),         // 位次：仅本机内部参考，默认不显示
    monitor: !!(s && s.monitor), post: str(s && s.post),
    parent: str(s && s.parent), note: str(s && s.note)
  };
}
function normTeacher(t) {
  return { id: str(t && t.id), name: str(t && t.name, '老师'), subject: str(t && t.subject), phone: str(t && t.phone), avatar: str(t && t.avatar) };
}
function normPlan(p) {
  const days = clamp(int(p && p.days, DEFAULT_DAYS), 1, 7);
  const periods = arr(p && p.periods).slice(0, 20).map(normPeriod);
  const courses = arr(p && p.courses).slice(0, 30).map(normCourse).filter((c) => c.id);
  const ids = {};
  courses.forEach((c) => { ids[c.id] = 1; });
  const cells = {};
  Object.keys(obj(p && p.cells) || {}).forEach((k) => {
    const m = /^(\d+)-(\d+)$/.exec(k);
    const cid = p.cells[k];
    if (!m || !ids[cid]) return;
    if (parseInt(m[1], 10) >= days || parseInt(m[2], 10) >= periods.length) return;
    cells[k] = cid;
  });
  return {
    id: str(p && p.id), name: str(p && p.name, '未命名课表'),
    classId: str(p && p.classId), remark: str(p && p.remark),
    days: days, periods: periods, courses: courses, cells: cells,
    rule: ['random', 'spread', 'tight'].indexOf(p && p.rule) >= 0 ? p.rule : 'spread',
    locked: !!(p && p.locked),
    temp: !!(p && p.temp),   // 临时课表：先试排看看效果，可以“转正”入列，也可以一键清掉
    updatedAt: int(p && p.updatedAt, 0)
  };
}

function normalize(state) {
  const s = obj(state) || {};
  const out = {
    v: VERSION,
    seq: int(s.seq, 1),
    teachers: arr(s.teachers).slice(0, 40).map(normTeacher).filter((t) => t.id),
    plans: arr(s.plans).slice(0, MAX_PLANS).map(normPlan).filter((p) => p.id),
    classes: arr(s.classes).slice(0, 40).map((c) => ({
      id: str(c && c.id), name: str(c && c.name, '未命名班级'),
      grade: str(c && c.grade), note: str(c && c.note),
      students: arr(c && c.students).slice(0, MAX_STUDENTS).map(normStudent).filter((x) => x.id)
    })).filter((c) => c.id)
  };
  // seq 必须真的大于已有序号，否则 id 会撞车（导入的课表包带着旧 seq 时会踩到）
  const nums = [];
  out.teachers.concat(out.classes).concat(out.plans).forEach((x) => {
    const m = /^[a-z]+(\d+)-/.exec(x.id);
    if (m) nums.push(parseInt(m[1], 10));
  });
  out.seq = Math.max(int(out.seq, 1), nums.length ? Math.max.apply(null, nums) + 1 : 1);
  return out;
}

function read() { return normalize(storage.getToolCache(TOOL_ID)); }
function write(state) {
  const s = normalize(state);
  s.plans.forEach((p) => { p.updatedAt = Date.now(); });
  storage.setToolCache(TOOL_ID, s);
  return s;
}

/* ---------- 模板 ---------- */
// 新模板默认时段取「学校通用作息」的分节，用户可在配置页一键换成小学/初中/高中或手改
function createPlan(state, name) {
  const plan = normPlan({
    id: nextId(state, 'p'), name: str(name, '未命名课表'), days: DEFAULT_DAYS,
    periods: schoolPeriods.classPeriods('school'), rule: 'spread'
  });
  state.plans.push(plan);
  return plan;
}
function findPlan(state, id) { return state.plans.filter((p) => p.id === id)[0] || null; }
function clonePlan(state, id, name, temp) {
  const src = findPlan(state, id);
  if (!src) return null;
  const copy = normPlan(JSON.parse(JSON.stringify(Object.assign({}, src, {
    id: nextId(state, 'p'), name: name || (src.name + ' 副本'), locked: false, temp: !!temp
  }))));
  state.plans.push(copy);
  return copy;
}
function dropPlan(state, id) {
  const i = state.plans.map((p) => p.id).indexOf(id);
  if (i < 0) return false;
  state.plans.splice(i, 1);
  return true;
}

/* ---------- 教师 ---------- */
function addTeacher(state, data) {
  const t = normTeacher(Object.assign({ id: nextId(state, 't') }, data || {}));
  state.teachers.push(t);
  return t;
}
function findTeacher(state, id) { return state.teachers.filter((t) => t.id === id)[0] || null; }
function dropTeacher(state, id) {
  const i = state.teachers.map((t) => t.id).indexOf(id);
  if (i < 0) return false;
  state.teachers.splice(i, 1);
  // 老师删了，任课的归属要一起洗掉，否则课表里会指着不存在的 id
  state.plans.forEach((p) => p.courses.forEach((c) => { if (c.teacherId === id) c.teacherId = ''; }));
  return true;
}

/* ---------- 班级与名单 ---------- */
function addClass(state, data) {
  const c = { id: nextId(state, 'c'), name: str(data && data.name, '未命名班级'), grade: str(data && data.grade), note: str(data && data.note), students: [] };
  state.classes.push(c);
  return c;
}
function findClass(state, id) { return state.classes.filter((c) => c.id === id)[0] || null; }
function dropClass(state, id) {
  const i = state.classes.map((c) => c.id).indexOf(id);
  if (i < 0) return false;
  state.classes.splice(i, 1);
  state.plans.forEach((p) => { if (p.classId === id) p.classId = ''; });
  return true;
}
function newStudent(state, data) { return normStudent(Object.assign({ id: nextId(state, 's') }, data || {})); }
// 名单整体替换（导入用）：截到上限并补 id，返回真正落进去的份数
function setStudents(state, classId, students) {
  const klass = findClass(state, classId);
  if (!klass) return 0;
  const list = arr(students).slice(0, MAX_STUDENTS).map((s) => normStudent(s.id ? s : Object.assign({}, s, { id: nextId(state, 's') })));
  klass.students = list.filter((s) => s.id && s.name !== '未命名');
  return klass.students.length;
}

/* ---------- 课表包导入：本机没有的就补进来，同名班级/老师复用 ---------- */
function pickByName(list, name) { return list.filter((x) => x.name === name)[0] || null; }
function importPack(state, pack) {
  const p = obj(pack) && obj(pack.plan) ? pack : null;
  if (!p) return { ok: false, msg: '课表包内容不完整' };
  const nameMap = {};   // 包内老师 id → 本机老师 id
  arr(p.teachers).slice(0, 40).forEach((t) => {
    const name = str(t && t.name);
    if (!name) return;
    const exist = pickByName(state.teachers, name);
    if (exist) { nameMap[str(t.id)] = exist.id; return; }
    nameMap[str(t.id)] = addTeacher(state, { name: name, subject: str(t.subject), phone: str(t.phone) }).id;
  });
  let klass = null;
  const kc = obj(p.klass);
  if (kc && str(kc.name)) {
    klass = pickByName(state.classes, kc.name);
    if (!klass) {
      klass = addClass(state, { name: kc.name, grade: str(kc.grade), note: str(kc.note) });
      const list = arr(kc.students).slice(0, MAX_STUDENTS).map((s) => newStudent(state, s));
      klass.students = list.filter((s) => s.name !== '未命名');
    }
  }
  const plan = normPlan(Object.assign({}, p.plan, {
    id: nextId(state, 'p'),
    classId: klass ? klass.id : '',
    name: str(p.plan && p.plan.name, '导入的课表')
  }));
  // 同名的本机模板后面加序号，导入从不覆盖用户已有的表
  let name = plan.name, n = 2;
  while (state.plans.some((x) => x.name === name)) { name = plan.name + ' ' + n; n++; }
  plan.name = name;
  plan.courses.forEach((c) => { if (c.teacherId) c.teacherId = nameMap[c.teacherId] || ''; });
  // 时段/天数被规范后，落在越界格子里的课直接丢掉，避免渲染出找不到的幽灵课
  state.plans.push(plan);
  return { ok: true, plan: plan, msg: '已导入「' + plan.name + '」', created: klass ? klass.students.length : 0 };
}

module.exports = {
  TOOL_ID: TOOL_ID,
  VERSION: VERSION,
  MAX_PLANS: MAX_PLANS,
  MAX_STUDENTS: MAX_STUDENTS,
  blank: blank,
  normalize: normalize,
  read: read,
  write: write,
  nextId: nextId,
  normPlan: normPlan,
  normStudent: normStudent,
  normCourse: normCourse,
  createPlan: createPlan,
  findPlan: findPlan,
  clonePlan: clonePlan,
  dropPlan: dropPlan,
  addTeacher: addTeacher,
  findTeacher: findTeacher,
  dropTeacher: dropTeacher,
  addClass: addClass,
  findClass: findClass,
  dropClass: dropClass,
  newStudent: newStudent,
  setStudents: setStudents,
  importPack: importPack
};
