// 学校作息节次的唯一数据来源：schedule-gen（作息时间表）与课程表生成工具（pkg-teach）共用这一份，
// 避免两处各存一份时刻表慢慢漂。行数据沿用《学校作息时间表》五套学段预设，逐条照搬不要就地改时间。
// classPeriods() 只挑「真正要排课的节次」：早读/早自习/第 N 节/晚自习，
// 课间操、午餐、午休、放学这类非课时行归作息表展示用，不进课表矩阵的竖向时段。
const ROWS = {
  school: [
    { time: '07:50', text: '到校 / 早读' },
    { time: '08:00', text: '第一节课' },
    { time: '08:40', text: '第二节课' },
    { time: '09:20', text: '课间操' },
    { time: '09:40', text: '第三节课' },
    { time: '10:20', text: '第四节课' },
    { time: '12:00', text: '午餐' },
    { time: '12:30', text: '午休' },
    { time: '14:00', text: '第五节课' },
    { time: '15:20', text: '课外活动' },
    { time: '16:30', text: '放学' }
  ],
  kindergarten: [
    { time: '08:00', text: '入园晨检' },
    { time: '08:30', text: '早餐' },
    { time: '09:00', text: '教学活动' },
    { time: '10:00', text: '户外游戏' },
    { time: '11:30', text: '午餐' },
    { time: '12:00', text: '午睡' },
    { time: '14:30', text: '点心' },
    { time: '15:00', text: '区域活动' },
    { time: '16:30', text: '离园' }
  ],
  primary: [
    { time: '07:50', text: '到校 / 晨读' },
    { time: '08:20', text: '第一节课' },
    { time: '09:05', text: '第二节课' },
    { time: '09:50', text: '大课间操' },
    { time: '10:10', text: '第三节课' },
    { time: '10:50', text: '眼保健操 / 微课' },
    { time: '11:20', text: '午餐' },
    { time: '12:00', text: '午休' },
    { time: '14:00', text: '第四节课' },
    { time: '14:45', text: '第五节课' },
    { time: '15:30', text: '兴趣社团活动' },
    { time: '16:20', text: '放学' }
  ],
  junior: [
    { time: '07:30', text: '到校 / 早读' },
    { time: '08:00', text: '第一节课' },
    { time: '08:50', text: '第二节课' },
    { time: '09:40', text: '课间操' },
    { time: '10:00', text: '第三节课' },
    { time: '10:50', text: '第四节课' },
    { time: '12:00', text: '午餐' },
    { time: '12:40', text: '午休' },
    { time: '14:00', text: '第五节课' },
    { time: '14:50', text: '第六节课' },
    { time: '15:40', text: '自习 / 答疑' },
    { time: '17:00', text: '放学' }
  ],
  senior: [
    { time: '06:50', text: '起床 / 早读' },
    { time: '07:40', text: '早自习' },
    { time: '08:10', text: '第一节课' },
    { time: '09:00', text: '第二节课' },
    { time: '09:50', text: '课间操' },
    { time: '10:10', text: '第三节课' },
    { time: '11:00', text: '第四节课' },
    { time: '12:10', text: '午餐' },
    { time: '12:50', text: '午休' },
    { time: '14:10', text: '第五节课' },
    { time: '15:00', text: '第六节课' },
    { time: '16:00', text: '第七节课 / 体活' },
    { time: '18:00', text: '晚餐' },
    { time: '19:00', text: '晚自习一' },
    { time: '20:30', text: '晚自习二 / 回寝' },
    { time: '22:30', text: '熄灯就寝' }
  ]
};

// 学段标签：作息表与课表生成工具共用同一套叫法
const STAGES = [
  { key: 'school', name: '学校通用' },
  { key: 'primary', name: '小学' },
  { key: 'junior', name: '初中' },
  { key: 'senior', name: '高中' },
  { key: 'kindergarten', name: '幼儿园' }
];

const CN_NUM = '一二三四五六七八九十';
// 只认这些字样是「课」：早读/晨读、早自习、第 N 节、晚自习一/二
const CLASS_RE = /(早读|晨读|早自习|晚自习|第\s*[一二三四五六七八九十1-9]\s*节)/;

function toMin(t) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim());
  if (!m) return -1;
  const h = parseInt(m[1], 10), mi = parseInt(m[2], 10);
  return (h > 23 || mi > 59) ? -1 : h * 60 + mi;
}
function toText(min) {
  if (min < 0) min = 0;
  const h = Math.floor(min / 60) % 24, m = min % 60;
  return (h < 10 ? '0' + h : '' + h) + ':' + (m < 10 ? '0' + m : m);
}
// 「第七节课 / 体活」→ 只留课名主体，格子里放不下整串；
// 「到校 / 早读」这类前缀是到班动作，取后半段的早读，不要显示成「到校」。
function shortLabel(text, index) {
  const full = String(text || '');
  if (/早读|晨读/.test(full)) return '早读';
  if (/早自习/.test(full)) return '早自习';
  if (/晚自习/.test(full)) return full.split('/')[0].trim();
  const head = full.split('/')[0].trim();
  const m = /第\s*([\u4e00\u4e8c\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d\u53411-9])\s*节/.exec(head);
  if (m) {
    const cn = m[1];
    const n = /[1-9]/.test(cn) ? parseInt(cn, 10) : (CN_NUM.indexOf(cn) + 1);
    return '第' + n + '节';
  }
  return head || ('第' + (index + 1) + '节');
}

// 下一行的开始时刻就是本课的下课铃，但作息表里课后常紧跟午餐/放学，直接拿来会算出「10:20–12:00」这种 100 分钟的课；
// 所以上课节次按 60 分钟封顶，早晚自习按 90 分钟封顶（这两档覆盖常见课长，导完用户还能自己改）。
function endOf(label, start, nextStart) {
  const cap = /早读|早自习|晚自习/.test(label) ? 90 : 60;
  return Math.min(nextStart < 0 ? start + DEFAULT_MIN : nextStart, start + cap);
}

// 抽取可排课节次：返回 [{ label, start, end }]，与课表页的 periods 结构完全一致，可直接落进模板。
// 没有「第 N 节」概念的学段（如幼儿园一日流程）返回空数组，由页面提示手动添加时段。
const DEFAULT_MIN = 45;
function classPeriods(key) {
  const rows = ROWS[key] || ROWS.school;
  const hits = rows.filter((r) => CLASS_RE.test(String(r.text || '')) && toMin(r.time) >= 0);
  const all = rows.filter((r) => toMin(r.time) >= 0).sort((a, b) => toMin(a.time) - toMin(b.time));
  return hits.map((r, i) => {
    const start = toMin(r.time);
    const label = shortLabel(r.text, i);
    let next = -1;
    for (let k = 0; k < all.length; k++) {
      const m = toMin(all[k].time);
      if (m > start) { next = m; break; }
    }
    return { label: label, start: toText(start), end: toText(endOf(label, start, next)) };
  });
}

// 只有存在这份节次表的学段才能在课表页一键载入
const PERIOD_STAGES = STAGES.filter((s) => classPeriods(s.key).length > 0);

module.exports = {
  ROWS: ROWS,
  STAGES: STAGES,
  PERIOD_STAGES: PERIOD_STAGES,
  classPeriods: classPeriods,
  toMin: toMin,
  toText: toText
};
