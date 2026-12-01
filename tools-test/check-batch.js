// 批量功能优化（上一批 19 项 + 本轮 16 项）后的全量一致性校验：
// 1) 工具总数与聚合/新增工具四件套注册；2) 被收敛条目无残留目录项但页面保留可跳转；
// 3) hub 页跳转 path 均已注册；4) receipt/doc-tpl/epub/jokes/medicine 等关键改造点落盘；5) 笑话提取条数。
const fs = require('fs');
const path = require('path');
const tools = require('../data/tools');
const icons = require('../config/icon-config');
const app = require('../app.json');

let errs = 0;
function ok(cond, msg) {
  console.log((cond ? 'PASS ' : 'FAIL ') + msg);
  if (!cond) errs++;
}

// 页面可能已被拆进分包（knowledge → pkg-edu、本批 17 页 → pkg-verify/pkg-ref-*），
// 所以取页面一律走这两个口子，不允许再写死 pages/tools 前缀。
const ALL_PAGES = app.pages.concat((app.subPackages || []).reduce((acc, s) => acc.concat(s.pages.map(p => s.root + '/' + p)), []));
function pageBase(id) {
  const cands = ['pages/tools/' + id + '/' + id].concat((app.subPackages || []).map(s => s.root + '/pages/' + id + '/' + id));
  return cands.filter(p => fs.existsSync(p + '.js'))[0] || null;
}

// ---------- 1. 工具计数 ----------
ok(tools.length === 71, '目录工具总数 71（上批 70 + 课程表生成工具 1 个） 实际 ' + tools.length);
ok(tools.categories.length === 9 && !tools.categories.some(c => c.id === 'finance'), '分类 8 业务 + 全部，finance 已移除');
const catCount = {};
tools.forEach(t => { catCount[t.categoryId] = (catCount[t.categoryId] || 0) + 1; });
console.log('分类计数:', JSON.stringify(catCount));

// ---------- 2. 新工具四件套与注册 ----------
['calc-hub', 'study-hub', 'dev-hub', 'receipt', 'check-hub'].forEach(id => {
  const base = pageBase(id);
  ['js', 'wxml', 'wxss', 'json'].forEach(ext => {
    ok(!!base && fs.existsSync(base + '.' + ext), '文件存在 ' + id + '.' + ext);
  });
  ok(!!base && ALL_PAGES.indexOf(base) >= 0, 'app.json 注册 ' + base);
  ok(tools.some(t => t.id === id), 'tools.js 条目 ' + id);
  ok(!!icons[id], 'icon-config 图标 ' + id);
});
// 批量核验页是 15 类共用的承载页，由 check-hub 带 ?kind= 跳入，不单独占首页条目
{
  const base = pageBase('batch-verify');
  ['js', 'wxml', 'wxss', 'json'].forEach(ext => {
    ok(!!base && fs.existsSync(base + '.' + ext), '文件存在 batch-verify.' + ext);
  });
  ok(!!base && ALL_PAGES.indexOf(base) >= 0, 'app.json 注册 ' + base);
  ok(!tools.some(t => t.id === 'batch-verify'), 'batch-verify 不重复占首页条目');
}

// ---------- 3. 被收敛条目：目录删除但页面文件与注册保留 ----------
const merged = ['unit-calc', 'date-calc', 'base-calc', 'ip-calc', 'house-calc', 'car-calc',
  'mortgage', 'income-tax', 'rmb-calc', 'biz-calc', 'convert-pack',
  'periodic', 'knowledge', 'lang-tool', 'geo-ref', 'body-ref',
  'linux', 'git', 'docker', 'redis', 'http-code', 'mime', 'port-ref'];
merged.forEach(id => {
  const base = pageBase(id);
  ok(!tools.some(t => t.id === id), '目录无残留条目 ' + id);
  ok(!!base, '页面文件保留 ' + id);
  ok(!!base && ALL_PAGES.indexOf(base) >= 0, 'app.json 页面保留 ' + id);
});
ok(tools.some(t => t.id === 'medicine' && t.categoryId === 'edu'), 'medicine 拆回独立条目（不在 study-hub）');
ok(tools.some(t => t.id === 'travel-talk' && t.categoryId === 'edu'), 'travel-talk 拎为独立入口');
// 旅行对话已移入分包 pkg-travel：主包不再注册该页，数据体积不进主包
ok(!app.pages.includes('pages/tools/travel-talk/travel-talk'), '主包不再包含 travel-talk 页');
ok(!fs.existsSync('pages/tools/travel-talk'), '旧 pages/tools/travel-talk 目录已删除');
ok((app.subPackages || []).some(s => s.root === 'pkg-travel' && s.pages.includes('pages/travel-talk/travel-talk')), 'travel-talk 已在分包 pkg-travel 注册');
ok(fs.existsSync('pkg-travel/pages/travel-talk/travel-talk.js'), '分包 travel-talk 页面文件存在');
const travel = require('../pkg-travel/pages/travel-talk/travel-talk-data');
ok(travel.subjects.length === 8, 'travel-talk 8 个场景（实际 ' + travel.subjects.length + '）');
ok(travel.items.length >= 240, 'travel-talk 句子 ≥240（实际 ' + travel.items.length + '）');
ok(travel.subjects.every(s => s.name && s.cats.length >= 3 && s.mnemonics.length >= 3), 'travel-talk 每个场景都有分支与口诀');
ok(travel.items.every(i => i.badge && i.title && i.sub && i.desc && i.note && i.subject && i.cat), 'travel-talk 字段完整（含 note 应答提示）');
ok(travel.items.every(i => travel.subjects.some(s => s.name === i.subject && s.cats.indexOf(i.cat) >= 0)), 'travel-talk subject/cat 与场景定义一致');
ok(travel.items.every(i => /[^A-Za-z0-9]/.test(i.desc) && !/ {2,}/.test(i.desc)), 'travel-talk 谐音非空且无连续空格');
ok(!travel.items.some((x, i) => travel.items.findIndex(y => y.title === x.title) !== i), 'travel-talk 句子无重复');
const med = require('../pkg-edu/pages/medicine/medicine-data');
ok(med.categories.length === 12, 'medicine 12 个分类（实际 ' + med.categories.length + '）');
ok(med.items.length >= 85, 'medicine 条目 ≥85（实际 ' + med.items.length + '）');
ok(med.items.every(x => x.badge && x.title && x.sub && x.use && x.warn && x.see && med.categories.indexOf(x.cat) >= 0), 'medicine 字段结构化完整（badge/title/sub/use/warn/see/cat）');
ok(!med.items.some((x, i) => med.items.findIndex(y => y.title === x.title) !== i), 'medicine 药名无重复');

// ---------- 3b. 中医脉象模拟器 ----------
const pulseTool = tools.find(t => t.id === 'pulse');
ok(!!pulseTool, 'pulse 工具已登记');
ok(pulseTool && pulseTool.categoryId === 'edu', 'pulse 归入学习科普分类');
ok(pulseTool && pulseTool.path === 'pkg-tcm/pages/pulse/pulse', 'pulse 分包路径正确');
ok(fs.existsSync('pkg-tcm/pages/pulse/pulse.js'), 'pulse.js 存在');
ok(fs.existsSync('pkg-tcm/pages/pulse/pulse.wxml'), 'pulse.wxml 存在');
ok(fs.existsSync('pkg-tcm/pages/pulse/pulse.wxss'), 'pulse.wxss 存在');
ok(has('pkg-tcm/pages/pulse/pulse.js', 'vibrateShort'), 'pulse 使用 wx.vibrateShort 振动模拟');
ok(has('pkg-tcm/pages/pulse/pulse-data.js', '浮脉') && has('pkg-tcm/pages/pulse/pulse-data.js', '沉脉'), 'pulse 数据包含 28 脉');
ok(has('pkg-tcm/pages/pulse/pulse.js', 'makeWave') && has('pkg-tcm/pages/pulse/pulse.wxml', 'type="2d"'), 'pulse 波形 Canvas 2D 绘制');
ok(has('pkg-tcm/pages/pulse/pulse.wxml', '感受脉象'), 'pulse 播放按钮文案');

// ---------- 3c. 企业系统整理说明 ----------
const esTool = tools.find(t => t.id === 'enterprise-system');
ok(!!esTool, 'enterprise-system 工具已登记');
ok(esTool && esTool.categoryId === 'developer', 'enterprise-system 归入开发工具分类');
ok(esTool && esTool.path === 'pages/tools/enterprise-system/enterprise-system', 'enterprise-system 主包路径正确');
ok(fs.existsSync('pages/tools/enterprise-system/enterprise-system.js'), 'enterprise-system.js 存在');
ok(fs.existsSync('pages/tools/enterprise-system/enterprise-system.wxml'), 'enterprise-system.wxml 存在');
ok(fs.existsSync('pages/tools/enterprise-system/enterprise-system.wxss'), 'enterprise-system.wxss 存在');
ok(fs.existsSync('pages/tools/enterprise-system/enterprise-system.json'), 'enterprise-system.json 存在');
ok(app.pages.includes('pages/tools/enterprise-system/enterprise-system'), 'app.json 注册 enterprise-system 页面');
ok(has('pages/tools/enterprise-system/enterprise-system-data.js', 'OA') && has('pages/tools/enterprise-system/enterprise-system-data.js', 'ERP'), 'enterprise-system 数据包含 OA/ERP 等系统');
ok(has('pages/tools/enterprise-system/enterprise-system-data.js', 'LIMS') && has('pages/tools/enterprise-system/enterprise-system-data.js', 'QMS'), 'enterprise-system 数据包含 LIMS/QMS/SaaS');

// ---------- 4. hub 跳转 path 均已注册（主包页 + 分包页） ----------
const SUBS = app.subPackages || [];
const pulseSub = SUBS.find(s => s.root === 'pkg-tcm');
ok(!!pulseSub && pulseSub.pages.includes('pages/pulse/pulse'), 'pkg-tcm 分包已注册 pulse 页面');
function jumpRegistered(tp) {
  const p = tp.slice(1);
  if (app.pages.includes(p)) return true;
  const seg = p.split('/');
  return SUBS.some(s => s.root === seg[0] && s.pages.includes(seg.slice(1).join('/')));
}
['calc-hub/calc-hub', 'study-hub/study-hub', 'dev-hub/dev-hub'].forEach(p => {
  const src = fs.readFileSync(path.join('pages/tools', p + '.js'), 'utf8');
  // 同时抓主包 /pages/tools/… 与分包 /pkg-*/pages/…，拆包后 hub 入口不会变成死链
  const paths = src.match(/\/(?:pages\/tools|pkg-[a-z0-9-]+\/pages)\/[a-z0-9-]+\/[a-z0-9-]+/g) || [];
  const min = p.indexOf('study-hub') >= 0 ? 5 : 7;   // calc-hub / dev-hub ≥7，study-hub 拆走旅行手册、语言速查已下线后为 5
  ok(paths.length >= min, p + ' 含 ' + paths.length + ' 个跳转入口（≥' + min + '）');
  paths.forEach(tp => {
    ok(jumpRegistered(tp), p + ' 跳转已注册: ' + tp);
    ok(fs.existsSync(tp.slice(1).replace(/\//g, path.sep) + '.js'), '跳转目标文件存在 ' + tp);
  });
});

// ---------- 5. 关键改造点落盘 ----------
function has(file, s) { return fs.readFileSync(file, 'utf8').indexOf(s) >= 0; }
ok(has('pages/index/index.wxml', 'openReward'), '首页打赏弹窗');
ok(has('pages/index/index.wxml', 'toggleHeroFlip'), '首页 hero 翻转');
ok(has('pages/index/index.wxml', 'openSearch'), '首页底部搜索条');
ok(fs.existsSync('assets/qr-reward.jpg'), '收款码资源 assets/qr-reward.jpg');
ok(!has('pages/tools/cron/cron.js', 'lastday'), 'CRON 预设无非法 L 语法');
ok(has('pages/tools/cron/cron.js', "PRESETS"), 'CRON 预设存在');
ok(!app.pages.includes('pages/tools/doc-tpl/doc-tpl') && !fs.existsSync('pages/tools/doc-tpl'), 'doc-tpl 已移出主包');
ok((app.subPackages || []).some(s => s.root === 'pkg-doc' && s.pages.includes('pages/doc-tpl/doc-tpl')), 'doc-tpl 已在分包 pkg-doc 注册');
const docLib = require('../pkg-doc/pages/doc-tpl/doc-tpl-data');
ok(docLib.cats.length === 4 && docLib.docs.length >= 12, '常用文书 4 类 ≥12 种（实际 ' + docLib.docs.length + '）');
ok(docLib.docs.every(d => d.id && d.name && d.use && docLib.cats.indexOf(d.cat) >= 0), '文书分类归属正确');
ok(docLib.docs.every(d => d.fields.length >= 4 && d.fields.every(f => f.k && f.l && f.p)), '每份文书字段完整（含示例值）');
ok(docLib.docs.every(d => d.body.length >= 5 && d.checks.length >= 3), '每份文书含正文行与生效要件');
ok(docLib.docs.every(d => { const keys = d.fields.map(f => f.k); return (d.body.join('|').match(/\{(\w+)\}/g) || []).map(s => s.slice(1, -1)).every(u => u === 'today' || u === 'tone' || /Upper$/.test(u) || keys.indexOf(u) >= 0); }), '正文占位符均有对应字段');
ok(!docLib.docs.some(d => d.name.indexOf('借条') >= 0 || d.name.indexOf('收据') >= 0), '不与 receipt 借条收据重复');
ok(!has('pkg-doc/pages/doc-tpl/doc-tpl.wxml', '房源') && has('pkg-doc/pages/doc-tpl/doc-tpl.wxml', 'clearInvAll'), 'doc-tpl 房源话术已下线、抬头一键清除保留');
ok(has('pkg-doc/pages/doc-tpl/doc-tpl.js', 'fillExample') && has('pkg-doc/pages/doc-tpl/doc-tpl.wxml', '生效要件'), 'doc-tpl 示例填入与要件清单');
ok(tools.some(t => t.id === 'doc-tpl' && t.path === 'pkg-doc/pages/doc-tpl/doc-tpl'), 'tools.js 文书生成跳转路径指向分包页面');
ok(has('pages/tools/receipt/receipt.js', 'utils/rmb') || has('pages/tools/receipt/receipt.js', "require('../../../utils/rmb')"), 'receipt 引用 utils/rmb');
ok(fs.existsSync('utils/rmb.js'), 'utils/rmb.js 存在');
ok(has('pages/tools/receipt/receipt.js', 'saveImageToPhotosAlbum'), 'receipt 保存相册');
ok(has('pages/tools/receipt/receipt.js', 'onShareAppMessage'), 'receipt 分享卡片');
ok(has('pages/tools/epub-reader/epub-reader.json', '"navigationStyle": "custom"'), 'epub 全屏 custom 导航');
ok(has('pages/tools/epub-reader/epub-reader.wxml', 'toc-drawer'), 'epub 目录抽屉');
ok(has('pages/tools/epub-reader/epub-reader.wxml', 'user-select'), 'epub 分段选取复制');
ok(has('pages/tools/epub-reader/epub-reader.js', 'fontPlus'), 'epub 字号调节');
['hash/hash', 'epub-reader/epub-reader', 'bookmark-manager/bookmark-manager', 'text-stat/text-stat', 'markdown/markdown'].forEach(p => {
  ok(has('pages/tools/' + p + '.wxml', 'upload-area'), '上传形态统一 ' + p);
});
ok(has('pages/tools/pwd-vault/pwd-vault.wxml', 'showImportGuide'), 'pwd-vault 导入引导弹层');
ok(has('pages/tools/idcard/idcard.wxss', '.g-box') && has('pages/tools/idcard/idcard.wxss', 'width: 84rpx') && has('pages/tools/idcard/idcard.wxss', 'height: 68rpx') && has('pages/tools/idcard/idcard.wxss', 'justify-content: center') && !has('pages/tools/idcard/idcard.wxml', '♂'), 'idcard 性别扁平字块 84×68（无男女符号、flex 居中）');
const idw = fs.readFileSync('pages/tools/idcard/idcard.wxml', 'utf8');
ok(idw.indexOf('生成结果') >= 0 && idw.indexOf('生成结果') < idw.indexOf('基本信息（可修改）'), 'idcard 结果前置、编辑区后置');
ok(!has('pages/tools/idcard/idcard.js', 'randomName'), 'idcard 随机姓名已删除');
ok(has('pages/tools/schedule-gen/schedule-gen.js', 'clearAllRows'), 'schedule-gen 清空全部');
ok(has('pages/tools/text-line/text-line.js', 'undoStack'), 'text-line 撤销栈');
ok(has('pages/tools/regex/regex.wxml', 'flag-grid'), 'regex 标志 chip 网格');
const spec = require('../pkg-ref-life/pages/spec-ref/spec-ref-data');
ok(spec.categories.length >= 8, '规格速查分类 ≥8（' + spec.categories.length + '）');
ok(spec.items.length >= 100, '规格速查条目 ≥100（' + spec.items.length + '）');

// ---------- 6. 笑话提取结果（需求 24：从 epub 重抽 80 条 + 展示层优化） ----------
const jd = require('../pkg-ref-life/pages/jokes/jokes-data');
ok(jd.jokes.length === 80, 'jokes-data 精选条数 = 80（实际 ' + jd.jokes.length + '）');
ok(jd.categories.length === 6, 'jokes 6 分类结构保留');
ok(jd.jokes.every(j => j.id && j.cat && j.text && jd.categories.some(c => c.id === j.cat)), 'jokes 字段与分类归属完整');
ok(!jd.jokes.some((x, i) => jd.jokes.findIndex(y => y.id === x.id) !== i), 'jokes id 无重复');
ok(!jd.jokes.some((x, i) => jd.jokes.findIndex(y => y.text === x.text) !== i), 'jokes 正文无重复');
ok(jd.jokes.every(j => j.text.length >= 30 && j.text.length <= 320), 'jokes 单条长度在 30～320 字（卡片不溢出、不占屏）');
ok(jd.categories.every(c => jd.jokes.some(j => j.cat === c.id)), 'jokes 每个分类都有货（避免空页签）');
ok(!jd.jokes.some(j => /妓|强奸|色情|裸|内裤/.test(j.text)), 'jokes 无低俗内容入库');
ok(has('pkg-ref-life/pages/jokes/jokes.wxml', 'switchView'), 'jokes 列表视图切换');
ok(has('pkg-ref-life/pages/jokes/jokes.js', 'editMine'), 'jokes 自定义条目编辑');
ok(has('pkg-ref-life/pages/jokes/jokes.js', 'onReachBottom') && has('pkg-ref-life/pages/jokes/jokes.wxml', 'list-more') && !has('pkg-ref-life/pages/jokes/jokes.wxss', 'overflow-y: auto'), 'jokes 列表改分批渲染（不再套内层滚动）');
ok(has('pkg-ref-life/pages/jokes/jokes.wxss', 'white-space: pre-wrap'), 'jokes 对白分行生效（pre-wrap 防换行被折叠）');
ok(has('pkg-ref-life/pages/jokes/jokes.wxml', 'open-type="share"') && has('pkg-ref-life/pages/jokes/jokes.js', 'onShareAppMessage'), 'jokes 转发入口与卡片直达链接');
ok(has('pkg-ref-life/pages/jokes/jokes.wxml', 'bindtouchstart="onTouchStart"') && has('pkg-ref-life/pages/jokes/jokes.js', 'onTouchEnd'), 'jokes 卡片左右滑动切条');
ok(has('pkg-ref-life/pages/jokes/jokes.js', 'data.jokes.some'), 'jokes 收藏 id 先洗掉换血后的失效项');
ok(fs.existsSync('tools-test/extract-jokes-epub.js'), 'jokes 提取脚本入仓（node tools-test/extract-jokes-epub.js write 可重生）');

// ---------- 7. 展示方式多样化（终端壳/纸感/票证/结果可视化/动效） ----------
['git', 'docker', 'redis', 'linux'].forEach(id => {
  const base = pageBase(id);
  ok(!!base, '终端壳页面存在 ' + id + '（' + base + '）');
  const css = base ? fs.readFileSync(base + '.wxss', 'utf8') : '';
  ok(css.includes('#1B202E') && css.includes('#262C3D') && css.includes('#7EE787'), '终端壳统一 ' + id);
});
ok(!fs.existsSync('pages/tools/pdf-reader/pdf-reader.js') && !app.pages.includes('pages/tools/pdf-reader/pdf-reader')
  && fs.existsSync('utils/pdf-parser.js'), 'PDF 阅读器已下线（页面/入口已删），解析引擎保留备用');
ok(has('pages/tools/receipt/receipt.wxss', 'doc-perf') && has('pages/tools/reminder/reminder.wxss', 'cal-day'), '票证/撕历视觉');
ok(has('pages/tools/text-diff/text-diff.wxml', 'diff-legend') && has('pages/tools/text-diff/text-diff.js', 'bar:'), 'diff 图例+占比总览条');
ok(has('pages/tools/regex/regex.js', 'buildPositions') && has('pages/tools/regex/regex.wxml', 'pos-axis'), '正则匹配位置轴');
ok(has('pages/tools/mortgage/mortgage.js', 'buildChart') && has('pages/tools/mortgage/mortgage.wxml', 'bar-pr'), '房贷逐月还款堆叠柱图');
ok(has('pages/tools/hex-convert/hex-convert.wxml', 'flow-arrow') && has('pages/tools/hex-convert/hex-convert.js', 'powers:'), '进制换算双向关系图');
ok(has('pages/tools/random-draw/random-draw.js', 'vibrateShort') && has('pages/tools/random-draw/random-draw.wxss', 'prizeIn'), '抽签震动+错峰弹入');
ok(has('pkg-ref-life/pages/jokes/jokes.wxss', 'flipA') && has('pkg-ref-life/pages/jokes/jokes.js', "flip: 'ja'"), '笑话翻牌动画');
ok(has('pages/tools/cron/cron.wxss', 'runSlide'), 'cron 预览滑入动画');
ok(['receipt/receipt', 'qrcode/qrcode', 'reminder/reminder'].every(p => has('pages/tools/' + p + '.js', 'vibrateShort')), '保存/落钉震动确认');
ok(has('app.wxss', 'resultBoxIn'), '全局结果卡入场动画');
ok(fs.existsSync('docs/展示方式多样化路线图.md'), '路线图文档已入仓');

// ---------- 8. 交互/视觉整改一批（滑动翻页/标语避让/按钮统一/书签在线访问/开发速查聚合） ----------
ok(has('pages/tools/epub-reader/epub-reader.js', 'onTouchEnd') && has('pages/tools/epub-reader/epub-reader.js', 'onReachBottom'), 'epub 左右滑动翻页 + 读到章尾自动续章');
ok(has('pages/tools/epub-reader/epub-reader.js', 'statusBarHeight') && has('pages/tools/epub-reader/epub-reader.wxml', 'statusBarH'), 'epub 退出钮避让状态栏');
ok(has('pages/tools/epub-reader/epub-reader.wxml', 'swipe-hint'), 'epub 手势提示胶囊');
ok(has('pages/index/index.wxss', 'height: 540rpx') && !has('pages/index/index.wxss', '.footer-note') && !has('pages/index/index.wxml', '藏宝侠 · 小工具，大方便'), '首页标语已移除、折叠翻页卡片恢复 540rpx');
ok(has('app.wxss', 'font-size: 26rpx; font-weight: 500; height: 76rpx'), '全局按钮尺度统一 26rpx/76rpx');
ok(has('app.wxss', '.btn-row button { flex: 0 1 auto; min-width: 0; }') && has('app.wxss', '.btn-wide'), '按钮默认按内容自适应，单主行动用 .btn-wide');
ok(has('pages/tools/cron/cron.wxss', '.btn-row button { flex: 0 1 auto; min-width: 0; }') && !has('pages/tools/cron/cron.wxss', '.btn-row button { flex: 1; }'), 'cron 局部覆盖已对齐全局（解析按钮不再撑满整行）');
ok(has('pkg-ref-life/pages/jokes/jokes.wxss', '.half-btn { flex: 0 1 auto; min-width: 0; text-align: center; padding: 0 30rpx; }'), 'jokes 写一条按钮收敛');
ok(has('pages/tools/todo/todo.wxss', 'height: 76rpx') && has('pages/tools/undercover/undercover.wxss', 'height: 76rpx') && has('pages/tools/receipt/receipt.wxss', 'height: 76rpx'), '待办/卧底/票证按钮对齐全局尺度');
ok(has('pages/tools/schedule-gen/schedule-gen.js', '学校作息时间表') && has('pages/tools/schedule-gen/schedule-gen.js', "['小学作息', 'primary']") && has('pages/tools/schedule-gen/schedule-gen.js', "initTab('event')"), 'schedule-gen 学校作息各阶段 + 活动流程前置');
ok(has('pages/tools/schedule-gen/schedule-gen.wxml', 'btn-row eq'), 'schedule-gen 三按钮同行等分');
// ---------- 本轮十六项体验与功能优化 ----------
ok(has('pages/index/index.js', 'vibrateShort') && has('pages/index/index.js', 'onSwiperChange'), '首页：翻页指示点振动');
ok(has('pages/index/index.wxml', 'search-shell') && has('pages/index/index.js', 'closeSearch') && !has('pages/index/index.wxml', 'fs-overlay') && !has('pages/index/index.wxml', 'dismissKeyboard'), '首页：底部悬浮搜索条随键盘上浮，取消/返回按钮全部由点空白承担');
ok(has('pages/index/index.js', 'SWAY_INTERVAL') && has('pages/index/index.wxml', 'hero-hint') && has('pages/index/index.wxss', 'heroSway'), '首页：未翻转用户的卡片定时翻转引导 + 角标');
// 引导动作须与真实翻转同轴同方向：只沿 X 轴小幅前后倾（上下轻翻），不得回到 2D rotate 左右摇摆
const swayCss = fs.readFileSync('pages/index/index.wxss', 'utf8');
const swayKf = (swayCss.match(/@keyframes heroSway \{([\s\S]*?)\n\}/) || ['', ''])[1];
ok(/perspective\([^)]*\) rotateX\(/.test(swayKf) && !/transform: rotate\(/.test(swayKf), '首页：翻转引导用 perspective + rotateX 上下轻翻，已去掉左右摇摆（rotate）与上提位移');
ok(swayKf.indexOf('rotateX(-9deg)') >= 0 && swayKf.indexOf('rotateX(-9deg)') < swayKf.indexOf('rotateX(4deg)') && swayCss.indexOf('rotateX(-180deg)') >= 0,
  '首页：引导起势方向与点下去的翻转一致（同为负 rotateX，上缘朝用户）');
ok(/\.hero-flip\.is-swaying \{[^}]*1\.2s/.test(swayCss) && has('pages/index/index.js', 'const SWAY_MS = 1200') && !has('pages/index/index.wxss', 'transform-origin: 50% 118%'),
  '首页：引导动画时长与 JS 撤 class 的 1200ms 对齐，支点回到卡片中心（与翻转同支点）');
ok(has('pages/index/index.wxml', 'list-end') && has('pages/index/index.wxss', '.list-end'), '首页：展开态收尾行「已经到底啦」');
ok(has('pages/tools/dev-hub/dev-hub.js', 'port-ref') && has('pages/tools/dev-hub/dev-hub.wxml', 'hub-count'), '开发速查：并入端口对照 + 条数徽标');
ok(has('pkg-ref-dev/pages/port-ref/port-ref.js', 'animOf') && has('pkg-ref-dev/pages/port-ref/port-ref.js', 'animType'), '端口对照：animOf 映射函数');
ok(has('pkg-ref-dev/pages/port-ref/port-ref.wxml', 'card-main-row') && has('pkg-ref-dev/pages/port-ref/port-ref.wxml', 'anim-inline'), '端口对照：端口号+动画+服务同行布局');
ok(has('pkg-ref-dev/pages/port-ref/port-ref.wxss', 'packet-forward') && has('pkg-ref-dev/pages/port-ref/port-ref.wxss', 'packet-backward'), '端口对照：双向数据包动画（forward/backward）');
ok(has('pkg-ref-dev/pages/linux/linux.js', 'onScrollToLower') && !has('pkg-ref-dev/pages/linux/linux.wxss', 'backdrop-filter:'), 'Linux：分批渲染 + 去掉实时模糊层');
ok(has('pages/tools/cron/cron.json', 'CRON 解析生成器'), 'CRON：标题补「器」字');
ok(has('pages/tools/cron/cron.js', "'*/30 * * * * ?'") && has('pages/tools/cron/cron.js', '每 7 天') && !has('pages/tools/cron/cron.js', '每半小时') && !has('pages/tools/cron/cron.js', '23:59'), 'CRON：预设增删（+每 7 天 / +每 30 秒，−每半小时 / −每天 23:59）');
ok(has('pages/tools/cron/cron.js', 'withSec') && has('pages/tools/cron/cron.js', 'MAX_POINTS'), 'CRON：6 段 Quartz 解析与候选枚举推导下次执行');
ok(['js', 'wxml', 'wxss', 'json'].every(e => fs.existsSync('pages/tools/braille/braille.' + e)) && app.pages.includes('pages/tools/braille/braille') && tools.some(t => t.id === 'braille') && !!icons.braille, '盲文：拆为独立工具（四件套 + 注册 + 目录 + 图标）');
ok(['enc', 'dec', 'cell'].every(t => has('pages/tools/braille/braille.wxml', "tab === '" + t + "'")) && has('pages/tools/braille/braille.js', 'MAX_CELL') && has('pages/tools/braille/braille.js', 'PRESETS'), '盲文：转为三条任务流（逐格核对 / 反解校验 / 手搭认点）+ 场景短语');
ok(has('pages/tools/braille/braille.js', 'PUNCT_DOTS') && has('pages/tools/braille/braille.js', 'REV_DOT') && has('pages/tools/braille/braille.wxml', 'tbl-hint'), '盲文：点位表单一来源、手搭可反查、速查给出构字规律');
ok(fs.existsSync('tools-test/check-morse-braille.js'), '回归：电键与点字的状态机有脚本兜住（node tools-test/check-morse-braille.js）');
ok(['morse-codec.js', 'keyer-audio.js'].every(f => fs.existsSync('pages/tools/morse/' + f)) && !fs.existsSync('pages/tools/morse/morse-tree-data.js'), '摩尔斯：页内模块（码表与编解码 / 音效），树板数据已随记忆板下线');
ok(['key', 'table', 'codec', 'book', 'train'].every(t => has('pages/tools/morse/morse.wxml', "tab === '" + t + "'")), '摩尔斯：电键/码表/编解码/密码本/训练五模式');
ok(has('pages/tools/morse/morse.js', 'xeasy') && has('pages/tools/morse/morse.js', "name: '快速'") && has('pages/tools/morse/morse.js', 'gapMs') && has('pages/tools/morse/morse.wxss', 'drainA'), '摩尔斯：四档速度 + 停顿窗口倒计时条（不再慢一点就丢进度）');
ok(has('pages/tools/morse/morse.wxml', 'name="morsePad"') && has('pages/tools/morse/morse.wxml', 'class="pad ') && has('pages/tools/morse/morse.wxml', 'tapDot') && !has('pages/tools/morse/morse.wxml', 'tree-board'), '摩尔斯：独立电键区（与显示不重叠，且提供直给点/划键）');
ok(has('pages/tools/text-stat/text-stat.wxml', 'upload-area') && fs.readFileSync('pages/tools/text-stat/text-stat.wxml', 'utf8').indexOf('upload-area') < fs.readFileSync('pages/tools/text-stat/text-stat.wxml', 'utf8').indexOf('textarea'), '文本统计：选择文件区前置');
ok(fs.readFileSync('pages/tools/markdown/markdown.wxml', 'utf8').indexOf('upload-area') < fs.readFileSync('pages/tools/markdown/markdown.wxml', 'utf8').indexOf('textarea'), 'Markdown 预览：选择文件区前置');
const qrJs = fs.readFileSync('pages/tools/qrcode/qrcode.js', 'utf8');
const qrBar = (qrJs.match(/EXAMPLE_BAR = '([^']*)'/) || [, ''])[1];
ok(has('pages/tools/qrcode/qrcode.js', "EXAMPLE_QR = 'Hello'") && has('pages/tools/qrcode/qrcode.wxml', '扫码读取') && has('pages/tools/qrcode/qrcode.js', 'scanCode'), '二维码：示例文案 + 扫码读取');
ok(qrBar && !/[^\x20-\x7e]/.test(qrBar) && qrJs.indexOf('exampleOf(mode)') >= 0 && /loadExample\(\) \{ this\.setData\(\{ content: this\.data\.example/.test(qrJs), '二维码：切到条形码时示例换成纯 ASCII（不再用中文示例撞 Code128 字符集）');
ok(/FG_COLORS = \[[^\]]*\]/.test(fs.readFileSync('pages/tools/qrcode/qrcode.js', 'utf8')) && fs.readFileSync('pages/tools/qrcode/qrcode.js', 'utf8').match(/FG_COLORS = \[([^\]]*)\]/)[1].split(',').length === 8, '二维码：前景色收敛为 8 色');
ok(has('pages/tools/qrcode/qrcode.js', 'sizePx') && has('pages/tools/qrcode/qrcode.wxml', '导出清晰度'), '二维码：尺寸改为导出清晰度');
ok(fs.readFileSync('pages/tools/epub-reader/epub-reader.wxml', 'utf8').indexOf('退出阅读') < fs.readFileSync('pages/tools/epub-reader/epub-reader.wxml', 'utf8').indexOf('r-book'), 'EPUB：退出按钮移到左上避让微信胶囊');
ok(has('utils/zip-reader.js', 'function inflate') && has('utils/pdf-parser.js', 'ObjStm') && has('utils/pdf-parser.js', 'hasText'), '解析引擎：zlib 感知 inflate + PDF 对象流 + 无文本层标记（引擎保留）');
ok(has('pages/tools/web-browser/availability.js', 'AVAILABLE = false') && has('pages/tools/web-browser/web-browser.wxml', '暂不可用'), '在线网页访问：页面内标记暂不可用');
ok(!has('pages/tools/bookmark-manager/bookmark-manager.js', 'sendToBrowser') && !has('pages/tools/bookmark-manager/bookmark-manager.wxml', 'bm-url'), '书签管理器：去网址展示与在线动作');
ok(has('pages/tools/bookmark-manager/bookmark-manager.js', 'buildTree') && has('pages/tools/bookmark-manager/bookmark-manager.js', 'activePath') && has('pages/tools/bookmark-manager/bookmark-manager.wxml', 'bm-act'), '书签管理器：层级树抽屉 + 按钮尺度统一');

// ---------- 本轮二十九项优化（需求 1–29 逐项落地） ----------
// 需求 2：首页顶部胶囊上移 + 拟态玻璃半透明
ok(has('pages/index/index.wxml', 'glass-cap') && has('app.wxss', 'backdrop-filter') && has('app.wxss', '.glass-cap'), '首页：顶部按钮上移 + 拟态玻璃胶囊');
// 需求 3：展开态搜索改底部悬浮条（常用 8 个 + × 清空 + 点空白直接关输入框并回全列表）
const idxSrc = fs.readFileSync('pages/index/index.js', 'utf8');
const idxWxml = fs.readFileSync('pages/index/index.wxml', 'utf8');
const idxCss = fs.readFileSync('pages/index/index.wxss', 'utf8');
ok(/suggestions: \[\]/.test(idxSrc) && has('pages/index/index.js', 'loadTopSearches') && has('utils/storage.js', 'getTopSearches'), '首页：常用搜索改为动态 Top8（按使用频率排序）');
ok(idxWxml.indexOf('class="search-mask" catchtap="closeSearch"') >= 0 && /wx:if="\{\{keyword\}\}" class="sb-clear" catchtap="closeSearch"/.test(idxWxml) && has('pages/index/index.js', 'closeSearch') && !has('pages/index/index.js', 'dismissKeyboard'), '首页：点空白/点 × 都直接关闭输入框并清词回全列表');
ok(idxWxml.indexOf('padding-bottom: {{kbHeight ? kbHeight + 12 : 12}}px') >= 0 && has('pages/index/index.wxml', 'bindfocus="onSearchFocus"') && has('pages/index/index.js', 'ensureKeyboard') && !has('pages/index/index.wxml', 'blur="{{!searchFocus}}"'), '首页：上浮距离只由键盘高度驱动（反复点输入框一致），且去掉了无效的 blur 属性');
ok(has('pages/index/index.wxml', 'bindscroll="onResultsScroll"') && has('pages/index/index.js', 'onResultsScroll') && has('pages/index/index.js', 'this.ensureKeyboard();'), '首页：选常用词/滑动结果列表后把键盘补回（保持待输入状态）');
ok(/\.search-panel\s*\{[^}]*background: #F4F5F7/.test(idxCss) && /\.search-hot-chip\s*\{[^}]*background: #FFFFFF/.test(idxCss) && !/\.search-hot-chip\s*\{[^}]*rgba\(255,255,255,0\.5/.test(idxCss), '首页：常用搜索落在不透明底板上（不透底、不与卡片重叠）');
ok(/\.search-trigger\s*\{[^}]*width: 88%/.test(idxCss) && /\.search-trigger-x\s*\{[^}]*margin-left: auto/.test(idxCss), '首页：搜索胶囊加宽到 88%，有词时 × 贴在胶囊最右侧');
ok(has('pages/index/index.wxml', 'sb-clear') && has('pages/index/index.wxml', 'search-trigger-x') && has('pages/index/index.js', 'clearSearch'), '首页：输入态与胶囊态各有一个 × 可一键清空');
// 需求 4：开发工具排序（开发速查首位、SQL 次位）——首页真正吃的是数组物理顺序，两个口径都要锁
const devArr = tools.filter(t => t.categoryId === 'developer').map(t => t.id);
const devOrder = tools.filter(t => t.categoryId === 'developer').sort((a, b) => a.sort - b.sort).map(t => t.id);
ok(devOrder[0] === 'dev-hub' && devOrder[1] === 'sql', '开发者分类 sort 字段序：dev-hub → sql（实际 ' + devOrder.slice(0, 2).join(' → ') + '）');
ok(devArr[0] === 'dev-hub' && devArr[1] === 'sql', '开发者分类首页展示序（数组物理顺序）：dev-hub → sql（实际 ' + devArr.slice(0, 3).join(' → ') + '）');
// SQL 页 OMKD 数据库标签：四色必须是可辨的 橙/蓝/红/紫身份色，不允许被降饱和收敛成同一片深灰
const sqlCss = fs.readFileSync('pkg-ref-dev/pages/sql/sql.wxss', 'utf8');
const dbHex = ['O', 'M', 'K', 'D'].map((k) => (sqlCss.match(new RegExp('\\.db-tag-' + k + '\\s*\\{[^}]*background:\\s*(#[0-9A-Fa-f]{6})')) || ['', ''])[1]);
function hueOf(hex) {
  const r = parseInt(hex.substr(1, 2), 16) / 255, g = parseInt(hex.substr(3, 2), 16) / 255, b = parseInt(hex.substr(5, 2), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (!d) return -1;
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return h * 60;
}
function satOf(hex) {
  const r = parseInt(hex.substr(1, 2), 16) / 255, g = parseInt(hex.substr(3, 2), 16) / 255, b = parseInt(hex.substr(5, 2), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  return mx ? (mx - mn) / (mx > 0.5 ? 2 - mx - mn : mx + mn) : 0;
}
const dbHue = dbHex.map(hueOf), dbSat = dbHex.map(satOf);
ok(dbHex.every(Boolean) && new Set(dbHex).size === 4 && dbSat.every((s) => s >= 0.45)
  && dbHue[0] >= 20 && dbHue[0] <= 45 && dbHue[1] >= 195 && dbHue[1] <= 230
  && (dbHue[2] <= 12 || dbHue[2] >= 348) && dbHue[3] >= 260 && dbHue[3] <= 300,
  'SQL：OMKD 标签四色为 橙/蓝/红/紫且不相混（' + dbHex.join(' ') + '，饱和度 ' + dbSat.map((s) => (s * 100).toFixed(0) + '%').join('/') + '）');
// 需求 8：ASCII 码表双向查询 + 进制切换 + 分批 + 结果前置
const asciiWxml = fs.readFileSync('pages/tools/ascii/ascii.wxml', 'utf8');
ok(['decodeCodes', 'runLookup', 'setConvMode', 'toggleRadix', 'applyBatch', 'onReachBottom'].every(k => has('pages/tools/ascii/ascii.js', k)) && has('pages/tools/ascii/ascii.wxml', 'list-more'), 'ASCII：文本↔码值双向查询 + 进制切换 + 分批渲染');
ok(asciiWxml.indexOf('class="result-box pre"') >= 0 && asciiWxml.indexOf('bindinput="onText"') > asciiWxml.indexOf('class="result-box pre"') && asciiWxml.indexOf('bindinput="onQueryInput"') > asciiWxml.indexOf('class="detail pre"'), 'ASCII：互转与单字符详情都是结果前置');
ok(icons.ascii.text === 'ASC', 'ASCII 图标不再用 A97，改为 ASC');
// 需求 9：Docker / Redis 命令补充与官方真图标
const dockerData = require('../pkg-ref-dev/pages/docker/docker-data');
const redisData = require('../pkg-ref-dev/pages/redis/redis-data');
ok(dockerData.commands.length >= 80 && dockerData.categories.length >= 8, 'Docker 命令 ≥80（实际 ' + dockerData.commands.length + ' 条 / ' + dockerData.categories.length + ' 类）');
ok(redisData.commands.length >= 100 && redisData.categories.length >= 8, 'Redis 命令 ≥100（实际 ' + redisData.commands.length + ' 条 / ' + redisData.categories.length + ' 类）');
const BRAND = ['docker', 'git', 'redis', 'markdown'];
ok(BRAND.every(k => /^<svg /.test(icons[k].svg || '') && icons[k].svg.length <= 8192), 'Docker/Git/Redis/Markdown 用官方 SVG 真图标（单个 ≤8KB）');
ok(icons.docker.background === '#2496ED' && icons.git.background === '#F05032' && icons.redis.background === '#D82C1F', '品牌图标底色取官方品牌色（Docker 蓝 / Git 橙 / Redis 红）');
const svgBytes = BRAND.reduce((s, k) => s + icons[k].svg.length, 0);
ok(svgBytes <= 24 * 1024, '真图标 SVG 合计 ' + (svgBytes / 1024).toFixed(1) + 'KB，主包体积可控');
ok(BRAND.every(k => !!icons[k].text), '品牌图标仍保留 text 作降级底本');
ok(has('components/tool-icon/index.js', 'encodeURIComponent') && has('components/tool-icon/index.wxml', 'class="brand-mark"') && has('components/tool-icon/index.wxss', '.brand-mark'), 'tool-icon 组件支持 svg → data URI 背层');
ok(has('pkg-ref-life/pages/website/website.js', 'favicon.ico') && has('pkg-ref-life/pages/website/website.js', 'onIconError') && has('pkg-ref-life/pages/website/website.wxml', 'class="badge-img"'), '网址大全：优先用站点自身 favicon，失败降级回字母徽章');
// 图标配色：每个工具一组独立彩色，禁止被收敛成同色系（用户明确要求保留多彩宫格）
const iconList = Object.keys(icons).filter(k => k !== 'default').map(k => icons[k]);
const iconFg = new Set(iconList.map(i => i.color));
const devFg = new Set(['json', 'sql', 'regex', 'jwt', 'hash', 'timestamp', 'uuid', 'cron', 'ascii', 'git', 'docker', 'redis', 'http-code', 'mime', 'port-ref'].map(k => icons[k].color));
ok(iconList.length >= 70 && iconFg.size >= 28 && devFg.size >= 10, '图标配色保持多彩：' + iconList.length + ' 个图标 / ' + iconFg.size + ' 种前景色，开发分类内 ' + devFg.size + ' 种');
ok(['linux', 'morse', 'pwd-vault'].every(k => icons[k].background === '#1B202E' && icons[k].color === '#7EE787'), '终端质感图标仍为深底荧光绿');
// 需求 10–14：默认值、可复制、结果前置
const hexW = fs.readFileSync('pages/tools/hex-convert/hex-convert.wxml', 'utf8');
ok(hexW.indexOf('换算关系') >= 0 && hexW.indexOf('换算关系') < hexW.indexOf('输入进制'), '进制转换：换算关系前置到输入进制上方');
ok(has('pages/tools/case-convert/case-convert.js', "style: 'pascal'"), '命名转换：默认目标风格为大驼峰');
ok(has('pages/tools/regex/regex.js', 'copyPattern') && has('pages/tools/regex/regex.wxml', '复制表达式'), '正则：表达式可复制（正文 / JS 字面量）');
ok(has('pages/tools/text-stat/text-stat.js', 'onShareAppMessage') && has('pages/tools/text-stat/text-stat.wxml', 'open-type="share"'), '文本统计：结果可分享给好友');
const diffW = fs.readFileSync('pages/tools/text-diff/text-diff.wxml', 'utf8');
ok(diffW.indexOf('差异结果') >= 0 && diffW.indexOf('差异结果') < diffW.indexOf('<textarea'), '文本 Diff：差异结果前置');
// 需求 16：常用电话补充
const phoneData = require('../pkg-ref-life/pages/phone/phone-data');
ok(phoneData.phones.length >= 80 && phoneData.categories.length >= 8, '常用电话 ≥80（实际 ' + phoneData.phones.length + ' 个 / ' + phoneData.categories.length + ' 类）');
// 需求 17：抽签「显示末位 ≠ 中奖者」错配修复 + 停顿落位 + 结果前置
const drawSrc = fs.readFileSync('pages/tools/random-draw/random-draw.js', 'utf8');
ok(has('pages/tools/random-draw/random-draw.js', '_picked') && drawSrc.indexOf('settle') >= 0 && drawSrc.indexOf('pageScrollTo') >= 0, '抽签：中奖名单由 _picked 单一来源落位 + 开奖自动滚回顶部');
ok(fs.existsSync('tools-test/check-random-draw.js'), '回归：抽签落位逻辑有脚本兜住');
// 需求 18：日期测算台（原商务日期助手）五类测算 + 实时出结果
ok(has('pages/tools/date-plan/date-plan.js', '考勤加班') && ['setTermMode', 'setPayMode', 'setOtType', 'toggleFlag'].every(k => has('pages/tools/date-plan/date-plan.js', k)), '日期测算台：工期/账期/工作日/补偿/考勤加班 五类可算');
ok(fs.existsSync('tools-test/check-date-plan.js'), '回归：日期测算台有脚本兜住');
// 需求 8：工具重命名——对外展示名已全部改掉，只允许代码注释里保留旧名痕迹
ok(tools.some((t) => t.id === 'date-plan' && t.name === '日期测算台'), 'tools.js 展示名已改为日期测算台');
ok(has('pages/tools/date-plan/date-plan.wxml', '日期测算台') && has('pages/tools/date-plan/date-plan.json', '日期测算台'), '页内标题与导航栏标题同步改名');
ok(['pages/tools/date-plan/date-plan.wxml', 'pages/tools/date-plan/date-plan.json', 'data/tools.js'].every((f) => !has(f, '商务日期')), '对用户可见的文案不再出现旧名「商务日期助手」');
// 需求 19：分组排班多模式
const groupSrc = fs.readFileSync('pages/tools/group-tool/group-tool.js', 'utf8');
ok(['seq', 'random', 'balance'].every(id => groupSrc.indexOf("id: '" + id + "'") >= 0), '分组排班：顺序轮转 / 随机抽班 / 均衡补差 三模式');
ok(fs.existsSync('tools-test/check-group-tool.js'), '回归：分组排班算法有脚本兜住');
// 需求 20：活动流程模板状态回写 + 时段分布图
ok(has('pages/tools/schedule-gen/schedule-gen.js', 'analyze') && has('pages/tools/schedule-gen/schedule-gen.wxml', 'hours') && has('pages/tools/schedule-gen/schedule-gen.js', 'initTab') && has('pages/tools/schedule-gen/schedule-gen.js', 'preset'), '活动流程：模板与条目同进同退 + 小时分桶分布图');
ok(fs.existsSync('tools-test/check-schedule-gen.js'), '回归：流程模板状态有脚本兜住');
// 需求 22：学习速查拆二级（学科 → 分支）+ 背诵口诀
ok(has('pkg-edu/pages/knowledge/knowledge.js', 'selectSubject') && has('pkg-edu/pages/knowledge/knowledge.js', 'subjectTabs') && has('pkg-edu/pages/knowledge/knowledge-data.js', 'mnemonics') && has('pkg-edu/pages/knowledge/knowledge.wxml', '口诀'), '学科常识：一级学科→二级分支 + 背诵口诀卡');
ok(fs.existsSync('tools-test/check-study.js'), '回归：学习速查各子页有脚本兜住');
// 需求 25：在线网页访问去重复提示 + 不可用时仍可粘贴/记录/复制/转跳网址大全
ok(!has('pages/tools/web-browser/web-browser.wxml', 'rule-desc') && has('pages/tools/web-browser/web-browser.wxml', 'wc-alt') && has('pages/tools/web-browser/web-browser.js', 'pasteUrl') && has('pages/tools/web-browser/web-browser.js', 'saveHistory'), '在线网页访问：规则提示只留一处 + 不可用时仍可粘贴/落历史/复制');
// 需求 26：书签层级改底部弹层（遮罩/抽屉压过吸顶搜索）+ 层级与标签互斥
const bmCss = fs.readFileSync('pages/tools/bookmark-manager/bookmark-manager.wxss', 'utf8');
ok(/\.tree-drawer\s*\{[^}]*bottom: 0/.test(bmCss) && /z-index: 61/.test(bmCss) && /z-index: 60/.test(bmCss) && has('pages/tools/bookmark-manager/bookmark-manager.wxss', '.ti-fold.has'), '书签层级：底部弹层（z-index 60/61 压过吸顶搜索）+ 点击热区');
ok(has('pages/tools/bookmark-manager/bookmark-manager.js', 'applyPath') && has('pages/tools/bookmark-manager/bookmark-manager.js', 'activePath') && has('pages/tools/bookmark-manager/bookmark-manager.wxml', 'path-exit'), '书签层级：与标签互斥且可退出');
ok(fs.existsSync('tools-test/check-bookmark-path.js'), '回归：层级/标签互斥有脚本兜住');
// 需求 27：时间戳补「日期转时间戳」方向
ok(has('pages/tools/timestamp/timestamp.js', 'convertDate') && has('pages/tools/timestamp/timestamp.js', 'onDateChange') && has('pages/tools/timestamp/timestamp.wxml', 'picker'), '时间戳：日期→时间戳方向可用（日期/时间 picker 实时换算）');
// 全站回归脚本入口齐全
['check-jokes.js', 'check-ascii.js'].forEach(f => ok(fs.existsSync('tools-test/' + f), '回归脚本存在 ' + f));

// ---------- 9. Excel 拆入分包与主包体积红线 ----------
const SUB_ROOT = 'pkg-excel';
ok(!app.pages.some((p) => p.indexOf('/excel') >= 0), '主包页面列表不再含 Excel 页');
ok((app.subPackages || []).some((s) => s.root === SUB_ROOT && s.pages.indexOf('pages/excel/excel') >= 0), 'app.json subPackages 声明 pkg-excel/pages/excel/excel');
ok(['js', 'wxml', 'wxss', 'json'].every((e) => fs.existsSync(SUB_ROOT + '/pages/excel/excel.' + e)), '分包内 Excel 四件套齐全');
ok(fs.existsSync(SUB_ROOT + '/utils/xlsx.min.js') && !fs.existsSync('utils/xlsx.min.js'), 'SheetJS 引擎已随分包放置（主包 utils/ 不再含 861KB 引擎）');
ok(!has(SUB_ROOT + '/pages/excel/excel.js', "require('../../../utils/xlsx"), '分包页引用本包内引擎');
ok(tools.some((t) => t.id === 'excel' && t.path === SUB_ROOT + '/pages/excel/excel'), 'tools.js 跳转路径指向分包页面');

// 打包体积粗筛：按 project.config.json 的 packOptions.ignore 排除非运行时文件，
// 分别累加主包与各分包的原始体积（真机以 minify 后为准，此处按 ≈81% 折算留余量）。
const IGNORE = require('../project.config.json').packOptions.ignore || [];
const ignFolder = IGNORE.filter((i) => i.type === 'folder').map((i) => i.value.replace(/[\\/]+$/, ''));
const ignFile = IGNORE.filter((i) => i.type === 'file').map((i) => i.value).concat(['project.config.json', 'project.private.config.json']);
function packSize(dir) {
  let sum = 0;
  (function walk(d, rel) {
    fs.readdirSync(d).forEach((f) => {
      const fp = path.join(d, f);
      const r = rel ? rel + '/' + f : f;
      const st = fs.statSync(fp);
      if (st.isDirectory()) {
        if (f !== 'node_modules' && f !== '.git' && ignFolder.indexOf(r) < 0) walk(fp, r);
      } else if (ignFile.indexOf(r) < 0) sum += st.size;
    });
  })(dir, dir === '.' ? '' : dir);
  return sum;
}
const MAIN_LIMIT = 2 * 1024 * 1024;
// 主包体积 = 全仓根目录 − 全部分包目录（只减 pkg-excel 会把新分包算进主包）
const subKB = (app.subPackages || []).reduce((sum, s) => sum + (fs.existsSync(s.root) ? packSize(s.root) : 0), 0);
const mainKB = packSize('.') - subKB;
ok(mainKB < MAIN_LIMIT * 0.9, '主包原始体积 ' + (mainKB / 1024).toFixed(0) + 'KB 低于 2MB 红线（折算后余量充足）');
(app.subPackages || []).forEach((s) => {
  const kb = packSize(s.root);
  ok(kb < MAIN_LIMIT * 0.9, '分包 ' + s.root + ' 体积 ' + (kb / 1024).toFixed(0) + 'KB 低于 2MB 红线');
});

// ---------- 10. 全站速查页分批渲染 + 配色体系（需求 1 / 去 AI 味） ----------
const BATCHED = ['linux', 'medicine', 'sql', 'git', 'docker', 'redis', 'http-code', 'mime',
  'port-ref', 'spec-ref', 'phone', 'website', 'body-ref', 'geo-ref',
  'periodic', 'knowledge', 'travel-talk', 'palette'];
// 页面目录不写死：已注册的工具取 tools.js path，被收敛/拆包的页按目录探测，拆包搬页后不会漏检
const toolPath = {};
tools.forEach((t) => { toolPath[t.id] = t.path; });
BATCHED.forEach((id) => {
  const f = toolPath[id] || pageBase(id);
  ok(!!f && ALL_PAGES.indexOf(f) >= 0, '分批页 ' + id + ' 的 path 已在 app.json 声明：' + f);
  // 全站速查页统一走无回弹 scroll-view：触底加载改用 onScrollToLower（不再是页面级 onReachBottom）
  ok(f && has(f + '.js', 'onScrollToLower') && has(f + '.js', '_renderCount') && has(f + '.js', 'applyBatch')
    && has(f + '.wxml', 'list-more') && has(f + '.wxml', 'page-scroll') && has(f + '.wxss', '.list-more'), '分批渲染 ' + id + '（scroll-view）');
});
// 去紫扫描覆盖主包与全部分包页面：取 app.json 注册清单，不再 readdir 主包目录（否则拆包页的样式会游离在检查外）
const styleAll = ['.'].concat(ALL_PAGES).map((p) => {
  const f = p === '.' ? 'app.wxss' : p + '.wxss';
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
}).join('\n') + fs.readFileSync('pages/index/index.wxss', 'utf8');
ok(!/4F46E5|6366F1|625BF6|6B67E8|4338CA|5147C8|EEF0FF|E6E8FF|DDE1FF/.test(styleAll), '全站无残留高饱和靛紫（主色已改墨 + 钢蓝）');
ok(has('app.wxss', '#242A3C') && has('app.wxss', '.glass-cap') && has('app.wxss', '#2E5478'), '全局令牌：墨色主行动 + 玻璃胶囊 + 钢蓝强调');

// ---------- 11. CRON 预设按间隔从短到长排序（需求 7） ----------
const cronSrc = fs.readFileSync('pages/tools/cron/cron.js', 'utf8');
const presetOrder = ['每 30 秒', '每分钟', '每 10 分钟', '每小时第 15 分', '每小时整点', '每 6 小时', '每天 0 点', '每天 8:30', '每 7 天', '工作日 9 点', '每月 1 号'];
let last = -1, sorted = true;
presetOrder.forEach((n) => { const i = cronSrc.indexOf(n); if (i < 0 || i < last) sorted = false; last = i; });
ok(sorted, 'CRON 预设：间隔短的在前、特殊调度在后');

// ---------- 12. 文本统计结果带数据来源（需求 5） ----------
const statJs = fs.readFileSync('pages/tools/text-stat/text-stat.js', 'utf8');
ok(/srcType: 'manual'/.test(statJs) && /srcName: ''/.test(statJs) && /srcSize: ''/.test(statJs), '统计页维护来源状态（manual / file + 文件名 + 大小）');
ok(/srcType: 'file'/.test(statJs) && /sizeText\(file\.size\)/.test(statJs), '选文件读盘成功后记录文件名与大小');
ok(/onInput\(e\) \{ this\.setData\(\{ input: e\.detail\.value, srcType: 'manual'/.test(statJs), '手动改过文本后来源自动回落为手动输入');
ok(/sourceLine\(\)/.test(statJs) && statJs.indexOf('this.sourceLine(), ') > 0, '复制摘要首行为数据来源');
ok(statJs.indexOf("ctx.fillText(srcText, PAD, 128)") > 0 && /H = 744/.test(statJs) && /y = 156 \+ Math\.floor/.test(statJs) && /382\.5/.test(statJs) && /y = 404 \+ i \* 44/.test(statJs), '保存图片画出来源行并整体下移排版（canvas 高 744）');
ok(/title \+= '（' \+ this\.data\.srcName \+ '）'/.test(statJs), '分享卡片标题附文件名');
ok(has('pages/tools/text-stat/text-stat.wxml', 'src-line') && has('pages/tools/text-stat/text-stat.wxml', '数据来源：微信文件'), '结果区页面内也直接展示来源');
ok(has('pages/tools/text-stat/text-stat.wxss', '.src-line') && /\.offscreen-canvas \{[^}]*744px/.test(fs.readFileSync('pages/tools/text-stat/text-stat.wxss', 'utf8')), '来源样式存在且离屏画布尺寸与绘图一致');

// ---------- 13. 文本 Diff 输入区与主按钮防误触（需求 6） ----------
const diffWxml = fs.readFileSync('pages/tools/text-diff/text-diff.wxml', 'utf8');
const diffJs = fs.readFileSync('pages/tools/text-diff/text-diff.js', 'utf8');
const diffCss = fs.readFileSync('pages/tools/text-diff/text-diff.wxss', 'utf8');
ok((diffWxml.match(/class="x-btn /g) || []).length === 2, '两段输入各有一个独立清空 ×');
ok(/clearOne\(e\)/.test(diffJs) && /dataset\.k/.test(diffJs) && /\{ textA: '' \}/.test(diffJs) && /\{ textB: '' \}/.test(diffJs), '单框清空只动一段并重算');
ok(/\.ipt\.area\.fix \{ min-height: 300rpx; height: 300rpx/.test(diffCss) && (diffWxml.match(/area fix/g) || []).length === 2, '输入区高度固定（超出框内滑）');
ok(/class="duo"/.test(diffWxml) && /\.duo \{ display: flex/.test(diffCss) && (diffWxml.match(/col-tag tag-/g) || []).length === 2, '两段输入左右并排且带 A/B 小徽标（一眼对得上哪段是哪段）');
ok(/\.run-btn \{ height: 104rpx/.test(diffCss) && /btn-wide run-btn/.test(diffWxml) && /safe-area-inset-bottom/.test(diffCss), '对比按钮加高整行且页尾留安全区');
ok((diffWxml.match(/bindtap="(run|loadExample|swapAB|clearAll|clearOne)"/g) || []).length === 6, '输入卡行动按钮齐备');

// ---------- 14. 随机抽签多人同转同开（需求 7） ----------
const drawJs = fs.readFileSync('pages/tools/random-draw/random-draw.js', 'utf8');
const drawWxml = fs.readFileSync('pages/tools/random-draw/random-draw.wxml', 'utf8');
ok(/_rollAll\(k\)/.test(drawJs) && /_landAll\(\)/.test(drawJs) && /rollingSlots: this\._spin\(k\)/.test(drawJs), '一次全部模式：N 个坑位同时跳动');
ok(!/STEP_MS/.test(drawJs) && /result: this\._picked/.test(drawJs), '取消逐条落位，定格后整套名字一次性开完');
ok(/function rollFont\(k\)/.test(drawJs) && /rollFont\(k\)/.test(drawJs), '同转人数越多字号自动缩小');
ok(/wx:for="{{rollingSlots}}"/.test(drawWxml) && /class="roll-dot">·</.test(drawWxml), '渲染层用「·」把多个名字连成一排');
ok(/animation-delay: {{index \* 60}}ms/.test(drawWxml) && /rollingSlots: \[finalName\], settle: true, rollFont: 56/.test(drawJs), '结果错峰弹入且依次模式定格依旧放大');

// ---------- 15. 分组排班结果导出图片（需求 9） ----------
const groupJs = fs.readFileSync('pages/tools/group-tool/group-tool.js', 'utf8');
const groupWxml = fs.readFileSync('pages/tools/group-tool/group-tool.wxml', 'utf8');
ok(/ruleText\(\)/.test(groupJs) && /\u5206\u7ec4\u89c4\u5219\uff1a/.test(groupJs) && /\u6392\u73ed\u89c4\u5219\uff1a/.test(groupJs), '图片头部带当前 Tab 的完整规则文案');
ok(/buildBlocks\(\)/.test(groupJs) && /'\u5168\u90e8\u540d\u5355\uff08'/.test(groupJs) && /\u6bcf\u4eba\u503c\u73ed\u6b21\u6570/.test(groupJs), '图上包含全部人员名单与值班次数统计');
ok(/function wrapText\(/.test(groupJs) && /CMAX_H = 3200/.test(groupJs) && /\u5b8c\u6574\u7ed3\u679c\u8bf7\u7528\u300c\u590d\u5236\u5168\u90e8\u300d/.test(groupJs), '长名单逐字折行 + 超高截断提示');
ok(/saveImage\(\)/.test(groupJs) && /doSaveAlbum\(/.test(groupJs), '导出走 canvas 2d + 相册保存（含权限引导）');
ok((groupWxml.match(/bindtap="saveImage"/g) || []).length === 2 && /id="exportCanvas"/.test(groupWxml), '分组与轮值两张结果卡都有「存为图片」');
ok(has('pages/tools/group-tool/group-tool.wxss', '.offscreen-canvas') && /cvH/.test(groupWxml), '离屏画布宽度固定、高度按内容实测');

// ---------- 16. 本轮七项体验修正（搜索底板 / 前置防跳 / Diff 美化 / 导出反馈 / 口诀折叠 / 音效跟手 / 配色入口） ----------
// ① 搜索：键盘高度垫在不透明底板自己的下内边距上（挂透明 shell 会留一条透卡的缝）
ok(/<view class="search-panel" style="padding-bottom: \{\{kbHeight \? kbHeight \+ 12 : 12\}\}px;">/.test(idxWxml) && !/search-shell" style=[^>]*padding-bottom/.test(idxWxml), '搜索：键盘高度由不透明底板承载（输入框与键盘之间不透卡片）');
ok(/\.search-mask \{[^}]*linear-gradient\(/.test(idxCss) && /class="search-grabber"/.test(idxWxml) && /class="sr-count"/.test(idxWxml), '搜索：遮罩自上而下渐深 + 底板把手与结果计数行');
// ② 底板与结果列表都可收缩：否则「常用词 + 42vh 结果 + 键盘高」总和高过视口，输入条被顶到键盘下面
ok(/\.search-panel \{[^}]*flex: 0 1 auto;[^}]*min-height: 0/.test(idxCss) && /\.search-results \{[^}]*flex: 0 1 auto;[^}]*min-height: 0/.test(idxCss) && /\.search-hot \{ flex: 0 0 auto/.test(idxCss), '搜索：底板可收缩、结果列表让步（出结果后输入框不被键盘吃掉）');
ok(/applyKb\(h\)/.test(idxSrc) && /_kbPeak/.test(idxSrc) && /bindkeyboardheightchange="onInputKeyboard"/.test(idxWxml), '搜索：键盘高度取双来源峰值，不把候选栏出现后的回落当成收键盘');
// ③ 结果前置的跳动感：结果区固定高度内滚，空态与有结果同高，输入时 textarea 不再被一路下推
const ascW = fs.readFileSync('pages/tools/ascii/ascii.wxml', 'utf8');
const ascC = fs.readFileSync('pages/tools/ascii/ascii.wxss', 'utf8');
const brlW = fs.readFileSync('pages/tools/braille/braille.wxml', 'utf8');
const brlC = fs.readFileSync('pages/tools/braille/braille.wxss', 'utf8');
ok((ascW.match(/class="res-zone/g) || []).length === 3 && /\.res-zone \{ height: 400rpx/.test(ascC) && /\.res-empty/.test(ascC), 'ASCII 码表：三处结果区定高内滚，空态占位同高（逐字输入不跳页）');
ok(/class="bc-zone"/.test(brlW) && /\.bc-zone \{[^}]*height: 420rpx/.test(brlC) && /\.res-empty/.test(brlC), '盲文点字：逐格点位区定高内滚，输入不带动整页');
ok(/scroll-y enhanced/.test(ascW) && /scroll-y enhanced/.test(brlW), '定高结果区走的是内部 scroll-view（不是页内滚动）');
ok(/toggleOnlyDiff\(\)/.test(diffJs) && /mini-btn \{\{onlyDiff/.test(diffWxml) && /class="dmark"/.test(diffWxml) && /class="dl-hint"/.test(diffWxml), 'Diff：只看差异 + 行记号 + 双行号说明（结果区不再是一排小字）');
// ④ 导出图片“点了没反应”：画布留在可渲染位置 + 等布局回调 + 全程 loading/失败原因外显
const groupCss = fs.readFileSync('pages/tools/group-tool/group-tool.wxss', 'utf8');
ok(!/\.offscreen-canvas \{[^}]*200vw/.test(groupCss) && /\.offscreen-canvas \{[^}]*opacity: 0/.test(groupCss) && /z-index: -1/.test(groupCss), '排班导出：离屏画布不再推到视口外（真机不渲染导致导出无反应）');
ok(/setData\(\{ cvH: plan\.H \}/.test(groupJs) && /\}, 30\)/.test(groupJs) && /_exporting/.test(groupJs) && /failExport\(/.test(groupJs) && /showLoading/.test(groupJs), '排班导出：等尺寸落地后再绘制，带连点保护与失败原因提示');
// ⑤ 口诀：补全到 18 条 + 逐条折叠（默认只展开一条）+ 分组标题 + 复制全部
const perJs = fs.readFileSync('pkg-ref-life/pages/periodic/periodic.js', 'utf8');
const perW = fs.readFileSync('pkg-ref-life/pages/periodic/periodic.wxml', 'utf8');
ok(require('../pkg-ref-life/pages/periodic/periodic-data').mnemonics.length === 18, '元素周期表：整套口诀 18 条');
ok(/toggleOne\(e\)/.test(perJs) && /copyMnemonics\(\)/.test(perJs) && /class="mn-brief"/.test(perW) && /class="mn-gap"/.test(perW) && /open: i === 0/.test(perJs), '元素周期表：口诀逐条折叠（只占一行一条）+ 分组 + 复制全部');
// ⑥ 音效跟手：WebAudio 即时起音 + 按下常鸣（不再等松手才补一声）
ok(has('pages/tools/morse/keyer-audio.js', 'createWebAudioContext') && has('pages/tools/morse/keyer-audio.js', 'toneBegin') && has('pages/tools/morse/keyer-audio.js', 'toneEnd') && has('pages/tools/morse/keyer-audio.js', 'createInnerAudioContext'), '摩尔斯：音效优先走 WebAudio 时间轴，保留 InnerAudio 回退');
ok(/audio\.toneBegin\(\)/.test(fs.readFileSync('pages/tools/morse/morse.js', 'utf8')) && /beginPress\(store\)/.test(fs.readFileSync('pages/tools/morse/morse.js', 'utf8')), '摩尔斯：按下电键就起音、松手收尾');
// ⑦ 配色美学入口：从标题旁一行小字升级成整幅入口卡（色带 + 组数 + 行动词）
const colW = fs.readFileSync('pages/tools/color/color.wxml', 'utf8');
ok(/class="panel pa-card" bindtap="goPalette"/.test(colW) && has('pages/tools/color/color.wxss', '.pa-strip') && has('pages/tools/color/color.js', 'palettePeek'), '颜色转换：配色美学做成整幅入口卡');

// ---------- 17. 品牌改名藏宝侠 + 头像图片化 + 导出退路（本批） ----------
// ① 改名不能有漏网：源码与文档里不再出现旧名（xlsx.min.js 的码表里有同形字，属误匹配，跳过）
// 旧名用转义写：本文件自己也在扫描范围内，写成字面量会被自己命中
const OLD_NAME = '\u85cf\u5b9d\u5323';
function scanOldName(dir, out) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach((ent) => {
    const p = dir + '/' + ent.name;
    if (ent.isDirectory()) { if (ent.name !== 'node_modules') scanOldName(p, out); return; }
    if (!/\.(js|json|wxml|wxss|md)$/.test(ent.name) || ent.name === 'xlsx.min.js') return;
    // 逐行判定：首页副标题（class="brand-subtitle"）那行是有意写的宣传文案（品牌名已换新的），
    // 不视为残留；其余位置命中旧名仍算改名漏网。旧名在注释里依旧只能靠变量拼
    const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/);
    if (lines.some((l) => l.indexOf(OLD_NAME) >= 0 && !/brand-subtitle/.test(l))) out.push(p);
  });
  return out;
}
const oldNameHits = scanOldName('.', []);
ok(oldNameHits.length === 0, '全站改名：不再有旧品牌名（残留 ' + oldNameHits.length + ' 处：' + oldNameHits.join(',') + '）');
ok(has('app.json', '"藏宝侠-工具集合"') && has('config/app-config.js', '藏宝侠'), '应用名与导航标题同步为新品牌名');
// ② 首页头像换成品牌图（不再是一个文字块），且两张图都在 assets/ 里
const idxW = fs.readFileSync('pages/index/index.wxml', 'utf8');
ok(/<image class="brand-mark" src="\/assets\/brand-logo\.jpg"[^>]*bindtap="openReward"/.test(idxW), '首页头像：改用 /assets/brand-logo.jpg 图片，仍绑定打赏弹窗');
ok(/\.brand-mark \{[^}]*flex-shrink: 0/.test(fs.readFileSync('pages/index/index.wxss', 'utf8')) && !/\.brand-mark \{[^}]*font-size/.test(fs.readFileSync('pages/index/index.wxss', 'utf8')), '首页头像样式：图片尺寸固定不再残留文字居中样式');
ok(fs.existsSync('assets/brand-logo.jpg') && !/\.(jpg|png)$/.test(fs.readdirSync('.').filter((f) => /^(cangbaox|微信)/.test(f)).join('')), '图片已归入 assets/，项目根目录不留图片');
ok(/src="\/assets\/qr-reward\.jpg"/.test(idxW) && !fs.existsSync('assets/qr-reward.png'), '收款码只留一份（.jpg），wxml 引用同步');
ok(!/LAZE\.jpg|微信收款码\.jpg/.test(fs.readFileSync('project.config.json', 'utf8')), 'packOptions.ignore 不再指已不存在的根目录图片');
// ③ 排班导出：2d 节点拿不到时要能退到 canvas-id 旧接口（真机「画布未就绪」的出路）
const grpJs = fs.readFileSync('pages/tools/group-tool/group-tool.js', 'utf8');
ok(/createCanvasContext/.test(grpJs) && /exportLegacy/.test(grpJs) && /tries < 3/.test(grpJs), '排班导出：2d 查不到时重试并退到 canvas-id 旧接口');
ok(/canvas-id="exportLegacy"/.test(fs.readFileSync('pages/tools/group-tool/group-tool.wxml', 'utf8')), '排班导出：退路所需的旧式 canvas 节点真的在页面上');
ok(/doneExport\(\)/.test(grpJs) && /success: \(r2\) => \{ this\.doneExport\(\)/.test(grpJs), '排班导出：成功后清掉兜底计时（不会过十几秒凭空弹超时提示）');
// ④ 其余三个 canvas 工具不再“单查一次拿不到就报错”，统一走带重试的节点查询
const CN = ['pages/tools/qrcode/qrcode.js', 'pages/tools/receipt/receipt.js', 'pages/tools/text-stat/text-stat.js'];
ok(CN.every((f) => has(f, 'canvasNode.queryNode2d') && !/fields\(\{ node: true/.test(fs.readFileSync(f, 'utf8'))), '二维码/借条/文本统计：改用 utils/canvas-node.js 的重试查询（消除「画布未就绪」误报）');
ok(has('utils/canvas-node.js', 'TRIES') && has('utils/canvas-node.js', 'done(null)'), '节点查询工具：有限次重试，最末才回 null 交由调用方说原因');

// ---------- 18. 本批：立项判据入文档 + 写日历 / 批量核验 / lang-ref 下线 ----------
// ① 判据必须写进两份文档（每加一个工具先过五问），不然下次又会默默产一堆 AI 射程内的清单
const specDoc = fs.readFileSync('开发设计规范.md', 'utf8');
const guideDoc = fs.readFileSync('docs/新增工具开发指南.md', 'utf8');
ok(/五问/.test(specDoc) && /A 档/.test(specDoc) && /C 档/.test(specDoc), '规范文档：五问 + A/B/C 三档已入立项章节');
ok(/五问/.test(guideDoc) && /C 档/.test(guideDoc), '开发指南：新增工具先过五问、C 档默认不新增');
// ② 写手机日历：单位换算/授权引导/隐私失败分类/不支持降级统一在 util，四个页共用（不在页内各写一份）
const calJs = fs.readFileSync('utils/phone-calendar.js', 'utf8');
ok(/startTime/.test(calJs) && /1e11/.test(calJs), '日历 util：毫秒→秒级时间戳换算（传错了会写到五万年后）');
ok(/privacy/i.test(calJs) && /openSetting/.test(calJs), '日历 util：区分「隐私未声明」与「授权被拒」，被拒引导去设置');
ok(/addPhoneRepeatCalendar/.test(calJs) && /repeatInterval/.test(calJs), '日历 util：支持重复事件');
ok(/function addMany/.test(calJs) && /slice\(0, 50\)/.test(calJs) && /function describe/.test(calJs), '日历 util：批量串行写入限 50 条 + 降级用的事件文本');
['reminder', 'date-plan', 'schedule-gen', 'group-tool'].forEach(id => {
  ok(has('pages/tools/' + id + '/' + id + '.js', "require('../../../utils/phone-calendar')"), id + '：已接入写手机日历');
});
ok(has('pages/tools/reminder/reminder.wxml', 'addToCalendar'), '到期倒计时：列表行内有「入历」按钮');
// ③ 批量核验：15 类共用一个核验页，入口带 ?kind=；粘贴与文件导入可合并，CSV 要标记不合规
const verify = require('../pkg-verify/utils/verify-rules');
ok(verify.KINDS.length === 15, '核验引擎：15 类（实际 ' + verify.KINDS.length + '）');
ok(verify.KINDS.every(k => k.id && k.name && k.unit && k.example && k.rule && k.scope), '核验引擎：每类元数据与诚实边界齐备');
ok(verify.KINDS.every(k => !!icons['vf-' + k.id]), '核验：15 类入口图标齐备');
const vfHubJs = fs.readFileSync('pkg-verify/pages/check-hub/check-hub.js', 'utf8');
ok(vfHubJs.indexOf("?kind=' + id") >= 0 && verify.KINDS.every(k => vfHubJs.indexOf("'" + k.id + "'") >= 0), '核验入口：每类一个入口且带 ?kind= 跳同一页');
ok(vfHubJs.indexOf("require('../../utils/verify-rules')") >= 0, '核验入口：引擎随包同放，入口页引本包路径');
const bvJs = fs.readFileSync('pkg-verify/pages/batch-verify/batch-verify.js', 'utf8');
const bvW = fs.readFileSync('pkg-verify/pages/batch-verify/batch-verify.wxml', 'utf8');
ok(/wx\.chooseMessageFile/.test(bvJs) && /looksHeader/.test(bvJs) && /merge\(/.test(bvJs), '核验页：聊天文件导入并与粘贴内容合并（自动跳表头）');
ok(/USER_DATA_PATH/.test(bvJs) && /shareFileMessage/.test(bvJs) && /degrade\(/.test(bvJs) && /setClipboardData/.test(bvJs), '核验页：导出 CSV 走文件分享，不支持时降级为复制');
ok(/bindtap="onFilter"/.test(bvW) && /data-bad="1"/.test(bvW) && /bindtap="more"/.test(bvW), '核验页：四态筛选 + 只导不合规 + 分批显示');
ok(/CAP = 1000/.test(bvJs) && /items\.length > CAP/.test(bvJs), '核验页：超过 1000 条要提示截断（防误粘大文件卡渲染层）');
ok(tools.some(t => t.id === 'check-hub' && t.categoryId === 'text'), '批量核验已进目录（文本工具分类）');
// ④ lang-ref 下线：页面/注册/图标/入口全部回收，主包额度让给有交互的工具
ok(!fs.existsSync('pages/tools/lang-ref') && !app.pages.some(p => p.indexOf('lang-ref') >= 0), 'lang-ref 页面与注册已删除');
ok(!icons['lang-ref'] && !has('pages/tools/study-hub/study-hub.js', 'lang-ref'), 'lang-ref 图标与 hub 入口已清理');
ok(has('pages/tools/study-hub/study-hub.js', 'GROUPS') && has('pages/tools/study-hub/study-hub.wxml', 'group-title'), '学习速查：入口分组（小抄 / 练习）');
// ⑤ 品牌头像按文档规定降采样（全尺寸图入包只占主包额度），原图留在不打包的 assets-src/
ok(fs.statSync('assets/brand-logo.jpg').size < 20 * 1024, '首页头像 ≤20KB（实际 ' + (fs.statSync('assets/brand-logo.jpg').size / 1024).toFixed(1) + 'KB）');
ok(fs.existsSync('assets-src/brand-logo-1150.jpg') && ignFolder.indexOf('assets-src') >= 0, '原图归档在不打包的 assets-src/');

// ---------- 19. 本批：pkg-img 分包两新工具（图片处理 / 扫码采集） ----------
// 两个新工具都是重交互（选图/授权/画布/扫码），进分包不占主包额度；注册必须三件套齐（app.json + tools.js + icon-config）
const imgSub = (app.subPackages || []).filter((s) => s.root === 'pkg-img')[0];
ok(!!imgSub, 'app.json 已声明分包 pkg-img');
ok(!app.pages.some((p) => /photo-tool|scan-collect/.test(p)), '两个新工具不在主包页面列表');
['photo-tool/photo-tool', 'scan-collect/scan-collect'].forEach((p) => {
  const id = p.split('/')[0];
  ok(!!imgSub && imgSub.pages.indexOf('pages/' + p) >= 0, '分包注册 pkg-img/' + p);
  ['js', 'wxml', 'wxss', 'json'].forEach((ext) => {
    ok(fs.existsSync('pkg-img/pages/' + p + '.' + ext), '文件存在 pkg-img/pages/' + p + '.' + ext);
  });
  const t = tools.filter((x) => x.id === id)[0];
  ok(!!t && t.enabled && t.path === 'pkg-img/pages/' + p, 'tools.js 条目存在且路径指向分包页 ' + id);
  ok(!!icons[id], 'icon-config 图标 ' + id);
  ok(!fs.existsSync('pages/tools/' + id), id + ' 未在主包留残留目录');
  ok(has('pkg-img/pages/' + p + '.js', 'onUnload') && has('pkg-img/pages/' + p + '.js', 'privacy'), id + '：页面有退出清理与隐私失败分类');
});
// 同分类内 sort 不得碰撞（碰撞会导致首页顺序随机飘）
const byCat = {};
tools.forEach((t) => { (byCat[t.categoryId] = byCat[t.categoryId] || []).push(t.sort); });
Object.keys(byCat).forEach((c) => {
  ok(new Set(byCat[c]).size === byCat[c].length, '分类 ' + c + ' 内 sort 无重复（' + byCat[c].length + ' 项）');
});
ok(tools.every((t) => t.name && t.description && t.categoryId && t.iconKey && t.path && t.tags && t.tags.length >= 3), '每个工具条目字段齐备（名称/描述/分类/图标/路径/≥3 个搜索词）');

// 新工具必须先进判据：五问与 A/B/C 档已写进开发指南第 0 步，且本批两个新工具都作为 A 档范例进了指南
ok(/第 0 步/.test(guideDoc) && /photo-tool|图片处理/.test(guideDoc) && /scan-collect|扫码采集/.test(guideDoc), '开发指南：新增工具先过五问，且已举本批 A 档例子');

// ---------- 20. 本批：目录顺序单一来源（DISPLAY_ORDER）+ 核验页退出清值 ----------
// 首页吃的是数组物理顺序，所以下面三个口径必须同一份来源：清单 = 数组序 = sort 序号
const toolsSrc = fs.readFileSync('data/tools.js', 'utf8');
const listSrc = (toolsSrc.match(/const DISPLAY_ORDER = \[([\s\S]*?)\n\];/) || ['', ''])[1];
const listed = (listSrc.match(/'[^']+'/g) || []).map((s) => s.slice(1, -1));
ok(listed.length > 0 && listed.length === tools.length, 'DISPLAY_ORDER 条数 = 目录条数（' + listed.length + '/' + tools.length + '）');
ok(new Set(listed).size === listed.length, 'DISPLAY_ORDER 内 id 无重复');
ok(tools.every((t) => listed.indexOf(t.id) >= 0), 'DISPLAY_ORDER 覆盖每个工具（漏一个就会被悄悄排到最后）');
ok(tools.map((t) => t.id).join(',') === listed.join(','), '目录数组物理顺序 = DISPLAY_ORDER（首页展示序）');
ok(tools.every((t, i) => t.sort === i + 1), 'sort 字段与展示序同口径（第 1 位 sort=1 …）');
const head2 = tools.slice(0, 2).map((t) => t.id);
ok(head2[0] === 'dev-hub' && head2[1] === 'sql', '开发速查、SQL 语法大全仍占前两位（实际 ' + head2.join(' → ') + '）');
// 第一档口径（本批前置重排）：dev-hub/sql 恒前二 → 本次要求前置的 8 个 → 原第一档其余 6 个，共 16 位
const FIRST_TIER = ['dev-hub', 'sql', 'pwd-vault', 'bookmark-manager', 'todo', 'reminder', 'markdown', 'epub-reader', 'zip-viewer', 'gift-ledger', 'excel', 'check-hub', 'photo-tool', 'scan-collect', 'qrcode', 'website'];
const top16 = tools.slice(0, 16).map((t) => t.id);
ok(top16.join(',') === FIRST_TIER.join(','), '第一档 16 位顺序与新前置口径一致（实际 ' + top16.join(' ') + '）');
const catIds = tools.categories.map((c) => c.id);
ok(catIds.indexOf('file') < catIds.indexOf('convert') && catIds.indexOf('life') < catIds.indexOf('text'), '分类标签按实用优先：文件图片/生活办公 排在编码转换/文本工具之前');
// 核验页输入多是身份证/银行卡名单：不得落本机，退出页面即清值
ok(!/setToolCache\(TOOL_ID, this\.cache\)/.test(bvJs), '核验页：不再把草稿整体写进本机缓存');
ok(/byKind: \{\}/.test(bvJs) && !/byKind: cache\.byKind/.test(bvJs), '核验页：载入时不读回旧草稿（只认拆分方式偏好）');
const unloadBody = (bvJs.match(/onUnload\(\) \{[\s\S]*?\n  \}/) || [''])[0];
ok(/this\.cache = null/.test(unloadBody) && /this\.rows = \[\]/.test(unloadBody) && /setToolCache\(TOOL_ID, \{ mode:/.test(unloadBody), '核验页：退出即清值（草稿与判定行释放，只落拆分方式）');
ok(/storage\.setToolCache\(TOOL_ID, \{ mode: this\.cache\.mode \}\)/.test(bvJs), '核验页：会话内保存也只写偏好，并顺带盖掉旧版残留名单');
ok(/tip-line[^<]*退出即清空/.test(bvW), '核验页：页尾提示如实说明「退出即清空」');
ok(/DISPLAY_ORDER/.test(guideDoc) && /实用优先/.test(guideDoc), '开发指南：已写明展示顺序由 DISPLAY_ORDER 单一来源驱动且按实用优先排');

// ---------- 21. 本批：17 页拆进分包（瘦主包，不增首页条目） ----------
// 拆包判据三条同时成立才动：体积大 × 低频 × 无主包反向依赖。高频小页（json/base64/timestamp/regex 等）留在主包，
// 因为它们拆出去省不了多少，反而每次首开都要等一整包下载。
const MIG = {
  'pkg-verify': ['check-hub', 'batch-verify'],
  'pkg-ref-dev': ['sql', 'linux', 'git', 'docker', 'redis', 'http-code', 'mime', 'port-ref'],
  'pkg-ref-life': ['spec-ref', 'geo-ref', 'body-ref', 'periodic', 'phone', 'website', 'jokes']
};
Object.keys(MIG).forEach((root) => {
  const sub = SUBS.filter((s) => s.root === root)[0];
  ok(!!sub, 'app.json 已声明分包 ' + root);
  ok(!!sub && sub.pages.length === MIG[root].length, root + ' 注册 ' + MIG[root].length + ' 页（实际 ' + (sub ? sub.pages.length : 0) + '）');
  MIG[root].forEach((id) => {
    ok(!!sub && sub.pages.indexOf('pages/' + id + '/' + id) >= 0, root + ' 已注册页面 ' + id);
    ok(!app.pages.some((p) => p.indexOf('/' + id + '/' + id) >= 0), '主包页面列表已移出 ' + id);
    ok(!fs.existsSync('pages/tools/' + id), '主包目录已无 ' + id + '（不留半截目录）');
    ['js', 'wxml', 'wxss', 'json'].forEach((ext) => {
      ok(fs.existsSync(root + '/pages/' + id + '/' + id + '.' + ext), root + '/' + id + '.' + ext + ' 四件套齐');
    });
    const t = tools.filter((x) => x.id === id)[0];
    ok(!t || t.path === root + '/pages/' + id + '/' + id, id + '：目录 path 与分包位置一致');
  });
});
ok(!fs.existsSync('utils/verify-rules.js') && fs.existsSync('pkg-verify/utils/verify-rules.js'), '核验引擎随包同放（主包 utils 不再背 37KB 规则表）');
['pkg-verify/pages/check-hub/check-hub.js', 'pkg-verify/pages/batch-verify/batch-verify.js'].forEach((f) => {
  ok(has(f, "require('../../utils/verify-rules')"), f.split('/')[2] + '：引本包引擎而非主包路径');
});
// 拆包后跳转不能变死链：hub 入口与页内分享/跳转都要指向分包
[['pages/tools/dev-hub/dev-hub.js', 7], ['pages/tools/study-hub/study-hub.js', 3], ['pages/tools/web-browser/web-browser.js', 1], ['pkg-ref-life/pages/jokes/jokes.js', 2]].forEach(([f, n]) => {
  const src = fs.readFileSync(f, 'utf8');
  const paths = src.match(/\/(?:pages\/tools|pkg-[a-z0-9-]+\/pages)\/[a-z0-9-]+\/[a-z0-9-]+/g) || [];
  ok(paths.filter((p) => /pkg-/.test(p)).length >= n, f.split('/').pop() + '：跳分包入口 ' + paths.filter((p) => /pkg-/.test(p)).length + ' 个（≥' + n + '）');
  paths.forEach((tp) => ok(jumpRegistered(tp) && fs.existsSync(tp.slice(1).replace(/\//g, path.sep) + '.js'), f.split('/').pop() + ' 跳转可达 ' + tp));
});
// 分包之间不得互相引用（微信硬规则）：只能引主包 utils 或本包内文件
Object.keys(MIG).forEach((root) => {
  const bad = [];
  (function walk(dir) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach((e) => {
      const p = dir + '/' + e.name;
      if (e.isDirectory()) { if (e.name !== 'utils') walk(p); return; }
      if (!/\.js$/.test(e.name) || fs.statSync(p).size > 200000) return;
      const src = fs.readFileSync(p, 'utf8');
      (src.match(/require\('[^']*pkg-[a-z0-9-]+\//g) || []).forEach(() => bad.push(p));
    });
  })(root + '/pages');
  ok(bad.length === 0, root + '：无跨分包引用（' + (bad[0] || '干净') + '）');
});
ok(app.lazyCodeLoading === 'requiredComponents', 'app.json：已开按需注入 lazyCodeLoading');
// 只给「首页第一分类里最容易被点走」的那一个包抢预下载，其余按页现取，不白烧用户流量
const pre = (app.preloadRule || {})['pages/index/index'];
ok(!!pre && pre.packages.indexOf('pkg-ref-dev') >= 0 && pre.packages.length === 1, 'app.json：仅预下载 pkg-ref-dev（实际 ' + (pre ? pre.packages.join(',') : '无') + '）');
Object.keys(pre ? pre.packages.reduce((a, p) => (a[p] = 1, a), {}) : {}).forEach((p) => {
  ok(SUBS.some((s) => s.root === p), '预下载包 ' + p + ' 已在 subPackages 声明');
});
ok(fs.statSync('assets/qr-reward.jpg').size < 46 * 1024 && fs.existsSync('assets-src/qr-reward-828.jpg'), '收款码按弹窗显示尺寸降采样（实际 ' + (fs.statSync('assets/qr-reward.jpg').size / 1024).toFixed(1) + 'KB，原图归档 assets-src）');
ok(mainKB < MAIN_LIMIT * 0.75, '主包瘦身后余量充足：' + (mainKB / 1024).toFixed(0) + 'KB（软红线 ' + (MAIN_LIMIT * 0.9 / 1024).toFixed(0) + 'KB）');

// ---------- 22. 迁页不留死引用：全量页面的四件套与页内相对引用均可解析 ----------
// 拆包或改目录后最容易漏的是“指向旧路径的相对 require”——编译期表现为 IDE 报
// ENOENT: no such file or directory。这里以 app.json 登记为准逐页解析（主包与分包同口径），
// 把这类问题在提交前拖回红线，而不是等开发者工具抛错。基准用 __dirname 拼，避免 cwd 差异。
const ROOTP = path.join(__dirname, '..');
const deadRef = [];
const deadComp = [];
function resolveRel(fromFile, rel) {
  const abs = path.resolve(path.dirname(fromFile), rel);
  return fs.existsSync(abs) || fs.existsSync(abs + '.js');
}
ALL_PAGES.forEach((base) => {
  const js = path.join(ROOTP, base + '.js');
  if (!fs.existsSync(js) || !fs.existsSync(path.join(ROOTP, base + '.wxml'))) { deadRef.push(base + '（缺 js/wxml）'); return; }
  const src = fs.readFileSync(js, 'utf8');
  const re = /require\((['"])(\.[^'"]+)\1\)/g;
  let m;
  while ((m = re.exec(src))) {
    if (!resolveRel(js, m[2])) deadRef.push(base + '.js → ' + m[2]);
  }
  const json = path.join(ROOTP, base + '.json');
  if (fs.existsSync(json)) {
    const uc = JSON.parse(fs.readFileSync(json, 'utf8')).usingComponents || {};
    Object.keys(uc).forEach((k) => {
      const v = uc[k];
      if (typeof v === 'string' && v.charAt(0) === '.' && !fs.existsSync(path.resolve(path.dirname(json), v) + '.js')) {
        deadComp.push(base + ' 组件 ' + k + ' → ' + v);
      }
    });
  }
});
ok(deadRef.length === 0, '全部 ' + ALL_PAGES.length + ' 个页面的四件套与页内 require 均可解析（' + (deadRef[0] || '干净') + '）');
ok(deadComp.length === 0, '页内 usingComponents 相对路径均可解析（' + (deadComp[0] || '干净') + '）');

console.log(errs ? 'ERRORS: ' + errs : 'ALL CHECKS PASSED');
process.exit(errs ? 1 : 0);
