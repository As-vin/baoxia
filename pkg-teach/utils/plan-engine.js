// 排课约束求解引擎（纯函数，node 可直测；rand 注入固定种子即可复现同一张课表）。
// 口径：
// 1) 先把「学科占比权重」折算成每科每周应上几节（最大余数法，保证节数合计 = 可用槽位）；
//    每周下限 weekMin 与「每天下限 dayMin × 上课天数」取大后先兜住，再把剩余槽位按权重分，
//    超上限（weekMax 与 dayMax×天数取小）的份额回吐给未满上限的科目，名额合计永远不会超过可用格子。
// 2) 再逐格放课：硬约束（禁排格、同科每天不超过 dayMax）先过滤，
//    再按「剩余紧迫度 + 每天下限缺口 + 权重 − 同日重复惩罚 + 随机抖动」打分取最优，rule 决定抖动力度。
//    单班一张表每格只有一门课，所以下限/上限都是「同一科在一天里」的口径；
//    老师是否撞次要跨模板比，由 crossClash 负责（一位老师带两个班、同一节只能在一个班）。
// 3) 生成后跑 validate：一次不成整表重排（最多 ATTEMPTS 次），最终仍不满足时**输出违规最少的那一版**并逐格标红，
//    而不是甩一句「生成失败」——约束冲突往往差一两节，给用户看到差在哪比重来一次有用。
const DAY_NAMES = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const ATTEMPTS = 320;

function slotKey(d, p) { return d + '-' + p; }
function parseKey(k) {
  const m = /^(\d+)-(\d+)$/.exec(String(k || ''));
  return m ? { d: parseInt(m[1], 10), p: parseInt(m[2], 10) } : null;
}
// 禁排可以逐格排（"2-4" = 周三第5节），也可以整节排（"4" = 每天的第5节都不排）；
// 配置页只用整节口径（体育不排早读这类诉求），逐格口径留给以后需要时说排的人。
function forbidHit(list, d, p) {
  const arr = list || [];
  return arr.indexOf(slotKey(d, p)) >= 0 || arr.indexOf(String(p)) >= 0;
}
function clampDays(n) {
  const d = parseInt(n, 10);
  return isNaN(d) ? 5 : Math.min(7, Math.max(1, d));
}
function num(v, def) { const n = parseInt(v, 10); return isNaN(n) ? def : n; }
function pos(v) { const n = num(v, 0); return n > 0 ? n : 0; }
function dayMaxOf(c) { return pos(c.dayMax); }
// 上限有两本账：显式的 weekMax，以及「每天上限 × 上课天数」隐含的周上限。
// 名额折算必须两本都夹住，否则「数学每天最多 1 节」会被权重推成一周五六节，
// 逐格放课时只能要么破自己的上限、要么空着一堆格子，两种都比当场少排几节难解释。
function capOf(c, total, days) {
  const caps = [total];
  const wm = pos(c.weekMax);
  if (wm) caps.push(wm);
  const dm = dayMaxOf(c);
  if (dm && days) caps.push(dm * days);
  return Math.max(0, Math.min.apply(null, caps));
}
function floorOf(c, days) { return Math.max(pos(c.weekMin), pos(c.dayMin) * days); }
function courseMap(courses) {
  const m = {};
  courses.forEach((c) => { if (c && c.id) m[c.id] = c; });
  return m;
}
function shuffle(list, r) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const t = list[i]; list[i] = list[j]; list[j] = t;
  }
  return list;
}

// ---------- 1. 权重 → 每科周节数 ----------
function allocate(courses, total, days) {
  const list = (courses || []).filter((c) => c && c.id);
  if (!list.length) return { need: {}, note: '先加一门科目才能生成' };
  if (total <= 0) return { need: {}, note: '时段为空，先配置每天几节课' };
  const need = {};
  let used = 0;
  list.forEach((c) => { need[c.id] = Math.min(capOf(c, total, days), floorOf(c, days)); used += need[c.id]; });
  let note = '';
  if (used > total) {
    // 下限本身就排不下：按比例缩到刚好占满，多出来的缺口交给 validate 报「每周下限未达」
    let acc = 0;
    list.forEach((c, i) => {
      const v = i === list.length - 1 ? Math.max(0, total - acc) : Math.max(0, Math.floor(need[c.id] * total / used));
      need[c.id] = v; acc += v;
    });
    note = '每周下限合计 ' + used + ' 节，超过可用 ' + total + ' 节，已按比例压缩';
    return { need: need, note: note };
  }
  let rest = total - used;
  const wSum = list.reduce((s, c) => s + (num(c.weight, 1) || 1), 0) || list.length;
  const rows = list.map((c) => {
    const w = num(c.weight, 1) || 1;
    const raw = rest * w / wSum;
    const base = Math.floor(raw);
    return { c: c, base: base, frac: raw - base, room: capOf(c, total, days) - need[c.id] };
  });
  rows.forEach((x) => {
    const give = Math.min(x.base, x.room);
    need[x.c.id] += give;
  });
  // 最大余数补齐：因为上限被卡住而没发出去的名额，连同取整剩下的零头，
  // 一起按「余数大的先补、还能装得下的才补」发出去；left 已经含了回吐部分，不能重复计一次
  rows.sort((a, b) => b.frac - a.frac);
  let left = rest - rows.reduce((s, x) => s + Math.min(x.base, x.room), 0);
  for (let round = 0; round < 8 && left > 0; round++) {
    let moved = false;
    for (let i = 0; i < rows.length && left > 0; i++) {
      const room = capOf(rows[i].c, total, days) - need[rows[i].c.id];
      if (room <= 0) continue;
      need[rows[i].c.id]++; left--;
      moved = true;
    }
    if (!moved) break;
  }
  const sum = list.reduce((s, c) => s + need[c.id], 0);
  if (sum < total) note = '可用 ' + total + ' 节，各科上限合计只占 ' + sum + ' 节，会有 ' + (total - sum) + ' 个空课时段';
  return { need: need, note: note };
}

// ---------- 2. 逐格放课 ----------
function build(plan, need, r) {
  const days = clampDays(plan.days);
  const periods = plan.periods || [];
  const P = periods.length;
  const list = (plan.courses || []).filter((c) => c && c.id);
  const rule = plan.rule || 'spread';
  const cells = {};
  const left = {};
  list.forEach((c) => { left[c.id] = need[c.id] || 0; });
  // 每天已放节数：同科每天上限/下限两本账
  const dayCnt = {};
  list.forEach((c) => { dayCnt[c.id] = []; for (let d = 0; d < days; d++) dayCnt[c.id][d] = 0; });
  const forbidOf = {};
  list.forEach((c) => { forbidOf[c.id] = c.forbid || []; });

  const slots = [];
  for (let d = 0; d < days; d++) for (let p = 0; p < P; p++) slots.push({ d: d, p: p });
  // 保下限优先：按天推进，好让「今天还欠几节」当刻可见；其余规则打散格序，出来更像随机排的
  if (rule !== 'tight') shuffle(slots, r);
  else slots.sort((a, b) => (a.d - b.d) || (a.p - b.p));

  function allowed(c, s) {
    if (forbidHit(forbidOf[c.id], s.d, s.p)) return false;
    const dm = dayMaxOf(c);
    if (dm && dayCnt[c.id][s.d] >= dm) return false;
    return true;
  }
  function score(c, s) {
    const n = need[c.id] || 1;
    let v = (left[c.id] / n) * 3;                       // 剩得越多越急
    const dm = pos(c.dayMin);
    if (dm) v += Math.max(0, dm - dayCnt[c.id][s.d]) * 1.6;  // 当天欠的节数
    v += (num(c.weight, 1) || 1) * 0.15;
    if (rule !== 'random') v -= dayCnt[c.id][s.d] * 0.9;     // 同科同天重复的分散惩罚
    v += r() * (rule === 'random' ? 2.4 : 0.9);              // 抖动：随机规则几乎只看手感，均衡规则只用来打破平手
    return v;
  }
  function place(c, s) {
    cells[slotKey(s.d, s.p)] = c.id;
    left[c.id]--;
    dayCnt[c.id][s.d]++;
  }

  slots.forEach((s) => {
    let cand = list.filter((c) => left[c.id] > 0 && allowed(c, s));
    if (!cand.length) return;
    let best = null, bestScore = -1e9;
    cand.forEach((c) => { const v = score(c, s); if (v > bestScore) { bestScore = v; best = c; } });
    place(best, s);
  });

  // 还有科目没放完（被 dayMax/禁排卡住）：放宽 dayMax 再塞进剩余空格，宁可留违规标红也不悄悄丢课
  list.forEach((c) => {
    while (left[c.id] > 0) {
      let target = null;
      for (let d = 0; d < days && !target; d++) {
        for (let p = 0; p < P && !target; p++) {
          if (cells[slotKey(d, p)]) continue;
          if (forbidHit(forbidOf[c.id], d, p)) continue;
          target = { d: d, p: p };
        }
      }
      if (!target) break;
      place(c, target);
    }
  });
  return { cells: cells, unplaced: list.reduce((s, c) => s + Math.max(0, left[c.id]), 0) };
}

// ---------- 3. 校验：算出每科统计与逐格违规 ----------
function stats(plan, cells) {
  const days = clampDays(plan.days);
  const P = (plan.periods || []).length;
  return (plan.courses || []).filter((c) => c && c.id).map((c) => {
    const perDay = [];
    for (let d = 0; d < days; d++) perDay[d] = 0;
    let week = 0;
    for (let d = 0; d < days; d++) {
      for (let p = 0; p < P; p++) if (cells[slotKey(d, p)] === c.id) { perDay[d]++; week++; }
    }
    return {
      id: c.id, name: c.name || '未命名', color: c.color || '#2E5478', teacherId: c.teacherId || '',
      week: week, weekMin: pos(c.weekMin), weekMax: pos(c.weekMax),
      dayMin: pos(c.dayMin), dayMax: dayMaxOf(c), weight: num(c.weight, 1) || 1, perDay: perDay
    };
  });
}

function validate(plan, cells) {
  const days = clampDays(plan.days);
  const periods = plan.periods || [];
  const P = periods.length;
  const cmap = courseMap(plan.courses);
  const issues = [];
  const st = {};
  stats(plan, cells).forEach((s) => { st[s.id] = s; });
  const push = (type, key, text, courseId) => issues.push({ type: type, key: key, text: text, courseId: courseId || '' });
  const dayName = (d) => DAY_NAMES[d] || ('第' + (d + 1) + '天');
  const pName = (p) => (periods[p] && (periods[p].label || ('第' + (p + 1) + '节'))) || ('第' + (p + 1) + '节');

  for (let d = 0; d < days; d++) {
    for (let p = 0; p < P; p++) {
      const k = slotKey(d, p);
      const id = cells[k];
      if (!id) { push('empty', k, dayName(d) + ' ' + pName(p) + ' 空着'); continue; }
      const c = cmap[id];
      if (!c) { push('ghost', k, dayName(d) + ' ' + pName(p) + ' 的科目已删除', id); continue; }
      if (forbidHit(c.forbid, d, p)) push('forbid', k, dayName(d) + ' ' + pName(p) + ' 是「' + (c.name || '') + '」的禁排时段', id);
    }
  }
  // 单班课表每格只有一门课，老师冲突不可能在本表内发生；跨班撞次要校所有模板，走下面的 crossClash。
  Object.keys(st).forEach((id) => {
    const s = st[id];
    if (s.weekMax && s.week > s.weekMax) push('weekMax', '', s.name + ' 每周 ' + s.week + ' 节，超过上限 ' + s.weekMax + ' 节', id);
    if (s.weekMin && s.week < s.weekMin) push('weekMin', '', s.name + ' 每周 ' + s.week + ' 节，少于下限 ' + s.weekMin + ' 节', id);
    for (let d = 0; d < days; d++) {
      if (s.dayMax && s.perDay[d] > s.dayMax) push('dayMax', '', s.name + ' ' + dayName(d) + ' 排了 ' + s.perDay[d] + ' 节，超过每天上限 ' + s.dayMax + ' 节', id);
      if (s.dayMin && s.perDay[d] < s.dayMin) push('dayMin', '', s.name + ' ' + dayName(d) + ' 只有 ' + s.perDay[d] + ' 节，少于每天下限 ' + s.dayMin + ' 节', id);
    }
  });
  return { issues: issues, stats: Object.keys(st).map((id) => st[id]) };
}

// ---------- 4. 生成：重排到没有违规，或拿到违规最少的那一版 ----------
function generate(plan, rand) {
  const r = typeof rand === 'function' ? rand : Math.random;
  const days = clampDays(plan.days);
  const P = (plan.periods || []).length;
  const total = days * P;
  const list = (plan.courses || []).filter((c) => c && c.id);
  if (!list.length || total <= 0) return { cells: {}, issues: [{ type: 'empty', key: '', text: list.length ? '先配置每天几节课' : '先加一门科目才能生成', courseId: '' }], stats: [], note: '', need: {} };
  const alloc = allocate(list, total, days);
  let best = null;
  for (let a = 0; a < ATTEMPTS; a++) {
    const built = build(plan, alloc.need, r);
    const v = validate(plan, built.cells);
    const cost = v.issues.length + built.unplaced * 3;
    if (!best || cost < best.cost) best = { cells: built.cells, issues: v.issues, stats: v.stats, cost: cost };
    if (!cost) break;
  }
  if (best.cells && Object.keys(best.cells).some((k) => !parseKey(k))) {
    const clean = {};
    Object.keys(best.cells).forEach((k) => { if (parseKey(k)) clean[k] = best.cells[k]; });
    best.cells = clean;
  }
  return { cells: best.cells, issues: best.issues, stats: best.stats, note: alloc.note, need: alloc.need };
}

// 拖拽交换：直接换两格的值（含空格，等价于「移过去 + 原位空出来」）
function swap(cells, from, to) {
  const next = {};
  Object.keys(cells || {}).forEach((k) => { if (cells[k]) next[k] = cells[k]; });
  const a = next[from] || '';
  const b = next[to] || '';
  if (a) next[to] = a; else delete next[to];
  if (b) next[from] = b; else delete next[from];
  return next;
}

// 跨班撞课：一位老师同时带几个班，同一「周几 + 第几节」不能出现在两张课表上。
// 输入本机全部模板（同 generate 吃的结构）+ 老师名单，返回逐条冲突描述。
// 时段名称用各表自己的 periods，所以额外按「周几 + 第几节序号」对齐，而不是按时间对齐（两班作息可以不同）。
function crossClash(plans, teachers) {
  const tmap = {};
  (teachers || []).forEach((t) => { if (t && t.id) tmap[t.id] = t; });
  const bucket = {};
  (plans || []).forEach((plan) => {
    const cmap = courseMap(plan.courses);
    const days = clampDays(plan.days);
    const P = (plan.periods || []).length;
    const names = plan.periods.map((x, i) => x.label || ('第' + (i + 1) + '节'));
    for (let d = 0; d < days; d++) {
      for (let p = 0; p < P; p++) {
        const cid = (plan.cells || {})[slotKey(d, p)];
        const c = cmap[cid];
        if (!c || !c.teacherId) continue;
        const k = d + '|' + p;
        (bucket[k] = bucket[k] || []).push({
          planId: plan.id, planName: plan.name || '未命名', courseId: c.id, courseName: c.name || '',
          teacherId: c.teacherId, when: DAY_NAMES[d] + ' ' + (names[p] || ('第' + (p + 1) + '节'))
        });
      }
    }
  });
  const out = [];
  Object.keys(bucket).forEach((k) => {
    const rows = bucket[k];
    const byTeacher = {};
    rows.forEach((x) => { (byTeacher[x.teacherId] = byTeacher[x.teacherId] || []).push(x); });
    Object.keys(byTeacher).forEach((tid) => {
      const list = byTeacher[tid];
      const plans2 = {};
      list.forEach((x) => { plans2[x.planId] = x.planName; });
      if (Object.keys(plans2).length < 2) return;
      const t = tmap[tid];
      out.push({
        teacherId: tid, teacherName: (t && t.name) || '未指定老师',
        when: list[0].when, courseNames: list.map((x) => x.courseName),
        planNames: Object.keys(plans2).map((id) => plans2[id]),
        text: ((t && t.name) || '未指定老师') + ' 在 ' + list[0].when + ' 同时有 ' + Object.keys(plans2).length + ' 个班：' + Object.keys(plans2).map((id) => plans2[id]).join(' / ')
      });
    });
  });
  return out.sort((a, b) => a.when.localeCompare(b.when));
}

module.exports = {
  DAY_NAMES: DAY_NAMES,
  ATTEMPTS: ATTEMPTS,
  slotKey: slotKey,
  parseKey: parseKey,
  forbidHit: forbidHit,
  clampDays: clampDays,
  allocate: allocate,
  build: build,
  validate: validate,
  stats: stats,
  generate: generate,
  swap: swap,
  crossClash: crossClash
};
