// 课表包与学生名单的编解码（纯字符串进出，node 可直测；文件读写与分享留在页面里做，这里不碰 wx）。
// 为什么用「一个文件」承担分享：本项目无后端，做不了账号同步，而老师们的真实诉求是
// 「同一个班，一个人建好课表和名单，其他人别再重复录一遍」。于是把 课表 + 任课老师 + 学生名单
// 打成一个 JSON 文件发到群里，对方导入即成本机模板——文件就是载体，头像这类本机信息不进包。
// 名单另走 CSV：老师手里的表本来就是 Excel/WPS 里维护的，CSV 是他们能直接打开编辑的格式。
const csv = require('../../utils/csv-parser');
const config = require('../../config/app-config');

const PACK_TYPE = 'baoxia-class-plan';
const PACK_VERSION = 1;
const BOM = '\ufeff';

/* ---------- CSV：学生名单 ---------- */
const STU_HEADER = ['姓名', '性别', '年龄', '座位', '成绩', '班内位次', '班干部', '职务', '家长联系', '备注'];
// 表头别名：学校发的表叫法五花八门，能认就认，认不出按 STU_HEADER 的列序兜底
const STU_ALIAS = {
  name: ['姓名', '学生姓名', '名字', 'name', 'student'],
  sex: ['性别', '男女', '生', 'sex', 'gender'],
  age: ['年龄', 'age'],
  seat: ['座位', '座号', '座位号', '位置', 'seat'],
  score: ['成绩', '分数', '本次成绩', 'score', 'mark'],
  rank: ['班内位次', '位次', '排名', '名次', 'rank'],
  monitor: ['班干部', '是否班干部', '干部', 'monitor'],
  post: ['职务', '职位', '担任', '岗位', 'post'],
  parent: ['家长联系', '家长电话', '联系方式', '监护人电话', '电话', 'parent', 'phone'],
  note: ['备注', '说明', 'note', 'remark']
};
const TRUE_WORDS = ['是', 'yes', 'y', 'true', '1', '√', '班干', '干部'];

function csvCell(v) {
  const s = v === undefined || v === null ? '' : String(v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function normSex(v) {
  const s = String(v === undefined || v === null ? '' : v).trim().toLowerCase();
  if (/^(男|1|m|male|b)$/.test(s)) return '男';
  if (/^(女|2|f|female|g)$/.test(s)) return '女';
  return '';
}
function normMonitor(v) {
  const s = String(v === undefined || v === null ? '' : v).trim().toLowerCase();
  return TRUE_WORDS.some((w) => s === w || (w.length > 1 && s.indexOf(w) >= 0));
}
function mapStuHeader(row) {
  const idx = {};
  Object.keys(STU_ALIAS).forEach((key) => { idx[key] = -1; });
  row.forEach(function (raw, i) {
    const s = String(raw).trim().toLowerCase();
    if (!s) return;
    Object.keys(STU_ALIAS).forEach(function (key) {
      if (idx[key] >= 0) return;
      const hit = STU_ALIAS[key].some(function (a) { const x = a.toLowerCase(); return s === x || s.indexOf(x) >= 0; });
      if (hit) idx[key] = i;
    });
  });
  if (idx.name < 0) idx.name = 0;   // 表头一个都没认出来：按 STU_HEADER 的列序当默认，导入前页面会给预览
  return idx;
}
function studentRow(s) {
  return [s.name || '', s.sex || '', s.age > 0 ? s.age : '', s.seat || '',
    s.score >= 0 ? s.score : '', s.rank > 0 ? s.rank : '', s.monitor ? '是' : '',
    s.post || '', s.parent || '', s.note || ''];
}
function studentsToCsv(list) {
  const rows = [STU_HEADER].concat((list || []).map(studentRow));
  return BOM + rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
}
function templateCsv() {
  return studentsToCsv([
    { name: '张小明', sex: '男', age: 15, seat: '第2排3号', score: 452, rank: 8, monitor: true, post: '数学课代表', parent: '138****0001', note: '偏科需补几何' },
    { name: '李小红', sex: '女', age: 15, seat: '第3排1号', score: 488, rank: 2, monitor: false, post: '', parent: '139****0002', note: '' }
  ]);
}
// 解析名单 CSV：自动跳表头、跳过没有姓名的行；返回 { students, total, skipped, header }
function studentsFromCsv(text) {
  const raw = String(text || '').replace(new RegExp('^' + BOM), '');
  const rows = csv.parseCsv(raw);
  if (!rows.length) return { students: [], total: 0, skipped: 0, header: false };
  const first = rows[0].map((x) => String(x).trim().toLowerCase());
  const looksHeader = first.some((v) => v.indexOf('姓名') >= 0 || v === 'name' || v === 'student');
  const idx = looksHeader ? mapStuHeader(rows[0]) : mapStuHeader([]);
  const body = looksHeader ? rows.slice(1) : rows;
  const pick = (r, key) => (idx[key] >= 0 ? r[idx[key]] : '');
  const out = [];
  let skipped = 0;
  body.forEach(function (r) {
    const name = String(pick(r, 'name') || '').trim();
    if (!name || (looksHeader && name.indexOf('姓名') >= 0)) { skipped++; return; }
    out.push({
      name: name,
      sex: normSex(pick(r, 'sex')),
      age: parseInt(pick(r, 'age'), 10) > 0 ? parseInt(pick(r, 'age'), 10) : 0,
      seat: String(pick(r, 'seat') || '').trim(),
      score: (String(pick(r, 'score') || '').trim() === '' || isNaN(parseFloat(pick(r, 'score')))) ? -1 : Math.round(parseFloat(pick(r, 'score'))),
      rank: parseInt(pick(r, 'rank'), 10) > 0 ? parseInt(pick(r, 'rank'), 10) : 0,
      monitor: normMonitor(pick(r, 'monitor')) || !!String(pick(r, 'post') || '').trim(),
      post: String(pick(r, 'post') || '').trim(),
      parent: String(pick(r, 'parent') || '').trim(),
      note: String(pick(r, 'note') || '').trim()
    });
  });
  return { students: out, total: out.length, skipped: skipped, header: looksHeader };
}

/* ---------- 课表包：JSON ---------- */
function buildPack(state, plan) {
  const ids = {};
  (plan.courses || []).forEach((c) => { if (c.teacherId) ids[c.teacherId] = 1; });
  const teachers = (state.teachers || []).filter((t) => ids[t.id]).map((t) => ({
    id: t.id, name: t.name, subject: t.subject, phone: t.phone
  }));
  const klass = (state.classes || []).filter((c) => c.id === plan.classId)[0] || null;
  return {
    type: PACK_TYPE, v: PACK_VERSION,
    appName: (config && config.appName) || '藏宝侠-小工具集合',
    exportedAt: Date.now(),
    plan: {
      name: plan.name, remark: plan.remark || '', days: plan.days, rule: plan.rule || 'spread',
      periods: (plan.periods || []).map((p) => ({ label: p.label, start: p.start, end: p.end })),
      courses: (plan.courses || []).map((c) => ({
        id: c.id, name: c.name, color: c.color, teacherId: c.teacherId, weight: c.weight,
        dayMin: c.dayMin, dayMax: c.dayMax, weekMin: c.weekMin, weekMax: c.weekMax, forbid: c.forbid || []
      })),
      cells: Object.assign({}, plan.cells)
    },
    teachers: teachers,
    klass: klass ? {
      name: klass.name, grade: klass.grade || '', note: klass.note || '',
      students: (klass.students || []).map((s) => ({
        name: s.name, sex: s.sex, age: s.age, seat: s.seat, score: s.score,
        rank: s.rank, monitor: s.monitor, post: s.post, parent: s.parent, note: s.note
      }))
    } : null
  };
}
function encodePack(pack) { return JSON.stringify(pack); }
function decodePack(text) {
  const raw = String(text || '').replace(new RegExp('^' + BOM), '').trim();
  if (!raw) return { ok: false, msg: '文件是空的' };
  let data = null;
  try { data = JSON.parse(raw); } catch (e) { return { ok: false, msg: '不是有效的课表包（JSON 解析失败）' }; }
  if (!data || typeof data !== 'object') return { ok: false, msg: '不是有效的课表包' };
  if (data.type && data.type !== PACK_TYPE) return { ok: false, msg: '这是别的工具导出的文件，不是课表包' };
  if (!data.plan || typeof data.plan !== 'object') return { ok: false, msg: '课表包里没有课表内容' };
  if (!Array.isArray(data.plan.periods) || !Array.isArray(data.plan.courses)) return { ok: false, msg: '课表包缺少时段或科目' };
  if (parseInt(data.v, 10) > PACK_VERSION) return { ok: false, msg: '课表包版本较新，请先更新小程序' };
  return { ok: true, pack: data };
}

/* ---------- 文本出口：课表直接复制粘贴 ---------- */
function planToText(plan, state) {
  const cmap = {};
  (plan.courses || []).forEach((c) => { cmap[c.id] = c; });
  const tmap = {};
  ((state && state.teachers) || []).forEach((t) => { tmap[t.id] = t; });
  const engine = require('./plan-engine');
  const days = engine.clampDays(plan.days);
  const head = ['节次'].concat(engine.DAY_NAMES.slice(0, days));
  const rows = [head];
  (plan.periods || []).forEach(function (p, i) {
    const row = [p.label + (p.start ? ' ' + p.start : '')];
    for (let d = 0; d < days; d++) {
      const c = cmap[(plan.cells || {})[engine.slotKey(d, i)]];
      row.push(c ? c.name : '—');
    }
    rows.push(row);
  });
  const width = head.map(function (_, i) {
    return rows.reduce(function (m, r) { return Math.max(m, displayWidth(r[i] || '')); }, 0);
  });
  const lines = rows.map(function (r) {
    return r.map(function (cell, i) { return pad(cell || '', width[i]); }).join('  ');
  });
  const tail = (plan.courses || []).map(function (c) {
    const t = tmap[c.teacherId];
    return c.name + '：权重 ' + c.weight + (t ? ' / ' + t.name : '') +
      (parseInt(c.weekMin, 10) > 0 ? ' / 每周≥' + c.weekMin + '节' : '') +
      (parseInt(c.dayMin, 10) > 0 ? ' / 每天≥' + c.dayMin + '节' : '');
  });
  return (plan.name || '课表') + '\n' + lines.join('\n') + (tail.length ? '\n\n科目规则\n' + tail.join('\n') : '');
}
function displayWidth(s) {
  let n = 0;
  for (let i = 0; i < s.length; i++) n += /[\u2e80-\ufe4f\uff00-\uffef]/.test(s.charAt(i)) ? 2 : 1;
  return n;
}
function pad(s, w) {
  let out = s;
  for (let i = displayWidth(s); i < w; i++) out += ' ';
  return out;
}

// 导出文件名：去掉文件系统不接受的字符，中文名可以直接在群里认出来
function safeFileName(name) {
  return String(name || '课表').replace(/[\\/:*?"<>|\r\n]/g, '').slice(0, 40) || '课表';
}

module.exports = {
  PACK_TYPE: PACK_TYPE,
  PACK_VERSION: PACK_VERSION,
  STU_HEADER: STU_HEADER,
  STU_ALIAS: STU_ALIAS,
  csvCell: csvCell,
  normSex: normSex,
  normMonitor: normMonitor,
  mapStuHeader: mapStuHeader,
  studentRow: studentRow,
  studentsToCsv: studentsToCsv,
  studentsFromCsv: studentsFromCsv,
  templateCsv: templateCsv,
  buildPack: buildPack,
  encodePack: encodePack,
  decodePack: decodePack,
  planToText: planToText,
  safeFileName: safeFileName
};
