// 配色美学（pkg-color 分包新工具）+ 颜色转换改造的回归：
// 词表结构与色值合法性、色彩计算（亮度/对比度/角色分配）、页面过滤分批与收藏持久化、
// 复制文本格式、两页互跳与注册一致性（分包声明、目录 path、图标、组数常量）。
// 跑法：node tools-test/check-palette.js
const fs = require('fs');
const NL = String.fromCharCode(10);
let errs = 0;
function ok(cond, msg) { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) errs++; }
function eq(a, b, msg) { ok(JSON.stringify(a) === JSON.stringify(b), msg + ' 实际 ' + JSON.stringify(a)); }
const R = (p) => fs.readFileSync(__dirname + '/../' + p, 'utf8');

/* ---------- 1. 词表结构 ---------- */
const source = require('../pkg-color/pages/palette/palette-data');
const HEX = /^#[0-9A-F]{6}$/;
ok(source.palettes.length >= 80, '配色美学：配色组数 ≥80（实际 ' + source.palettes.length + '）');
ok(source.cats.length >= 10, '配色美学：风格分类 ≥10（实际 ' + source.cats.length + '）');
ok(source.palettes.every((p) => /^p\d{3}$/.test(p.id)), '配色美学：id 形如 p001');
ok(new Set(source.palettes.map((p) => p.id)).size === source.palettes.length, '配色美学：id 无重复');
ok(new Set(source.palettes.map((p) => p.name)).size === source.palettes.length, '配色美学：组名无重复');
ok(source.palettes.every((p) => p.colors.length >= 4 && p.colors.length <= 6), '配色美学：每组 4–6 个色值');
ok(source.palettes.every((p) => p.colors.every((c) => HEX.test(c))), '配色美学：色值全为大写 6 位 HEX');
ok(source.palettes.every((p) => new Set(p.colors).size === p.colors.length), '配色美学：组内色值不重复');
ok(source.palettes.every((p) => p.scene && p.scene.length >= 4 && p.scene.length <= 20), '配色美学：场景说明 4–20 字');
ok(source.cats.every((c) => source.palettes.filter((p) => p.cat === c).length >= 8), '配色美学：每个风格分类 ≥8 组');
ok(source.palettes.every((p) => source.cats.indexOf(p.cat) >= 0), '配色美学：组内 cat 均有对应分类');

/* ---------- 2. 色彩计算 ---------- */
const pc = require('../pkg-color/pages/palette/palette-color');
ok(Math.abs(pc.contrast('#000000', '#FFFFFF') - 21) < 0.01, '计算：黑白对比度 21:1');
ok(Math.abs(pc.contrast('#FFFFFF', '#FFFFFF') - 1) < 0.001, '计算：同色对比度 1:1');
ok(pc.luminance('#FFFFFF') > 0.99 && pc.luminance('#000000') < 0.001, '计算：相对亮度白 1 / 黑 0');
eq([pc.textOn('#FFFFFF'), pc.textOn('#111111')], ['#111111', '#FFFFFF'], '计算：浅底用黑字、深底用白字');
const an = pc.analyze(source.palettes[0]);
const ls = source.palettes[0].colors.map((c) => pc.luminance(c));
ok(an.bg === source.palettes[0].colors[ls.indexOf(Math.max.apply(null, ls))], '计算：底色取组内最浅');
ok(an.fg === source.palettes[0].colors[ls.indexOf(Math.min.apply(null, ls))], '计算：文字色取组内最深');
ok(an.bg !== an.fg && an.main !== an.bg, '计算：底色/文字色/主色三者不重合');
ok(an.ratio === Math.round(pc.contrast(an.bg, an.fg) * 100) / 100, '计算：对比度与 ratio 一致');
const grades = source.palettes.map((p) => pc.analyze(p).grade);
ok(grades.every((g) => ['AAA 正文可用', 'AA 正文可用', '仅大字/图形', '只宜做色块'].indexOf(g) >= 0), '计算：评级只落在四档');
const usable = grades.filter((g) => g.indexOf('正文可用') >= 0).length;
ok(usable >= source.palettes.length * 0.6, '计算：六成以上配色底色与文字对比度达 AA（实际 ' + usable + ' 组）');
ok(pc.fmtCss(source.palettes[0]).split(NL).length === source.palettes[0].colors.length && pc.fmtCss(source.palettes[0]).indexOf('--c1: #') === 0, '复制：CSS 变量按色数逐行输出');
ok(JSON.parse(pc.fmtJson(source.palettes[3])).length === source.palettes[3].colors.length, '复制：JSON 数组可解析且长度一致');
ok(pc.fmtHex(source.palettes[4]).split(' ').length === source.palettes[4].colors.length, '复制：HEX 空格串按色数拆分');
ok(pc.fmtNote(source.palettes[4]).indexOf(source.palettes[4].name) === 0 && pc.fmtNote(source.palettes[4]).indexOf(source.palettes[4].scene) > 0, '复制：整组文本以组名开头并带场景');

/* ---------- 3. 页面：过滤 / 分批 / 收藏 / 复制 ---------- */
const MEM = {};
const toasts = [];
const clips = [];
const navs = [];
global.wx = {
  showToast(o) { toasts.push(o.title); },
  setClipboardData(o) { clips.push(o.data); if (o.success) o.success(); },
  getStorageSync(k) { return MEM[k] === undefined ? '' : MEM[k]; },
  setStorageSync(k, v) { MEM[k] = v; },
  removeStorageSync(k) { delete MEM[k]; },
  pageScrollTo() {},
  navigateTo(o) { navs.push(o.url); }
};
global.Page = function (cfg) { global.__cfg = cfg; };
require('../pkg-color/pages/palette/palette');
const cfg = global.__cfg;
function mkCtx() {
  const ctx = Object.create(null);
  Object.keys(cfg).forEach((k) => { ctx[k] = cfg[k]; });
  ctx.data = JSON.parse(JSON.stringify(cfg.data || {}));
  ctx.setData = function (patch, cb) {
    Object.keys(patch).forEach((k) => { ctx.data[k] = patch[k]; });
    if (cb) cb();
  };
  return ctx;
}
const BATCH = 12;
const ev = (d) => ({ currentTarget: { dataset: d } });
let p = mkCtx();
p.onLoad();
eq([p.data.shown.length, p.data.matchedCount, p.data.activeCat], [BATCH, source.palettes.length, '全部风格'], '进页：首屏 12 组、总数取词表长度');
eq(p.data.categories.length, source.cats.length + 2, '页签：全部 + 各风格 + 收藏');
ok(p.data.shown.every((c) => c.cells.length === c.colors.length && c.cells.every((x) => HEX.test(x.hex) && HEX.test(x.ink))), '渲染：每组的色格带可读文字色');
ok(p.data.shown.every((c) => typeof c.ratio === 'number' && c.bg !== c.fg), '渲染：每组都算出底色/文字色/对比度');
p.onScrollToLower(); p.onScrollToLower();
eq(p.data.shown.length, BATCH * 3, '触底两次追加到 36 组');
for (let i = 0; i < 30; i++) p.onScrollToLower();
eq([p.data.shown.length, new Set(p.data.shown.map((c) => c.id)).size], [source.palettes.length, source.palettes.length], '分批渲染不重不漏，到底不再追加');
const coldName = source.cats[0];
p.selectCat(ev({ name: coldName }));
eq([p.data.activeCat, p.data.matchedCount, p.data.shown.length], [coldName, source.palettes.filter((x) => x.cat === coldName).length, source.palettes.filter((x) => x.cat === coldName).length], '切风格：只渲染该风格且回到首批上限内');
const kw = '海报';
p.onSearchInput({ detail: { value: kw } });
const expect = source.palettes.filter((x) => (x.name + x.cat + x.scene).indexOf(kw) >= 0 || x.colors.join('').indexOf(kw) >= 0).length;
eq([p.data.matchedCount, p.data.activeCat], [expect, '全部风格'], '搜索按组名/风格/场景/色号跨类命中');
p.onSearchInput({ detail: { value: source.palettes[9].colors[1] } });
ok(p.data.matchedCount >= 1 && p.data.shown[0].colors.indexOf(source.palettes[9].colors[1]) >= 0, '搜色号能定位到含该色的配色组');
p.clearSearch();
eq([p.data.keyword, p.data.matchedCount], ['', source.palettes.length], '清空搜索回到全量');
const sticky = { detail: { scrollTop: 300 } };
p.onScrollView(sticky);
eq([p.data.isSticky, p.data.showBackToTop], [true, true], '下滑后吸顶与回到顶部同时生效');
p.onScrollView({ detail: { scrollTop: 0 } });
eq([p.data.isSticky, p.data.showBackToTop], [false, false], '回到顶部后两个状态复位');

/* 收藏：写入本地缓存、切栏、脏 id 清洗 */
const fid = p.data.shown[2].id;
p.toggleFav(ev({ id: fid }));
eq([p.data.favCount, p.data.shown.filter((c) => c.faved).length], [1, 1], '收藏一组后计数与卡片标记同步');
p.selectCat(ev({ name: '收藏' }));
eq([p.data.matchedCount, p.data.shown[0].id], [1, fid], '收藏栏只列收藏的组');
p.toggleFav(ev({ id: fid }));
eq([p.data.favCount, p.data.matchedCount], [0, 0], '收藏栏里取消收藏立刻掉出列表');
const storage = require('../utils/storage');
storage.setToolCache('palette', { fav: [fid, 'p999'] });
p = mkCtx(); p.onLoad();
eq([p.data.favCount, p.data.categories[p.data.categories.length - 1].n], [1, 1], '词表换血后失效收藏 id 被洗掉并重算页签');
eq(storage.getToolCache('palette').fav, [fid], '清洗结果回写本地缓存');

/* 复制与跳转 */
clips.length = 0;
const one = p.data.shown[0];
p.copyOne(ev({ hex: one.colors[1] }));
eq(clips[clips.length - 1], one.colors[1], '点色格复制单个色值');
p.copyGroup(ev({ id: one.id, kind: 'hex' }));
ok(clips[clips.length - 1].indexOf(one.name) === 0 && clips[clips.length - 1].indexOf(one.colors[0]) > 0, '复制整组带组名与场景');
p.copyGroup(ev({ id: one.id, kind: 'css' }));
ok(clips[clips.length - 1].indexOf('--c1: #') === 0, '复制 CSS 变量');
p.copyGroup(ev({ id: one.id, kind: 'json' }));
ok(JSON.parse(clips[clips.length - 1]).length === one.colors.length, '复制 JSON 数组');
p.copyOne(ev({ hex: '' }));
p.goColor(ev({ hex: one.main }));
ok(navs[navs.length - 1].indexOf('/pages/tools/color/color?c=') === 0 && decodeURIComponent(navs[navs.length - 1]).indexOf(one.main) > 0, '「去取色」带色值跳颜色转换');
const before = p.data.inspire ? p.data.inspire.id : '';
p.surprise();
ok(p.data.inspire && HEX.test(p.data.inspire.bg), '灵感一组：随机给出一组完整卡片');
p.surprise();
ok(p.data.inspire.id !== before, '连点两次灵感一组不会停在同一组');
p.closeInspire();
eq(p.data.inspire, null, '灵感卡可关闭');

/* ---------- 4. 事件绑定与注册一致性 ---------- */
const wxml = R('pkg-color/pages/palette/palette.wxml');
const handlers = Array.from(new Set((wxml.match(/(?:bind|catch)(?:tap|input|scrolltolower|change)="([A-Za-z0-9_]+)"/g) || [])
  .map((s) => s.replace(/.*="(.*)"/, '$1'))));
ok(handlers.length >= 10, '页面事件绑定数量合理（' + handlers.length + ' 个）');
ok(handlers.every((h) => typeof cfg[h] === 'function'), '页面事件全部有对应处理函数');
const app = JSON.parse(R('app.json'));
const sub = app.subPackages.filter((s) => s.root === 'pkg-color')[0];
ok(!!sub && sub.pages.indexOf('pages/palette/palette') >= 0, '配色美学已在 app.json 分包 pkg-color 中注册');
const tools = require('../data/tools');
const entry = tools.filter((t) => t.id === 'palette')[0];
ok(!!entry && entry.path === 'pkg-color/pages/palette/palette', '目录记录 path 与分包页面一致');
ok(!!entry && entry.enabled === true && !!entry.tags.length, '目录记录已启用且带搜索标签');
const icons = require('../config/icon-config');
ok(!!icons.palette && !!icons.palette.text && !!icons.palette.color, '配色美学有独立图标与配色');
const colorJs = R('pages/tools/color/color.js');
ok(colorJs.indexOf('palette-data') < 0, '主包页面不 require 分包词表（避免把配色库拽进主包）');
ok(Number((colorJs.match(/paletteCount:\s*(\d+)/) || [])[1]) === source.palettes.length, '颜色转换里的组数常量与词表一致');
const colorWxml = R('pages/tools/color/color.wxml');
ok(colorWxml.indexOf('clear-x') >= 0 && colorWxml.indexOf('clearAll') >= 0, '颜色转换：输入行有 × 一键清空');
ok(colorWxml.indexOf('goPalette') >= 0 && colorJs.indexOf('goPalette') >= 0, '颜色转换：可跳配色美学');
// 入口不能被略过：做成整幅卡（色带 + 组数 + 行动词），且色带上的色值要真出自词表
const peek = (colorJs.match(/palettePeek: \[([^\]]*)\]/) || [, ''])[1].split(',').map((s) => s.trim().replace(/'/g, '')).filter(Boolean);
ok(colorWxml.indexOf('class="panel pa-card" bindtap="goPalette"') >= 0 && R('pages/tools/color/color.wxss').indexOf('.pa-strip') >= 0 && colorWxml.indexOf('paletteCount') >= 0, '颜色转换：配色美学升级成整幅入口卡（色带 + 组数 + 去逛）');
ok(peek.length >= 5 && source.palettes.some((p) => p.colors.filter((c) => peek.indexOf(c) >= 0).length === peek.length), '颜色转换：入口卡色带取的是词表里真实在用的配色（不会与词表脱节）');
ok(colorJs.indexOf('onLoad(query)') >= 0 && colorJs.indexOf('q.c') >= 0, '颜色转换：接收 ?c= 带色跳入');
ok(colorWxml.indexOf('input-row') >= 0, '颜色转换：输入框与 × 同排（input-row）');
const palWxss = R('pkg-color/pages/palette/palette.wxss');
ok(palWxss.indexOf('sticky-search-wrap') >= 0 && palWxss.indexOf('back-to-top-btn') >= 0, '配色美学：吸顶搜索与回到顶部样式齐备');
ok(wxml.indexOf('category-scroll') >= 0 && wxml.indexOf('list-more') >= 0 && wxml.indexOf('empty-state') >= 0, '配色美学：分类滚动、加载提示与空态齐备');

console.log(errs ? 'ERRORS: ' + errs : 'ALL CHECKS PASSED');
process.exit(errs ? 1 : 0);
