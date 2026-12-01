// CRON 解析生成工具：解析表达式并预览未来 5 次执行时间，可视化拼装表达式，常用预设与历史记录缓存。
// 字段说明：兼容标准 5 段（分 时 日 月 周）与 6 段 Quartz（秒 分 时 日 月 周），
// 采用「候选时刻枚举 + 按天推进」匹配，避开逐秒/逐分钟全量前推的开销。
const storage = require('../../../utils/storage');

const TOOL_ID = 'cron';
const MAX_DAYS = 400;        // 向后按天扫描上限（跨年表达式也能凑足 5 次）
const MAX_POINTS = 200000;   // 枚举次数兜底，避免极端取值把主线程拉满
// 预设原则：每条覆盖一种不同的调度形态（间隔/秒/日/周/周内段/工作日/指定日/季/年），
// 同形态不同时点不重复收录（用户可自行改时/分字段即可得到变体），名称标注典型使用场景。
// 排序原则：前面按触发间隔从短到长（秒级 → 日级 → 周级），后面才是一周内指定日、每月/每季/每年这类特殊调度。
const PRESETS = [
  { name: '每 30 秒（Quartz）', expr: '*/30 * * * * ?' },
  { name: '每分钟（心跳检测）', expr: '* * * * *' },
  { name: '每 10 分钟', expr: '*/10 * * * *' },
  { name: '每小时第 15 分', expr: '15 * * * *' },
  { name: '每小时整点', expr: '0 * * * *' },
  { name: '每 6 小时', expr: '0 */6 * * *' },
  { name: '每天 0 点（跨日结算）', expr: '0 0 * * *' },
  { name: '每天 8:30（上班打卡）', expr: '30 8 * * *' },
  { name: '每 7 天（周期任务）', expr: '0 0 */7 * *' },
  { name: '工作日 9 点（早报推送）', expr: '0 9 * * 1-5' },
  { name: '工作日 8-20 点每小时（班内轮询）', expr: '0 8-20 * * 1-5' },
  { name: '周一 8:30（例会提醒）', expr: '30 8 * * 1' },
  { name: '周二/周四 10 点', expr: '0 10 * * 2,4' },
  { name: '周末 9 点', expr: '0 9 * * 0,6' },
  { name: '周日 20 点（周报截稿）', expr: '0 20 * * 0' },
  { name: '每月 1 号 9 点（账单/发薪）', expr: '0 9 1 * *' },
  { name: '每月 1、15 号 0 点（半月任务）', expr: '0 0 1,15 * *' },
  { name: '每季度首日 0 点', expr: '0 0 1 1,4,7,10 *' },
  { name: '每年 1 月 1 日 0 点', expr: '0 0 1 1 *' }
];

function pad(n) { return (n < 10 ? '0' : '') + n; }
function fmt(d, withSec) {
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
    + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + (withSec ? ':' + pad(d.getSeconds()) : '')
    + ' (周' + '日一二三四五六'.charAt(d.getDay()) + ')';
}

// 解析单个字段为允许值集合：支持 * 、a 、a,b 、a-b 、*\/step 、a-b/step
function parseField(str, min, max) {
  const set = {};
  const parts = String(str).trim().split(',');
  for (let p = 0; p < parts.length; p++) {
    const seg = parts[p].split('/');
    const step = seg[1] ? parseInt(seg[1], 10) : 1;
    if (!step || step < 1) return null;
    let lo = min, hi = max;
    if (seg[0] !== '*' && seg[0] !== '') {
      const range = seg[0].split('-');
      lo = parseInt(range[0], 10);
      hi = range[1] !== undefined ? parseInt(range[1], 10) : (seg[0].indexOf('-') < 0 ? lo : max);
    }
    if (isNaN(lo) || isNaN(hi) || lo < min || hi > max || lo > hi) return null;
    for (let v = lo; v <= hi; v += step) set[v] = true;
  }
  return set;
}

// 校验并解析整条表达式：兼容 5 段（分 时 日 月 周）与 6 段 Quartz（秒 分 时 日 月 周）。
// Quartz 的 `?` 表示“不限制”，归一为 `*`；5 段时无秒位，固定整分执行。
function parseExpr(expr) {
  const raw = String(expr).trim().split(/\s+/).map(s => (s === '?' ? '*' : s));
  const withSec = raw.length === 6;
  if (raw.length !== 5 && raw.length !== 6) return null;
  const f = withSec ? raw : ['0'].concat(raw);
  const sec = parseField(f[0], 0, 59);
  const min = parseField(f[1], 0, 59);
  const hour = parseField(f[2], 0, 23);
  const dom = parseField(f[3], 1, 31);
  const mon = parseField(f[4], 1, 12);
  const dow = parseField(f[5], 0, 7);
  // 0 与 7 同为周日，归一到 0
  if (dow && dow[7]) { dow[0] = true; delete dow[7]; }
  if (!sec || !min || !hour || !dom || !mon || !dow) return null;
  return { sec, min, hour, dom, mon, dow, rawDom: f[3], rawDow: f[5], withSec };
}

// 把允许值集合转为升序数组，供候选时刻枚举
function setToAsc(set) {
  const arr = [];
  for (const k in set) arr.push(Number(k));
  arr.sort((a, b) => a - b);
  return arr;
}

// 候选枚举：按天推进（先过月 + 日/周规则），命中的天内按 时→分→秒 升序生成时刻，
// 只收集不早于当前时刻的点，凑足 count 条即停。相比逐分钟/逐秒前推，扫描量小几个量级。
function nextRuns(parsed, count) {
  const runs = [];
  const hours = setToAsc(parsed.hour);
  const mins = setToAsc(parsed.min);
  const secs = setToAsc(parsed.sec);
  // dom 与 dow 同时受限时按“或”处理（Vixie cron 规则），任一为 * 则按“与”
  const domStar = parsed.rawDom === '*';
  const dowStar = parsed.rawDow === '*';
  const startAt = Date.now();
  const now = new Date(startAt);
  const nowH = now.getHours(), nowM = now.getMinutes();
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  let points = 0;
  for (let day = 0; day < MAX_DAYS && runs.length < count; day++) {
    if (day) cursor.setDate(cursor.getDate() + 1);
    if (!parsed.mon[cursor.getMonth() + 1]) continue;
    const okDom = !!parsed.dom[cursor.getDate()];
    const okDow = !!parsed.dow[cursor.getDay()];
    let dayOk;
    if (!domStar && !dowStar) dayOk = okDom || okDow;      // 双限制 → 或
    else if (!domStar) dayOk = okDom;
    else if (!dowStar) dayOk = okDow;
    else dayOk = true;
    if (!dayOk) continue;

    const y = cursor.getFullYear(), mo = cursor.getMonth(), dd = cursor.getDate();
    const isToday = day === 0;
    for (let h = 0; h < hours.length; h++) {
      if (isToday && hours[h] < nowH) continue;
      for (let m = 0; m < mins.length; m++) {
        if (isToday && hours[h] === nowH && mins[m] < nowM) continue;
        for (let s = 0; s < secs.length; s++) {
          if (++points > MAX_POINTS) return runs;
          const t = new Date(y, mo, dd, hours[h], mins[m], secs[s]);
          if (t.getTime() < startAt) continue;
          runs.push(fmt(t, parsed.withSec));
          if (runs.length >= count) return runs;
        }
      }
    }
  }
  return runs;
}

Page({
  data: {
    isFavorite: false,
    expr: '*/5 * * * *',
    desc: '',          // 表达式含义的简要说明
    runs: [],          // 未来 5 次
    error: '',
    presets: PRESETS,
    history: [],
    // exprMode：可视化拼装使用的段数（'5' 标准 crontab / '6' Quartz 含秒）
    exprMode: '5',
    // 可视化拼装：各字段各自的候选项与当前选中下标（sec 列仅 6 段时展示）
    genFields: [
      { field: 'sec', label: '秒', sec: true, options: ['0', '*/10', '*/15', '*/20', '*/30', '5', '10', '15', '20', '25'], index: 0 },
      { field: 'min', label: '分', options: ['0', '*/5', '*/10', '*/15', '*/30', '15', '30', '45', '*'], index: 1 },
      { field: 'hour', label: '时', options: ['0', '6', '8', '9', '12', '18', '20', '*/2', '*/6', '*'], index: 0 },
      { field: 'dom', label: '日', options: ['*', '1', '15', '*/2', '1-15'], index: 0 },
      { field: 'mon', label: '月', options: ['*', '1', '3', '6', '9', '12'], index: 0 },
      { field: 'dow', label: '周', options: ['*', '0', '1', '2', '3', '4', '5', '6', '1-5'], index: 0 }
    ],
    copied: false
  },

  onLoad() {
    this.refreshFavorite();
    this.loadHistory();
    this.parse();
  },
  onShow() { this.refreshFavorite(); },
  onUnload() { this.data.runs = []; },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  onExprInput(e) { this.setData({ expr: e.detail.value }); },

  parse() {
    const expr = (this.data.expr || '').trim();
    const parsed = parseExpr(expr);
    if (!parsed) {
      this.setData({ error: '表达式格式不正确，应为 5 段（分 时 日 月 周）或 6 段（秒 分 时 日 月 周）', runs: [], desc: '' });
      return;
    }
    const runs = nextRuns(parsed, 5);
    // 同步可视化拼装的模式，保证改选下拉项时拼出的段数与当前表达式一致
    const mode = parsed.withSec ? '6' : '5';
    this.setData({ error: '', runs, desc: this.describe(expr), exprMode: mode });
    if (runs.length) this.pushHistory(expr);
  },

  // 生成人类可读的逐段说明（不做过度语义推断，逐字段列出取值）
  describe(expr) {
    const f = expr.split(/\s+/);
    const names = f.length === 6 ? ['秒', '分钟', '小时', '日', '月', '周'] : ['分钟', '小时', '日', '月', '周'];
    return f.slice(0, names.length).map((v, i) => names[i] + ': ' + v).join('　');
  },

  applyPreset(e) {
    this.setData({ expr: this.data.presets[e.currentTarget.dataset.index].expr });
    this.parse();
  },

  /* ---------- 可视化拼装 ---------- */

  // 5 段 / 6 段（含秒）切换：切换后按新段数重组表达式
  onExprMode(e) {
    const mode = e.currentTarget.dataset.mode;
    if (mode === this.data.exprMode) return;
    this.setData({ exprMode: mode });
    this.rebuildExpr();
  },

  // picker 选择某一字段后：写回该字段选中下标并重组表达式
  onGenChange(e) {
    const idx = e.currentTarget.dataset.field;
    const val = Number(e.detail.value);
    const key = 'genFields[' + idx + '].index';
    this.setData({ [key]: val });
    this.rebuildExpr();
  },

  rebuildExpr() {
    const withSec = this.data.exprMode === '6';
    const expr = this.data.genFields
      .filter(f => withSec || !f.sec)     // 5 段模式不拼入秒字段
      .map(f => f.options[f.index])
      .join(' ');
    this.setData({ expr });
    this.parse();
  },

  /* ---------- 复制 / 历史 ---------- */

  copyExpr() {
    storage.copyAndFlash(this.data.expr, this, 'copied');
  },

  loadHistory() {
    const c = storage.getToolCache(TOOL_ID);
    if (c && Array.isArray(c.history)) this.setData({ history: c.history });
  },

  pushHistory(text) {
    const list = [text].concat(this.data.history.filter(x => x !== text)).slice(0, 8);
    this.setData({ history: list });
    storage.setToolCache(TOOL_ID, { history: list });
  },

  useHistory(e) { this.setData({ expr: this.data.history[e.currentTarget.dataset.index] }); this.parse(); },
  clearHistory() { this.setData({ history: [] }); storage.setToolCache(TOOL_ID, { history: [] }); }
});
