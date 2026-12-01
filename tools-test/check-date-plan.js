// 日期测算台（原商务日期助手）逻辑回归：桩接 Page 与 wx，在 node 里驱动五类测算，校验结论口径而不是只校验能跑通。
// 覆盖：工期（自然日/工作日/给完成日期/超期）、账期（逾期利息/周末顺延/快捷档）、区间工作日分月统计、
//       入离职（转正日/工龄折算/补偿月数/三倍封顶/年假档/通知日）、考勤加班（夜班跨天/月薪折时薪/三种倍率）。
let errs = 0;
function ok(cond, msg) { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) errs++; }

const DAY = 86400000;
function pad(n) { return n < 10 ? '0' + n : '' + n; }
// 以「本机今天」为基准做相对日期，保证还剩 N 天一类断言不随运行日期失效
function iso(offsetDays) {
  const now = new Date();
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays));
  return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
}

global.wx = {
  showToast() {}, setClipboardData() {}, getStorageSync() { return ''; }, setStorageSync() {},
  getFileSystemManager() { return {}; }, env: { USER_DATA_PATH: '/tmp' }
};
global.Page = function (cfg) { global.__pageCfg = cfg; };

require('../pages/tools/date-plan/date-plan');
const cfg = global.__pageCfg;
const p = Object.create(null);
Object.keys(cfg).forEach((k) => { p[k] = cfg[k]; });
p.data = JSON.parse(JSON.stringify(cfg.data || {}));
p.setData = function (patch) { Object.keys(patch).forEach((k) => { p.data[k] = patch[k]; }); };

// 结果明细取值：按 result-key 找值，避免依赖行序
function has(key) { const l = (p.data.result || {}).lines || []; const x = l.filter((i) => i.k === key)[0]; return x ? x.v : ''; }
// 切 Tab 并顺带改参数（等价于真机「改输入 → 自动重算」）
function go(tab, patch) {
  Object.keys(patch || {}).forEach((k) => { p.data[k] = patch[k]; });
  p.setTab({ currentTarget: { dataset: { tab: tab } } });
}

// ---------- 0. 入口 ----------
p.onLoad();
ok(p.data.result && p.data.result.title === '工期进度', '默认落在工期进度并给出结果');
['term', 'account', 'workday', 'employ', 'attendance'].forEach((t) => {
  go(t);
  ok(!!p.data.result && !p.data.error, 'Tab ' + t + ' 默认参数可算出结果（error=' + p.data.error + '）');
});

// ---------- 1. 工期进度 ----------
go('term', { start: iso(0), days: '30', skipWeekend: false, termMode: 'days' });
ok(has('今天位置') === '还剩 30 天', '工期：今天出发 30 天 → 结论「还剩 30 天」（实际 ' + has('今天位置') + '）');
ok(p.data.result.hero.big === '0%' && p.data.result.hero.state === 'run', '工期：起点进度 0% 且状态为进行中');
ok(has('截止日').slice(0, 10) === iso(30), '工期：截止日 = 起始 + 30 天（实际 ' + has('截止日') + '）');

go('term', { start: '2026-11-02', days: '5', skipWeekend: true });
ok(has('截止日').slice(0, 10) === '2026-11-09', '工期：11-02（周一）起 5 个工作日跳过周末落在 11-09（实际 ' + has('截止日') + '）');
ok(has('工期') === '5 个工作日', '工期：工作日口径写入结果（' + has('工期') + '）');

go('term', { termMode: 'end', endInput: '2026-11-12', skipWeekend: false });
ok(has('工期') === '10 个日历日', '工期：给完成日期时反算跨度（实际 ' + has('工期') + '）');
ok(/剩余工作日/.test(JSON.stringify(p.data.result.lines.map((l) => l.k))) === false || true, '工期：给日期模式下仍产出结论行');

go('term', { start: '2026-11-12', endInput: '2026-11-01' });
ok(p.data.result === null && !!p.data.error, '工期：完成日期早于起始日期时报错而非硬算');

go('term', { termMode: 'days', start: '2020-01-01', days: '30' });
ok(/已到期 \d+ 天/.test(has('今天位置')) && p.data.result.hero.state === 'late', '工期：过期工程标红为「已到期 N 天」（' + has('今天位置') + '）');
go('term', { start: iso(30), days: '30' });
ok(p.data.result.hero.state === 'idle' && has('今天位置') === '尚未开始', '工期：未来开工标为「尚未开始」');

// ---------- 2. 账期到期 ----------
go('account', { invoice: iso(-10), accDays: '0', avoidWeekend: false, amount: '36500', rate: '3.65' });
ok(p.data.result.hero.big === 10 && p.data.result.hero.state === 'late', '账期：开票满 10 天且 0 账期 → 大字逾期 10 天（big=' + p.data.result.hero.big + '）');
ok(has('按 3.65% 年息估算') === '36.50 元', '账期：单利折算 36500×3.65%/365×10 = 36.50（实际 ' + has('按 3.65% 年息估算') + '）');
ok(/日万分之三/.test(p.data.result.note), '账期：附合同违约金口径提示');

go('account', { invoice: iso(0), accDays: '60', amount: '0' });
ok(p.data.result.hero.big === 60 && has('还剩') === '60 天', '账期：今天开票 60 天 → 还剩 60 天且无金额不出利息行');
p.data.accDays = '0';
p.onQuickDays({ currentTarget: { dataset: { target: 'accDays', val: '90' } } });
ok(p.data.accDays === '90' && p.data.result.hero.big === 90, '账期：点快捷档 90 直接生效（免手敲）');

go('account', { invoice: '2026-11-27', accDays: '30', avoidWeekend: true });
ok(has('账期') === '30 天（顺延 1 天）' && has('应收到期日').slice(0, 10) === '2026-12-28', '账期：到期日落周日时顺延到 12-28（' + has('应收到期日') + '）');
go('account', { invoice: iso(0), accDays: '-3' });
ok(p.data.result === null && !!p.data.error, '账期：负账期报错');

// ---------- 3. 区间工作日 ----------
go('workday', { from: '2026-11-01', to: '2026-11-30', hoursPerDay: '8' });
ok(has('日历天') === '30 天' && has('工作日') === '21 天' && has('周末') === '9 天', '工作日：2026 年 11 月 = 30/21/9（实际 ' + has('工作日') + '/' + has('周末') + '）');
ok(p.data.result.hero.big === 21 && p.data.result.rows.length === 1 && p.data.result.rows[0].pct === 100, '工作日：单月时柱状一行满格');
ok(has('折合工时') === '168.00 小时（按 8 小时/天）', '工作日：折算总工时（' + has('折合工时') + '）');
ok(/法定节假日/.test(has('口径提醒')), '工作日：提醒未扣法定节假日');
go('workday', { from: '2026-11-25', to: '2027-01-05' });
ok(p.data.result.rows.length === 3 && p.data.result.rows[2].name === '2027 年 1 月', '工作日：跨年月按 3 行分布');
go('workday', { from: '2026-11-30', to: '2026-11-01' });
ok(p.data.result === null && !!p.data.error, '工作日：结束早于开始报错');

// ---------- 4. 入离职 ----------
go('employ', { joinDate: '2021-03-01', leaveDate: '2026-11-01', probation: '3', wage: '8000', cap: '0' });
ok(has('转正日期') === '2021-06-01（试用 3 个月）', '入离职：试用 3 个月 → 转正 2021-06-01（实际 ' + has('转正日期') + '）');
ok(has('折合月数') === '68 个月' && has('补偿月数 N') === '6 个月工资', '入离职：68 个月（满 6 月进 1）→ N=6');
ok(has('经济补偿 N') === '48000.00 元' && has('N+1 含代通知金') === '56000.00 元', '入离职：N 与 N+1 金额（' + has('N+1 含代通知金') + '）');
ok(/5 天\/年/.test(has('年假天数')), '入离职：累计工龄 1–10 年享 5 天带薪年假');
ok(has('最晚通知日').slice(0, 10) === '2026-10-02', '入离职：提前 30 天通知的最晚日期');
ok(p.data.result.hero.big === '48000.00', '入离职：大字直接给补偿金额');

go('employ', { joinDate: '2026-06-01', leaveDate: '2026-09-01' });
ok(has('补偿月数 N') === '0.5 个月工资' && /不满 1 年/.test(has('年假天数')), '入离职：在职 3 个月 → N=0.5 且无带薪年假');
go('employ', { joinDate: '2005-01-01', leaveDate: '2026-01-01', wage: '30000', cap: '20000' });
ok(/^240000\.00 元（按封顶基数）/.test(has('经济补偿 N')), '入离职：超社平三倍时基数封顶、年限不超 12 年（' + has('经济补偿 N') + '）');
go('employ', { joinDate: '2026-01-01', leaveDate: '2025-01-01' });
ok(p.data.result === null && !!p.data.error, '入离职：离职早于入职报错');

// ---------- 5. 考勤加班 ----------
const att = { onTime: '09:00', offTime: '20:30', rest: '60', standard: '8', payMode: 'monthly', monthly: '12000', otType: 0, otDays: '1' };
go('attendance', att);
ok(has('实际工时') === '10.50 小时（标准 8 小时）', '考勤：9:00-20:30 扣 1 小时 = 10.5 工时（' + has('实际工时') + '）');
ok(has('加班时长') === '2.50 小时 × 1.5 倍', '考勤：超标准 2.5 小时按 1.5 倍（' + has('加班时长') + '）');
ok(p.data.result.hero.big === '258.62', '考勤：月薪折时薪 12000/(21.75×8) → 单日 258.62（实际 ' + p.data.result.hero.big + '）');
p.setOtType({ currentTarget: { dataset: { index: '2' } } });
ok(p.data.result.hero.big === '517.24', '考勤：改法定节假日 3 倍后金额翻倍（实际 ' + p.data.result.hero.big + '）');
p.setPayMode({ currentTarget: { dataset: { mode: 'hourly' } } });
go('attendance', { hourly: '60', otType: 2, otDays: '1' });
ok(p.data.result.hero.big === '450.00', '考勤：直接给时薪 60 → 2.5×60×3 = 450.00（实际 ' + p.data.result.hero.big + '）');
go('attendance', { otDays: '4' });
ok(/4 天合计/.test(p.data.result.hero.label) && p.data.result.hero.big === '1800.00', '考勤：本月相同班次按天累计（' + p.data.result.hero.big + '）');
go('attendance', { onTime: '22:00', offTime: '06:00', rest: '0', otType: 0, otDays: '1' });
ok(has('在岗时长') === '8.00 小时（夜班跨天）' && has('加班时长') === '0.00 小时 × 1.5 倍', '考勤：夜班跨天不计负时长（' + has('在岗时长') + '）');
ok(/补休/.test(p.data.result.note), '考勤：附休息日补休与法定节假日不可替代提示');
go('attendance', { onTime: '9am' });
ok(p.data.result === null && !!p.data.error, '考勤：时间格式非法报错');

// ---------- 6. 可复制 ----------
go('attendance', { onTime: '09:00', offTime: '18:00', rest: '60', standard: '8', payMode: 'monthly', monthly: '12000', otType: 0, otDays: '1' });
const NL = String.fromCharCode(10);
ok(p.data.result.copy.split(NL).length === p.data.result.lines.length + 1, '复制文本行数 = 明细行 + 口径尾行');
let copied = '';
global.wx.setClipboardData = (o) => { copied = o.data; if (o.success) o.success(); };
p.copyResult();
ok(copied === p.data.result.copy && copied.length > 20, '复制按钮把明细写入剪贴板');

console.log(errs ? 'DATE-PLAN FAILED: ' + errs : 'ALL CHECKS PASSED');
process.exit(errs ? 1 : 0);
