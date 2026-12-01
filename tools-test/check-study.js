// 学习速查类页面回归：桩接 Page/wx，驱动各页的一二级筛选、口诀联动与跨分区搜索。
// 覆盖 knowledge（学科常识）/ geo-ref（地理）/ body-ref（人体）三套二级速查，
// 以及 periodic 顶部口诀、lang-tool 限时练（四选一 + 错题回炉）。
// lang-ref（语言速查）已下线：纯清单类内容属 C 档，不再做条目回归。
// 运行：node tools-test/check-study.js
const fs = require('fs');
let errs = 0;
function ok(cond, msg) { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) errs++; }

global.wx = {
  env: { USER_DATA_PATH: '/tmp' },
  showToast() {}, showModal() {}, setClipboardData() {}, pageScrollTo() {},
  vibrateShort() {}, getStorageSync() { return ''; }, setStorageSync() {},
  getApp() { return {}; }
};
global.Page = function (cfg) { global.__pageCfg = cfg; };

function makeCtx() {
  const cfg = global.__pageCfg;
  const ctx = Object.create(null);
  Object.keys(cfg).forEach((k) => { ctx[k] = cfg[k]; });
  ctx.data = JSON.parse(JSON.stringify(cfg.data || {}));
  // 小程序的 setData(patch, callback) 在本批页面里被用来「写完再筛」，桩要跟着回调
  ctx.setData = function (patch, cb) {
    Object.keys(patch).forEach((key) => { if (key !== '__cb') ctx.data[key] = patch[key]; });
    if (typeof cb === 'function') cb();
  };
  return ctx;
}

// 页面可能已被拆进分包，所以按 app.json 的注册清单找目录，不写死 pages/tools 前缀
const APP = require('../app.json');
const ROOTS = ['../pages/tools/'].concat((APP.subPackages || []).map((s) => '../' + s.root + '/pages/'));
function pageRoot(dir) {
  // existsSync 走的是进程 cwd，require 走的是本文件目录，两者不同——必须用 __dirname 拼绝对路径判定
  return ROOTS.filter((r) => require('fs').existsSync(require('path').join(__dirname, r, dir, dir + '.js')))[0] || '../pages/tools/';
}

function load(dir, base) {
  const root = base || pageRoot(dir);
  const src = require(root + dir + '/' + dir + '-data');
  delete require.cache[require.resolve(root + dir + '/' + dir)];
  require(root + dir + '/' + dir);
  const ctx = makeCtx();
  ctx.onLoad();
  return { src, ctx };
}

// 共用同一套二级速查骨架，这里用一份断言跑多遍，避免只测一页的假绿。
function checkSecondLevel(label, dir, expectSubjects, minItems, opt) {
  const o = opt || {};
  const { src, ctx } = load(dir, o.base);
  const d = () => ctx.data;
  const pairs = new Set(src.items.map((i) => i.subject + '/' + i.cat));

  ok(src.subjects.length === expectSubjects && d().subjectTabs.length === expectSubjects,
    label + '：一级分块 ' + src.subjects.length + ' 个');
  ok(src.items.length >= minItems && d().totalCount === src.items.length,
    label + '：条目 ' + d().totalCount + ' 条（页面与数据一致）');
  ok(src.items.every((i) => i.subject && i.cat && i.title && i.badge), label + '：每条都有分区/分支/标题/徽章');
  ok(src.subjects.every((s) => s.cats.length && s.mnemonics.length >= 3), label + '：每个分区都有分支与 ≥3 条口诀');
  ok(src.subjects.every((s) => s.cats.every((c) => pairs.has(s.name + '/' + c))), label + '：无空分支');
  ok(src.subjects.every((s) => src.items.every((i) => s.cats.indexOf(i.cat) < 0 || i.subject === s.name)),
    label + '：分支名不跨分区串用');
  const titles = src.items.map((i) => i.subject + '/' + i.cat + '/' + i.title);
  ok(new Set(titles).size === titles.length, label + '：同分支内无重复标题');

  ok(d().activeSubject === src.subjects[0].name && d().activeCategory === '全部分支', label + '：默认落在第一个分区');
  ok(d().matchedCount === d().subjectTabs[0].n, label + '：首屏只出当前分区（' + d().matchedCount + '/' + d().subjectTabs[0].n + '）');
  const firstBatch = Math.min(24, d().matchedCount);
  ok(d().cards.length === firstBatch, label + '：首屏分批渲染 ' + firstBatch + ' 条（实际 ' + d().cards.length + '）');
  // 触底加载：迁移到无回弹 scroll-view 后回调名为 onScrollToLower（兼容旧的 onReachBottom）
  const reachLower = () => (ctx.onScrollToLower || ctx.onReachBottom).call(ctx);
  reachLower();
  ok(d().cards.length === Math.min(48, d().matchedCount), label + '：触底追加一批（实际 ' + d().cards.length + '）');
  let guard = 0;
  while (d().cards.length < d().matchedCount && guard++ < 20) reachLower();
  ok(d().cards.length === d().matchedCount, label + '：连续触底可渲染全部 ' + d().matchedCount + ' 条');

  // 切一级：分支列表、口诀、条数三者同步更换
  const second = src.subjects[1];
  ctx.selectSubject({ currentTarget: { dataset: { subject: second.name } } });
  ok(d().activeSubject === second.name && d().activeCategory === '全部分支' &&
    d().categories[1].name === second.cats[0] && d().matchedCount === d().subjectTabs.find((s) => s.name === second.name).n,
    label + '：切到「' + second.name + '」后分支复位、条数正确');
  ok(d().mnemonics.length === second.mnemonics.length && d().mnemonics.every((m) => m.t && m.d),
    label + '：口诀随分区更换（' + d().mnemonics.length + ' 条）');

  // 切二级：只筛当前分区内的该分支
  ctx.selectCategory({ currentTarget: { dataset: { category: second.cats[0] } } });
  ok(d().matchedCount === d().categories.find((c) => c.name === second.cats[0]).n &&
    d().cards.every((c) => c.cat === second.cats[0]), label + '：二级筛选生效（' + second.cats[0] + ' ' + d().matchedCount + ' 条）');

  // 关键词：跨全部分区搜，chip 置灰；清空后回到当前分区
  const word = o.word || src.items[0].title.slice(0, 2);
  ctx.onSearchInput({ detail: { value: word } });
  ok(d().searchAll === true && d().matchedCount >= 1, label + '：搜索「' + word + '」跨分区命中 ' + d().matchedCount + ' 条');
  ok(d().cards.every((c) => (c.badge + c.title + c.sub + c.desc + (c.note || '') + c.subject + c.cat).toLowerCase().indexOf(word.toLowerCase()) >= 0),
    label + '：搜索结果均含关键词');
  ctx.clearSearch();
  ok(d().searchAll === false && d().activeSubject === second.name && d().activeCategory === second.cats[0] &&
    d().cards.every((c) => c.subject === second.name && c.cat === second.cats[0]), label + '：清空关键词回到当前分区与分支');
  return { src, ctx };
}

// ---------- 学科常识速查：保留原有的学科专属断言 ----------
const know = checkSecondLevel('学科常识', 'knowledge', 6, 150, { base: '../pkg-edu/pages/' });
ok(know.src.subjects.some((s) => s.name === '数学' && s.mnemonics.length >= 3), '学科常识：数学有背诵口诀');

// ---------- 地理 / 人体 ----------
const geo = checkSecondLevel('地理速查', 'geo-ref', 3, 140);
// 省级行政区必须凑满 34 个，且六大区计数不能错
const provBranches = ['华北·东北', '华东', '中南', '西南', '西北'];
const provTotal = geo.src.items.filter((i) => provBranches.indexOf(i.cat) >= 0).length;
ok(provTotal === 34, '地理速查：省级行政区按六大区共 34 个（实际 ' + provTotal + '）');
ok(geo.src.items.filter((i) => i.cat === '华东').some((i) => i.title.indexOf('台湾') >= 0), '地理速查：省级区含台湾');
ok(geo.src.items.filter((i) => i.cat === '中南').some((i) => i.title.indexOf('香港') >= 0), '地理速查：省级区含香港');

const body = checkSecondLevel('人体科普', 'body-ref', 4, 80);
ok(body.src.items.some((i) => i.cat === '急救操作' && i.title.indexOf('心肺复苏') >= 0), '人体科普：含心肺复苏操作');
ok(body.src.items.some((i) => i.cat === '急症识别' && i.title.indexOf('中风') >= 0), '人体科普：含中风识别信号');
ok(body.src.items.some((i) => i.cat === '化验单指标'), '人体科普：含化验单指标分支');

ok(!fs.existsSync('pages/tools/lang-ref'), '语言速查页已下线（lang-ref 目录不留）');
ok(fs.readFileSync('pages/tools/study-hub/study-hub.js', 'utf8').indexOf('lang-ref') < 0,
  '学习速查：hub 不再列 lang-ref 入口');
ok(fs.readFileSync('app.json', 'utf8').indexOf('lang-ref') < 0, '学习速查：app.json 不再注册 lang-ref');

// ---------- 旅行对话手册（分包 pkg-travel，二级 + 分批 + 应答提示） ----------
const travelPage = checkSecondLevel('旅行对话', 'travel-talk', 8, 320,
  { base: '../pkg-travel/pages/', word: '退税' });
ok(travelPage.src.items.every((i) => i.note && i.note.length >= 8), '旅行对话：每条都有应答提示');
ok(travelPage.ctx.data.cards.every((c) => c.copy.indexOf(c.title) === 0 && c.copy.indexOf('谐音：') >= 0),
  '旅行对话：拷贝内容为句子 + 释义 + 谐音分行');
ok(travelPage.src.subjects.every((s) => travelPage.src.items.filter((i) => i.subject === s.name).length >= 38),
  '旅行对话：每个场景 ≥38 句');
// 本批新增的 8 个二级分支必须真有句子（只改 cats 不加条目算未完成）
ok(['海关与申报', '接驳与停车', '外带与打包', '骑行与步行', '免税与电子', '儿童与慢病', '灾害与避险', '排队与讲解']
  .every((c) => travelPage.src.items.filter((i) => i.cat === c).length >= 8),
  '旅行对话：8 个新增分支各 ≥8 句');
ok(travelPage.src.subjects.reduce((a, s) => a + s.cats.length, 0) === 42 && travelPage.src.subjects.length === 8,
  '旅行对话：8 场景 42 分支');
// 谐音用字：不混英文字母、不带连字符，且不出现难读 / 多音易读错的字
ok(travelPage.src.items.every((i) => !/[A-Za-z]/.test(i.desc.replace(/_{2,}/g, ''))),
  '旅行对话：谐音不再夹杂英文字母');
ok(travelPage.src.items.every((i) => i.desc.indexOf('-') < 0), '旅行对话：谐音已去掉连字符');
ok(travelPage.src.items.every((i) => !/[吹穿忒尉麟绰卜踹咋哟娄俘剖嚼掏拆骚射]/.test(i.desc)),
  '旅行对话：谐音已换掉难读字');

// ---------- 元素周期表：顶部背诵口诀 ----------
const per = require('../pkg-ref-life/pages/periodic/periodic-data');
const perWxml = fs.readFileSync('pkg-ref-life/pages/periodic/periodic.wxml', 'utf8');
ok(per.items.length === 118 && per.items.every((it, i) => it.Z === i + 1), '元素周期表：1-118 连续无缺号');
ok(per.mnemonics.length >= 6 && per.mnemonics.every((m) => m.t && m.d), '元素周期表：顶部口诀 ' + per.mnemonics.length + ' 条');
ok(perWxml.indexOf('mn-card') >= 0 && perWxml.indexOf('mnemonics') >= 0, '元素周期表：口诀卡已接入页面顶部');

// 口诀要求“给全”：逐周期 1–118 全序、镧系/锕系 15 个、八个主族同族，均需与数据表一致
// 先把口诀文本里的标点/空格/元素符号洗掉，只留汉字，再拿数据表拼出的连续序列去比对
function zh(s) { let out = ''; for (const ch of String(s)) { const c = ch.charCodeAt(0); if (c >= 0x4e00 && c <= 0x9fa5) out += ch; } return out;
}
const mnAll = per.mnemonics.map((m) => zh(m.d)).join('\n');
const perJs = fs.readFileSync('pkg-ref-life/pages/periodic/periodic.js', 'utf8');
const runs = [[1, 2], [3, 10], [11, 18], [19, 36], [37, 54], [55, 86], [87, 103]];
ok(runs.every((ab) => mnAll.indexOf(zh(per.items.slice(ab[0] - 1, ab[1]).map((i) => i.cn).join(''))) >= 0),
  '元素周期表：口诀给全 1–103 逐周期顺序（含镧系/锕系插位）');
ok(['镧系', '锕系'].every((cat) => mnAll.indexOf(zh(per.items.filter((i) => i.cat === cat).map((i) => i.cn).join(''))) >= 0),
  '元素周期表：镧系/锕系各 15 个逐个列出');
ok(per.mnemonics.some((m) => m.d.indexOf('Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og') >= 0),
  '元素周期表：104–118 以符号给全');
ok(['氢锂钠钾铷铯钫', '铍镁钙锶钡镭', '硼铝镓铟铊', '碳硅锗锡铅', '氮磷砷锑铋', '氧硫硒碲钋', '氟氯溴碘砹', '氦氖氩氪氙氡']
  .every((fam) => mnAll.indexOf(zh(fam)) >= 0), '元素周期表：IA–VIIA 与 0 族同族全列');
ok(per.mnemonics.length === 18, '元素周期表：整套口诀 ' + per.mnemonics.length + ' 条（成体系，含读音与符号两节）');
// 口诀要「给全」而且不能只给前几句：逐周期、镧系/锕系、主族之外，生僻字读音与易混符号也得逐项到位
const mn17 = (per.mnemonics.filter((m) => m.t.indexOf('⑰') === 0)[0] || { d: '' }).d;
const mn18 = (per.mnemonics.filter((m) => m.t.indexOf('⑱') === 0)[0] || { d: '' }).d;
const rare = per.items.filter((i) => i.cat === '镧系' || i.cat === '锕系').map((i) => i.cn);
ok(rare.length === 30 && rare.every((cn) => mn17.indexOf(cn + ' ') >= 0), '元素周期表：镧系/锕系 30 个生僻字逐字标音');
ok(/铪 há/.test(mn17) && /钫 fāng/.test(mn17) && /钷 pǒ/.test(mn17) && /钬 huǒ/.test(mn17) && /铀 yóu/.test(mn17) && /钋 pō/.test(mn17),
  '元素周期表：易读错字音已订正（铪 há、钷 pǒ、钬 huǒ、钚在化学里读 bù 不读 pō）');
ok(['Na 钠', 'Nb 铌', 'Ni 镍', 'S 硫', 'Sn 锡', 'Sb 锑', 'Si 硅', 'Se 硒', 'Ac 锕', 'Ag 银', 'B 硼', 'Br 溴']
  .every((s) => mn18.indexOf(s) >= 0) && !/Sb 锝/.test(mn18), '元素周期表：易混符号逐对给出中文名（Sb 是锑不是锝）');
ok(per.mnemonics.filter((m) => /谐音/.test(m.d) || /\u300c[^\u300d]{4,}\u300d/.test(m.d)).length >= 9,
  '元素周期表：逐周期口诀都配了谐音串（不只给前几句）');
ok(per.mnemonics.every((m) => /^[\u2460-\u247E]?\s*\S/.test(m.t)) && /H 1、He 4/.test(JSON.stringify(per.mnemonics)),
  '元素周期表：含相对原子质量整数速记');
ok(perJs.indexOf('toggleMn') >= 0 && perWxml.indexOf('mnOpen') >= 0, '元素周期表：口诀过长可整体收起');
ok(/toggleOne\(e\)/.test(perJs) && /mnAll/.test(perJs) && perWxml.indexOf('mn-brief') >= 0 && perWxml.indexOf('全部展开') >= 0 && /open: i === 0/.test(perJs),
  '元素周期表：默认逐条折叠（只占一行一条）+ 全部展开/收起，不再把元素列表顶走');
ok(fs.readFileSync('pages/tools/study-hub/study-hub.js', 'utf8').indexOf('travel-talk') < 0,
  '学习速查：旅行对话手册已拆为独立入口，hub 不再重复列');

// ---------- 语言练习：限时四选一 ----------
// 真实定时器换成手动 flush，答题后的“下一题”靠 later 推进
const queue = [];
const realSetTimeout = global.setTimeout;
const realSetInterval = global.setInterval;
global.setTimeout = (fn) => { queue.push(fn); return 0; };
global.setInterval = () => 0;
global.clearTimeout = () => {};
global.clearInterval = () => {};
function flush() { const list = queue.splice(0, queue.length); list.forEach((fn) => fn()); }
function clearQueue() { queue.length = 0; }

const lt = load('lang-tool');
const L = lt.ctx;
function pickRight() { const i = L.data.opts.findIndex((o) => o.right); L.pick({ currentTarget: { dataset: { i: String(i) } } }); }
function pickWrong() { const i = L.data.opts.findIndex((o) => !o.right); L.pick({ currentTarget: { dataset: { i: String(i) } } }); }

ok(L.data.poolTotal === 101 && L.data.scopeNames.length === 4, '语言练习：假名池 ' + L.data.poolTotal + ' 个、范围四档');
L.startRound();
ok(L.data.quizOn === true && L.data.total === 10 && L.data.opts.length === 4, '语言练习：默认一轮 10 题、四选一');
ok(L.data.opts.filter((o) => o.right).length === 1, '语言练习：四个选项里只有一个正确');
ok(L.data.opts[0].text !== L.data.opts[1].text && new Set(L.data.opts.map((o) => o.text)).size === 4, '语言练习：选项不重复');
for (let n = 0; n < 10 && L.data.quizOn; n++) { pickRight(); flush(); }
ok(L.data.done === true && L.data.rightFirst === 10 && L.data.acc === 100, '语言练习：全部首答对时得分 10/10');
ok(L.data.masteredCount === 10 && L.data.wrongList.length === 0, '语言练习：答对计入掌握进度');

L.setData({ quizOn: false, done: false });
L.startRound();
for (let n = 0; n < 34 && L.data.quizOn; n++) { pickWrong(); flush(); }
ok(L.data.done === true, '语言练习：连错三次就跳过，不会死卡在同一个假名上');
ok(L.data.wrongList.length === 10 && L.data.acc === 0, '语言练习：错字全部进错题本（' + L.data.wrongList.length + ' 个）');
ok(L.data.streak === 0 && L.data.masteredCount === 10, '语言练习：答错不计连击、也不虚报掌握（仍 ' + L.data.masteredCount + '）');
L.practiceWrong();
ok(L.data.quizOn === true && L.data.total === 10, '语言练习：「只练错这几个」重开一轮（' + L.data.total + ' 题）');
for (let n = 0; n < 10 && L.data.quizOn; n++) { pickRight(); flush(); }
ok(L.data.done === true && L.data.rightFirst === 10 && L.data.masteredCount === 20, '语言练习：错字回炉后可一次清完');

// 已掌握的字再答错，要退回未掌握
clearQueue();
const probe = L.scopePool()[0];
const pkey = L.keyOf(probe);
L.mastered = L.mastered.filter((m) => m !== pkey);   // 先保证只有一份，否则答错只删一个、断言会假红
L.mastered.push(pkey);
L._pool = L.scopePool(); L._pending = [probe]; L._miss = {}; L._wrong = []; L._firstRight = 0; L._count = 0;
L.setData({ quizOn: true });
L.ask();
pickWrong(); flush();
ok(!L.isMastered(probe) && L.data.wrongList.length === 1, '语言练习：答错后该假名退回未掌握并进错题本');
L.quitRound();
L.setData({ scope: '拗音' });
ok(L.scopePool().every((k) => k.hi.length > 1) && L.scopePool().length >= 20, '语言练习：范围筛选只给该组假名（拗音 ' + L.scopePool().length + ' 个）');
global.setTimeout = realSetTimeout;
global.setInterval = realSetInterval;

console.log(errs ? 'ERRORS: ' + errs : 'ALL CHECKS PASSED');
process.exit(errs ? 1 : 0);
