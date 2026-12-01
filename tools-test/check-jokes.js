// 笑话大全逻辑回归（需求 24 改造后）：80 条精选库的页签计数与空类过滤、分类切换、
// 列表分批渲染与触底追加、关键词搜索、滑动切条、转发路径、自建增删后的计数联动、
// 以及笑话库换血后本地缓存里的失效收藏 id 被洗掉。
// 跑法：node tools-test/check-jokes.js
const NL = String.fromCharCode(10);
let errs = 0;
function ok(cond, msg) { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) errs++; }
function eq(a, b, msg) { ok(JSON.stringify(a) === JSON.stringify(b), msg + ' 实际 ' + JSON.stringify(a)); }

/* ---------- wx 桩 ---------- */
const MEM = {};
const toasts = [];
global.wx = {
  showToast(o) { toasts.push(o.title); },
  showLoading() {}, hideLoading() {},
  getStorageSync(k) { return MEM[k] === undefined ? '' : MEM[k]; },
  setStorageSync(k, v) { MEM[k] = v; },
  removeStorageSync(k) { delete MEM[k]; },
  setClipboardData(o) { if (o.success) o.success(); },
  showModal(o) { if (o.success) o.success({ confirm: true }); },
  vibrateShort() {}, pageScrollTo() {}
};

/* ---------- 真实加载页面 ---------- */
global.Page = function (cfg) { global.__pageCfg = cfg; };
require('../pkg-ref-life/pages/jokes/jokes');
const cfg = global.__pageCfg;
const data = require('../pkg-ref-life/pages/jokes/jokes-data');
const storage = require('../utils/storage');
const BATCH = 20;

function mkCtx() {
  const ctx = Object.create(null);
  Object.keys(cfg).forEach(function (k) { ctx[k] = cfg[k]; });
  ctx.data = JSON.parse(JSON.stringify(cfg.data || {}));
  ctx.setData = function (patch, cb) {
    Object.keys(patch).forEach(function (k) { ctx.data[k] = patch[k]; });
    if (cb) cb();
  };
  return ctx;
}
const ev = function (dataset) { return { currentTarget: { dataset: dataset } }; };
const touch = function (x) { return { changedTouches: [{ clientX: x }] }; };
const chipOf = function (ctx, id) { return ctx.data.chips.filter(function (c) { return c.id === id; })[0]; };

/* ---------- 1. 内置库结构 ---------- */
eq(data.jokes.length, 80, '内置精选 80 条');
eq(data.categories.length, 6, '6 个分类');
ok(data.jokes.every(function (j) { return j.id && j.cat && j.text && /^(j\d{3})$/.test(j.id); }), '每条 id/cat/text 完整且 id 形如 j001');
ok(!data.jokes.some(function (x, i) { return data.jokes.findIndex(function (y) { return y.id === x.id; }) !== i; }), 'id 无重复');
ok(data.jokes.filter(function (j) { return j.text.indexOf(NL) > 0; }).length >= 40, '过半条目自带对白分行（配合 pre-wrap 显示）');

/* ---------- 2. 首次进入：全部页签 + 计数 + 随机起始条 ---------- */
let p = mkCtx();
p.onLoad({});
ok(p.data.cur && p.data.pos >= 1 && p.data.pos <= 80, '进页起始条落在 1–80 之间（不再固定第 1 条）');
const starts = [];
for (let i = 0; i < 60; i++) { const q = mkCtx(); q.onLoad({}); starts.push(q.data.cur.id); }
ok(new Set(starts).size >= 20, '60 次进页起始条至少出现 20 个不同条目（实际 ' + new Set(starts).size + '）');
const hitFirst = starts.filter(function (id) { return id === 'j001'; }).length;
ok(hitFirst <= starts.length / 6, '不再永远停在第一条（60 次中 j001 命中 ' + hitFirst + ' 次）');
eq(p.data.total, 80, '全部列表 80 条');
ok(p.data.pos >= 1, '位置从 1 起算');
eq(chipOf(p, 'all').n, 80, '「全部」页签计数 80');
const cats = data.categories.map(function (c) { return data.jokes.filter(function (j) { return j.cat === c.id; }).length; });
eq(data.categories.map(function (c) { return chipOf(p, c.id).n; }), cats, '各分类页签计数与数据一致');
eq(p.data.chips.length, data.categories.length + 3, '页签 = 全部 + 6 分类 + 收藏 + 我的');
ok(p.data.chips.every(function (c) { return c.id === 'fav' || c.id === 'mine' || c.n > 0; }), '除收藏/我的外无空页签');

/* ---------- 3. 分类切换与环绕翻页 ---------- */
p.setCat(ev({ cat: 'cold' }));
eq([p.data.cat, p.data.total], ['cold', cats[5]], '切到冷笑话：条数与库一致');
eq(p.data.cur.catName, '冷笑话', '分类名回显');
const coldPos = p.data.pos;
p.prev(); eq(p.data.pos, coldPos === 1 ? cats[5] : coldPos - 1, '上一条（首条往前环绕到末条）');
p.next(); eq(p.data.pos, coldPos, '下一条回到随机起点');
p.setCat(ev({ cat: 'hot' }));
const hotStarts = [];
for (let i = 0; i < 40; i++) { const q = mkCtx(); q.onLoad({}); q.setCat(ev({ cat: 'cold' })); hotStarts.push(q.data.pos); }
ok(new Set(hotStarts).size >= 4, '切分类同样随机起始（40 次出现 ' + new Set(hotStarts).size + ' 个起点）');
p.setCat(ev({ cat: 'cold' }));
p.setData({ pos: 1 });
p.prev(); eq(p.data.pos, cats[5], '首条再往前环绕到末条');
p.next(); eq(p.data.pos, 1, '末条再往后环绕回首条');
p.setCat(ev({ cat: 'fav' }));
ok(p.data.cur === null && p.data.errorMsg !== '', '无收藏时进「收藏」清空卡片并给空态提示');

/* ---------- 4. 列表视图分批渲染 ---------- */
p = mkCtx(); p.onLoad({});
p.switchView();
eq([p.data.view, p.data.listShown.length, p.data.listTotal], ['list', BATCH, 80], '进列表只渲染首批 20 条');
p.onReachBottom(); p.onReachBottom(); p.onReachBottom();
eq(p.data.listShown.length, 80, '触底 3 次后铺满 80 条');
p.onReachBottom();
eq(p.data.listShown.length, 80, '已到底不再追加');
ok(new Set(p.data.listShown.map(function (x) { return x.id; })).size === 80, '分批追加不重复、不遗漏');
ok(p.data.listShown[0].id === 'j001' && p.data.listShown[79].id === 'j080', '批次拼接后顺序与库一致');

/* ---------- 5. 关键词搜索 ---------- */
p.onKey({ detail: { value: '老师' } });
const hit = data.jokes.filter(function (j) { return j.text.indexOf('老师') >= 0; }).length;
eq(p.data.listTotal, hit, '搜索「老师」命中数与库一致（' + hit + '）');
ok(p.data.listShown.length <= BATCH, '搜索结果同样分批');
p.clearKey();
eq(p.data.listTotal, 80, '清空关键词回到全量');
p.openListItem(ev({ id: 'j005' }));
eq([p.data.view, p.data.cur.id], ['card', 'j005'], '点列表项回卡片并定位');

/* ---------- 6. 滑动切条（阈值 60px） ---------- */
const pos0 = p.data.pos;
p.onTouchStart(touch(300)); p.onTouchEnd(touch(250));
eq(p.data.pos, pos0, '位移不足 60px 不切条');
p.onTouchStart(touch(300)); p.onTouchEnd(touch(150));
eq(p.data.pos, pos0 + 1 > p.data.total ? 1 : pos0 + 1, '左滑切下一条');
p.onTouchStart(touch(150)); p.onTouchEnd(touch(300));
eq(p.data.pos, pos0, '右滑回上一条');
p.onTouchEnd(touch(600));
eq(p.data.pos, pos0, '无 touchstart 起点时不误触发');

/* ---------- 7. 转发路径 ---------- */
const share = p.onShareAppMessage();
ok(share.path === '/pkg-ref-life/pages/jokes/jokes?j=' + p.data.cur.id, '卡片态转发带该条直达链接');
ok(share.title.length <= 40 && share.title.indexOf(NL) < 0, '转发标题取首行且不超 40 字');
p.setData({ cur: null });
eq(p.onShareAppMessage().path, '/pkg-ref-life/pages/jokes/jokes?r=1', '无当前条时转发进页随机');

/* ---------- 8. 分享链接直达 / 随机入口 ---------- */
p = mkCtx(); p.onLoad({ j: 'j007' });
eq([p.data.cur.id, p.data.total, p.data.view], ['j007', 80, 'card'], '带 ?j= 进来直接定位第 7 条');
p = mkCtx(); p.onLoad({ j: 'j999' });
ok(p.data.cur && p.data.cur.id !== 'j999', '失效的分享 id 退回随机起始条不白屏');
p = mkCtx(); p.onLoad({ r: '1' });
ok(p.data.cur && p.data.pos >= 1, '带 ?r= 进来随机一条');

/* ---------- 9. 自建条目增删改与计数联动 ---------- */
p = mkCtx(); p.onLoad({});
p.openAdd();
p.setData({ addText: '这是一条用于回归测试的自建笑话。' + NL + '第二行对白。' });
p.saveAdd();
const mineId = p._custom[0].id;
eq([p.data.mineList.length, chipOf(p, 'mine').n, chipOf(p, 'all').n], [1, 1, 81], '写一条后：我的面板/页签计数/全部计数同步');
p.editMine(ev({ id: mineId }));
eq([p.data.editId, p.data.addText.indexOf(NL) > 0], [mineId, true], '编辑回填原文本且保留分行');
p.setData({ addText: '改过的自建笑话内容。' });
p.saveAdd();
eq(p._custom[0].text, '改过的自建笑话内容。', '编辑保存替换原条');
eq(chipOf(p, 'all').n, 81, '编辑不改变计数');
p.setCat(ev({ cat: 'mine' }));
eq(p.data.cur, null, '进「我的」不占用卡片位');
p.removeMine(ev({ id: mineId }));
eq([p.data.mineList.length, chipOf(p, 'all').n], [0, 80], '删除后计数回落');

/* ---------- 10. 库换血后的失效收藏清洗 ---------- */
storage.setToolCache('jokes', { custom: [{ id: 'u1', cat: 'mine', text: '保留的自建笑话' }], fav: ['j001', 'j999', 'u1', 'gone-1'] });
p = mkCtx(); p.onLoad({});
eq(p.data.favCount, 2, '失效收藏 id 被洗掉（只留 j001 与自建 u1）');
eq(p._fav, ['j001', 'u1'], '收藏顺序保持');
p.setCat(ev({ cat: 'fav' }));
eq(p.data.total, 2, '收藏页签按清洗后的列表展示');
ok(p.data.cur.id === 'j001' || p.data.cur.id === 'u1', '收藏页签起始条取自收藏列表');
eq(storage.getToolCache('jokes').fav, ['j001', 'u1'], '清洗结果回写本地缓存');

/* ---------- 11. 收藏开关 ---------- */
p.toggleFav();
eq([p.data.curFaved, p.data.favCount], [false, 1], '取消当前条收藏后计数回落');
p.toggleFav();
eq([p.data.curFaved, p.data.favCount], [true, 2], '再点回来');
p.copyCur();
ok(p.data.copied === true, '复制成功走按钮态联动（copied=true，已取代旧 Toast）');

console.log(errs ? 'ERRORS: ' + errs : 'ALL CHECKS PASSED');
process.exit(errs ? 1 : 0);
