// 随机抽签回归：用虚拟时钟驱动两段式开奖（同转 → 同时定格 → 整体落位）。
// 覆盖：一次全部模式 N 个名字同转同停、定格帧就是真正中签者、整批一次落位、
//       不重复模式不丢不重、允许重复可超员、依次模式逐个中签、改参数打断旧队列、复制与缓存。
let errs = 0;
function ok(cond, msg) { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) errs++; }

const NL = String.fromCharCode(10);

/* ---------- 虚拟时钟：setTimeout 入队，Date.now 读假时间 ---------- */
let clock = 0;
let seq = 0;
let queue = [];
global.setTimeout = function (fn, ms) { const id = ++seq; queue.push({ id, at: clock + (ms || 0), fn }); return id; };
global.clearTimeout = function (id) { queue = queue.filter((t) => t.id !== id); };
Date.now = function () { return clock; };
// 推进到 ms 之后，按时间顺序执行落在区间内的回调
function advance(ms) {
  const until = clock + ms;
  let guard = 0;
  while (guard++ < 5000) {
    queue.sort((a, b) => a.at - b.at || a.id - b.id);
    if (!queue.length || queue[0].at > until) break;
    const t = queue.shift();
    clock = t.at;
    t.fn();
  }
  clock = until;
}
function pending() { return queue.length; }

/* ---------- wx 桩 ---------- */
const MEM = {};
let clip = '';
let toasts = [];
let scrolls = 0;
let buzzes = [];
global.wx = {
  showToast(o) { toasts.push(o.title); },
  showLoading() {}, hideLoading() {},
  setStorageSync(k, v) { MEM[k] = v; },
  getStorageSync(k) { return MEM[k] === undefined ? '' : MEM[k]; },
  removeStorageSync(k) { delete MEM[k]; },
  setClipboardData(o) { clip = o.data; if (o.success) o.success(); },
  vibrateShort(o) { buzzes.push((o && o.type) || 'short'); },
  pageScrollTo() { scrolls++; }
};
global.Page = function (cfg) { global.__pageCfg = cfg; };

require('../pages/tools/random-draw/random-draw');
const CK = require('../config/app-config').storageKeys.toolCachePrefix + 'random-draw';
const cfg = global.__pageCfg;
const p = Object.create(null);
Object.keys(cfg).forEach((k) => { p[k] = cfg[k]; });
p.data = JSON.parse(JSON.stringify(cfg.data || {}));
p.setData = function (patch) {
  Object.keys(patch).forEach((k) => {
    const m = /^(\w+)\[(\d+)\]\.(\w+)$/.exec(k);
    if (m) { p.data[m[1]][parseInt(m[2], 10)][m[3]] = patch[k]; return; }
    p.data[k] = patch[k];
  });
};

const NAMES = ['张三', '李四', '王五', '赵六', '钱七', '孙八'];
function roster(text) { p.onRoster({ detail: { value: text } }); }
function tap() { p.actionDraw(); }
function clearAll() { p.clearRoster(); queue = []; }

// ---------- 0. 初始态与名单解析 ----------
p.onLoad();
ok(p.data.drawing === false && p.data.result.length === 0 && p.data.rollingSlots.length === 0, '初始未开奖，结果区与转动坑位都为空（走空态引导）');
roster('张三, 李四、王五；钱七' + NL + '孙八' + NL + '张三');
ok(p.data.count === 5, '逗号/顿号/分号/换行混排并去重后识别 5 人（末尾张三被去重）：' + p.data.count);
roster(NAMES.join(NL));
ok(p.data.count === 6, '每行一个姓名同样识别 6 人');

// ---------- 1. 一次全部抽出：定格帧就是真正中签者 ----------
clearAll();
roster(NAMES.join(NL));
p.setMode({ currentTarget: { dataset: { mode: 'all' } } });
p.onN({ detail: { value: '3' } });
tap();
ok(p.data.drawing === true && p.data.result.length === 0, '点开始抽签立刻进入滚动期，此时结果仍为空');
ok(p.data.rollingSlots.length === 3 && p.data.rollCount === 3, '一次全部模式：3 个名字同转（不是只转 1 个）');
ok(p.data.rollingSlots.every((x) => NAMES.indexOf(x) >= 0), '跳动中的每个坑位都是名单内姓名');
ok(p.data.rollFont === 34 && p.data.rollFont < 44, '同转个数越多字号逐级缩小：' + p.data.rollFont);
ok(scrolls === 1, '开奖瞬间自动滚回顶部，结果区在名单上方');
ok(pending() > 0, '滚动期存在待执行的定时器（不停顿就直接结束）');
advance(700);
ok(p.data.drawing === true && p.data.settle === false && p.data.result.length === 0, '1.3 秒滚动未结束前仍是跳动状态、结果不落位');
advance(700);
ok(p.data.settle === true, '定格阶段 settle 置位，名字放大坐实');
const froze = p.data.rollingSlots.slice();
ok(froze.length === 3 && froze.every((x) => NAMES.indexOf(x) >= 0), '定格同时显示 3 个名单内姓名：' + froze.join('·'));
ok(buzzes[0] === 'heavy', '定格时给一次重震动：' + buzzes[0]);
ok(p.data.result.length === 0, '定格停顿期间结果还没开始落位（先看清再落）');
advance(900);
ok(p.data.result.length === 3, '停顿结束后一次性整体落位（3 条一起出，不逐条等）：' + p.data.result.length);
ok(p.data.result.map((r) => r.name).join('·') === froze.join('·'), '落位结果与刚定格的 3 个名字一致');
ok(p.data.drawing === false && p.data.settle === false && p.data.rollingSlots.length === 0, '落位后退出开奖并清空坑位');
ok(p.data.result.map((r) => r.no).join(',') === '1,2,3', '序号连续：' + p.data.result.map((r) => r.no).join(','));
ok(new Set(p.data.result.map((r) => r.name)).size === 3, '关闭重复时 3 个结果互不相同');
ok(toasts[toasts.length - 1] === '共 3 人中签', '整体落位后提示中签人数：' + toasts[toasts.length - 1]);
ok(pending() === 0, '队列已清空，没有残留定时器');

// ---------- 2. 不重复模式：结果必须来自洗牌后的名单、不丢不重 ----------
clearAll();
roster(NAMES.join(NL));
p.onN({ detail: { value: '6' } });
tap();
advance(5000);
ok(p.data.result.length === 6, '抽满 6 人得到 6 条');
ok(p.data.result.map((r) => r.name).sort().join(',') === NAMES.slice().sort().join(','), '6 人全中且每人恰好一次');
ok(new Set(p.data.result.map((r) => r.name)).size === 6, '不重复模式无重名');

// ---------- 3. 参数校验 ----------
clearAll();
roster(NAMES.join(NL));
p.onN({ detail: { value: '7' } });
toasts = [];
tap();
ok(toasts[0].indexOf('不能超过名单总数') >= 0, '不重复时抽取数超员被拦：' + toasts[0]);
ok(p.data.drawing === false, '拦截后不进入开奖');
p.onN({ detail: { value: '0' } });
toasts = [];
tap();
ok(toasts[0] === '抽取人数不合法', '抽取数为 0 时报不合法');
clearAll();
toasts = [];
tap();
ok(toasts[0] === '请先输入名单', '空名单点击提示先输入名单');

// ---------- 4. 允许重复：可超过名单人数，允许同名 ----------
clearAll();
roster(NAMES.join(NL));
p.toggleDup();
ok(p.data.allowDup === true, '允许重复开关已开');
p.onN({ detail: { value: '9' } });
tap();
advance(5000);
ok(p.data.result.length === 9, '允许重复时可抽 9 次（超过 6 人）：' + p.data.result.length);
ok(p.data.result.every((r) => NAMES.indexOf(r.name) >= 0), '重复抽取仍全部落在名单内');

// ---------- 5. 依次逐个抽取 ----------
clearAll();
p.toggleDup();          // 关回不重复
roster(NAMES.join(NL));
p.setMode({ currentTarget: { dataset: { mode: 'seq' } } });
p.onN({ detail: { value: '3' } });
ok(p.data.seqActive === false && p.data.left === 0, '切到依次模式后本轮未开局');
tap();
advance(2500);
const first = p.data.result.length === 1 ? p.data.result[0].name : '';
ok(p.data.result.length === 1 && p.data.seqActive === true, '第一次点击只落 1 条并开局');
ok(p.data.left === 5, '不重复时剩余可抽人数递减：' + p.data.left);
tap();
advance(2500);
ok(p.data.result.length === 2 && p.data.result[1].name !== first, '第二次抽到不同的人');
ok(p.data.left === 4, '剩余人数记为 4');
tap();
advance(2500);
ok(p.data.result.length === 3, '第三次抽满 3 个');
ok(toasts[toasts.length - 1] === '已抽满 3 个', '抽满时提示：' + toasts[toasts.length - 1]);
tap();
advance(2500);
ok(p.data.result.length === 1, '抽满后再点自动开新一轮，结果重新计数：' + p.data.result.length);
const used = [p.data.result[0].name];
tap(); advance(2500);
tap(); advance(2500);
ok(p.data.result.length === 3 && new Set(p.data.result.map((r) => r.name)).size === 3, '一轮内逐个抽取互不重复');

// ---------- 6. 中途改参数要打断旧队列 ----------
clearAll();
roster(NAMES.join(NL));
p.setMode({ currentTarget: { dataset: { mode: 'all' } } });
p.onN({ detail: { value: '4' } });
tap();
advance(500);
ok(pending() > 0 && p.data.drawing === true, '再次开奖进入滚动期');
p.onN({ detail: { value: '2' } });
ok(pending() === 0 && p.data.drawing === false && p.data.result.length === 0, '改抽取数立刻清掉待落位队列');
advance(6000);
ok(p.data.result.length === 0, '旧队列不会在改参数后继续塞名字');
tap();
advance(6000);
ok(p.data.result.length === 2, '按新的抽取数重新开奖为 2 条');

// ---------- 7. 复制与缓存 ----------
clip = '';
p.copyResult();
const lines = clip.split(NL);
ok(lines.length === 2 && /^1\. /.test(lines[0]) && /^2\. /.test(lines[1]), '复制结果为「序号. 姓名」两行：' + JSON.stringify(clip));
clearAll();
toasts = [];
p.copyResult();
ok(toasts[0] === '还没有抽签结果', '无结果时复制被拦');
roster(NAMES.join(NL));
clip = '';
p.copyRoster();
ok(clip.split(NL).length === 6, '复制名单为去重后的每行一人');
p.saveRoster();
ok(MEM[CK] && MEM[CK].roster === NAMES.join(NL), '名单写入本地缓存');
const before = MEM[CK];
MEM[CK] = before;
p.onLoad();
ok(p.data.roster === NAMES.join(NL) && p.data.count === 6, '重进页面自动恢复名单');

// ---------- 8. 展示层与入口 ----------
ok(typeof p.settle === 'undefined', 'settle 只作为数据状态存在，不与方法重名');
ok(typeof p._roll === 'function' && typeof p._land === 'function' && typeof p.stopAnim === 'function'
  && typeof p.setMode === 'function' && typeof p.toggleDup === 'function' && typeof p.resetRound === 'function'
  && typeof p.copyResult === 'function' && typeof p.copyRoster === 'function' && typeof p.saveRoster === 'function'
  && typeof p.onLoad === 'function' && typeof p.onUnload === 'function', '交互方法齐全');
const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'pages/tools/random-draw/random-draw.js'), 'utf8');
const tpl = require('fs').readFileSync(require('path').join(__dirname, '..', 'pages/tools/random-draw/random-draw.wxml'), 'utf8');
ok(src.indexOf('clearInterval') < 0, '已弃用 setInterval 逐帧方案，改为可中断的定时器链');
ok(/settle:\s*true/.test(src), '存在定格阶段');
ok(/_rollAll[\s\S]*_landAll/.test(src) && src.indexOf("this._picked.map(p => p.name)") >= 0, '一次全部模式：同转、同定格、整体落位');
ok(tpl.indexOf('wx:for="{{rollingSlots}}"') >= 0, '模板：转动区按坑位个数循环渲染多个名字');
ok(/class="roll-dot">·<\/text>/.test(tpl), '模板：多个名字之间用「·」分隔（张三·李四·王五）');
ok(tpl.indexOf('style="font-size: {{rollFont}}rpx;"') >= 0, '模板：字号随同转个数下发，名字不撑破卡片');
ok(tpl.indexOf("rollCount > 1 ? 'multi'") >= 0, '模板：多名字时切换横排样式');
ok(tpl.indexOf('{{!drawing && !settle && !result.length}}') >= 0, '模板：结果区常驻并保留空态引导');
p.onUnload();

console.log(errs ? errs + ' CHECKS FAILED' : 'ALL CHECKS PASSED');
process.exit(errs ? 1 : 0);
