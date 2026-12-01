// 书签管理器「目录层级」交互回归：验证层级与扁平标签互斥、进入层级即清空标签筛选、
// 切标签即清空层级、含子层级计数、同前缀不同层级不误命中、抽屉 z-index 压过吸顶搜索区。
const fs = require('fs');
let errs = 0;
function ok(cond, msg) { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) errs++; }
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), msg + ' 实际 ' + JSON.stringify(a));

/* ---------- wx 桩 ---------- */
const MEM = {};
let modalConfirm = true;
const toasts = [];
let scrolls = 0;
global.wx = {
  showToast(o) { toasts.push(o.title); },
  showLoading() {}, hideLoading() {},
  getStorageSync(k) { return MEM[k] === undefined ? '' : MEM[k]; },
  setStorageSync(k, v) { MEM[k] = v; },
  removeStorageSync(k) { delete MEM[k]; },
  setClipboardData(o) { if (o.success) o.success(); },
  showModal(o) { if (o.success) o.success({ confirm: modalConfirm, cancel: !modalConfirm }); },
  pageScrollTo() { scrolls++; }
};

/* ---------- Page 桩：真实加载页面文件 ---------- */
global.Page = function (cfg) { global.__pageCfg = cfg; };
require('../pages/tools/bookmark-manager/bookmark-manager');
const cfg = global.__pageCfg;

function mkCtx() {
  const ctx = Object.create(null);
  Object.keys(cfg).forEach(function (k) { ctx[k] = cfg[k]; });
  ctx.data = JSON.parse(JSON.stringify(cfg.data || {}));
  ctx.setData = function (patch, cb) {
    if (Object.prototype.hasOwnProperty.call(patch, 'scrollTop')) scrolls++;
    Object.keys(patch).forEach(function (k) {
      const m = /^(\w+)\[(\d+)\]\.(\w+)$/.exec(k);
      if (m) { ctx.data[m[1]][parseInt(m[2], 10)][m[3]] = patch[k]; return; }
      ctx.data[k] = patch[k];
    });
    if (cb) cb();
  };
  return ctx;
}
const ev = (dataset) => ({ currentTarget: { dataset: dataset }, target: { dataset: dataset } });

/* ---------- 真实解析器产出的多级书签 ---------- */
const NL = String.fromCharCode(10);
const html = ['<!DOCTYPE NETSCAPE-Bookmark-file-1>', '<DL><p>',
  '<DT><H3 ADD_DATE="1700000000">书签栏</H3>', '<DL><p>',
  '<DT><A HREF="https://a.com/1">A1</A>',
  '<DT><H3 ADD_DATE="1700000001">工作</H3>', '<DL><p>',
  '<DT><A HREF="https://b.com/2">B2</A>',
  '<DT><H3 ADD_DATE="1700000002">前端</H3>', '<DL><p>',
  '<DT><A HREF="https://c.com/3">C3</A>',
  '<DT><A HREF="https://d.com/4">D4</A>',
  '</DL><p>',
  '</DL><p>',
  '<DT><H3 ADD_DATE="1700000003">工作笔记</H3>', '<DL><p>',
  '<DT><A HREF="https://e.com/5">E5</A>',
  '</DL><p>',
  '</DL><p>',
  '<DT><A HREF="https://f.com/6">F6</A>',
  '</DL><p>'].join(NL);
const parsed = require('../utils/bookmark-parser').parseBookmarksHtml(html);
ok(parsed.items.length === 6, '解析出 6 条书签 实际 ' + parsed.items.length);

const ctx = mkCtx();
ctx._items = parsed.items;
ctx.rebuild();
ok(ctx.data.loaded === true, '有数据后 loaded');
ok(ctx.data.totalCount === 6, '总数 6');
eq(ctx.data.activePath, '', '初始不在任何层级');
eq(ctx.data.crumb, [], '初始无面包屑');
ok(ctx.data.treeRows.length === 2, '树默认只出顶层两行（书签栏 / 未分类）实际 ' + ctx.data.treeRows.length);

/* ---------- 抽屉展开与进入层级 ---------- */
ctx.openTree();
ok(ctx.data.treeOpen === true, '点目录层级后面板打开');
const barRow = ctx.data.treeRows.filter((r) => r.name === '书签栏')[0];
ctx.toggleTreeNode(ev({ path: barRow.path }));
ok(ctx.data.treeRows.length === 4, '展开书签栏后多出 2 个子层 实际 ' + ctx.data.treeRows.length);
ok(ctx.data.treeOpen === true, '只展开不关闭面板');
eq(ctx.data.activePath, '', '展开不改变当前层级');

ctx.pickTreePath(ev({ path: '书签栏 / 工作' }));
ok(ctx.data.treeOpen === false, '进入层级后面板收起');
eq(ctx.data.activePath, '书签栏 / 工作', 'activePath 落在选中层级');
eq(ctx.data.matchedCount, 3, '含子层级共 3 条（B2 + C3 + D4）');
eq(ctx.data.cards.map((c) => c.title), ['B2', 'C3', 'D4'], '列表只剩该层级条目');
eq(ctx.data.crumb.map((c) => c.name), ['书签栏', '工作'], '面包屑两级');
eq([ctx.data.crumb[0].last, ctx.data.crumb[1].last], [false, true], '只高亮最后一级');
ok(scrolls > 0, '选完层级滚回列表头部');

/* ---------- 同前缀不同层级不得误命中 ---------- */
ctx.pickTreePath(ev({ path: '书签栏 / 工作笔记' }));
eq(ctx.data.matchedCount, 1, '工作笔记只 1 条（不误命中 工作 / 前端）');
eq(ctx.data.cards.map((c) => c.title), ['E5'], '命中的确是 E5');

/* ---------- 层级与标签互斥 ---------- */
ctx.selectCategory(ev({ category: '书签栏 / 工作 / 前端' }));
eq(ctx.data.activePath, '', '点分类标签即清空目录层级筛选');
eq(ctx.data.crumb, [], '面包屑同步清空');
eq(ctx.data.matchedCount, 2, '标签视图只剩前端 2 条');

ctx.openTree();
ctx.pickTreePath(ev({ path: '书签栏' }));
eq(ctx.data.activeCategory, '全部', '从标签态进层级时分类复位为全部');
eq(ctx.data.matchedCount, 5, '书签栏整层 5 条');

/* ---------- 面包屑回退与重置 ---------- */
ctx.pickCrumb(ev({ path: '书签栏 / 工作' }));
eq(ctx.data.matchedCount, 3, '面包屑回退到中间层生效');
eq(ctx.data.activePath, '书签栏 / 工作', 'activePath 跟随回退');
ctx.resetPath();
eq(ctx.data.activePath, '', '查看全部后层级清空');
eq(ctx.data.matchedCount, 6, '回到全部 6 条');

/* ---------- 搜索与层级/标签叠加 ---------- */
ctx.onSearchInput({ detail: { value: 'C3' } });
eq(ctx.data.matchedCount, 1, '搜索命中 1 条');
ctx.clearSearch();
eq(ctx.data.matchedCount, 6, '清空搜索恢复全量');

/* ---------- 删除与清空 ---------- */
const before = ctx.data.totalCount;
ctx.removeItem(ev({ url: 'https://c.com/3' }));
eq(ctx.data.totalCount, before - 1, '删除单条后总数 -1');
ctx.clearAll();
eq(ctx.data.loaded, false, '清空后回到未导入态');

/* ---------- 样式与结构接线 ---------- */
const wxml = fs.readFileSync('pages/tools/bookmark-manager/bookmark-manager.wxml', 'utf8');
const wxss = fs.readFileSync('pages/tools/bookmark-manager/bookmark-manager.wxss', 'utf8');
const zIndex = (sel) => { const m = new RegExp(sel.replace(/[.]/g, '\\.') + '[^}]*z-index:\\s*(\\d+)').exec(wxss); return m ? +m[1] : -1; };
ok(zIndex('.tree-mask') > zIndex('.sticky-search-wrap'), '遮罩压在吸顶搜索区之上');
ok(zIndex('.tree-drawer') > zIndex('.sticky-search-wrap'), '层级面板不再被搜索框与标签栏遮挡');
ok(wxml.indexOf('tree-foot') >= 0 && wxss.indexOf('.tree-foot') >= 0, '面板底部有常驻操作条');
ok(/\.tree-item \{[^}]*min-height:\s*96rpx/.test(wxss), '层级行高提到 96rpx 好点');
ok(/\.ti-fold \{[^}]*width:\s*64rpx/.test(wxss) && /\.ti-fold \{[^}]*height:\s*64rpx/.test(wxss), '展开箭头 64rpx 独立热区');
ok(wxml.indexOf('path-exit') >= 0, '面包屑带「退出」入口');
ok(wxml.indexOf('catchtouchmove="noop"') >= 0 && wxss.indexOf('catchtap="noop"') < 0, '遮罩拦截滑动穿透，抽屉本体不再吞点击');
ok(wxss.indexOf('#EFF1F6') < 0 && wxss.indexOf('#23273A') < 0 && wxss.indexOf('#7B8497') < 0, '页面配色统一到设计令牌');
ok(wxss.indexOf('.favorite-btn') < 0, '收藏按钮不再页内重复定义（走全局）');
ok(!/:\s*not\(/.test(wxss), 'WXSS 不使用 :not 选择器');

console.log(errs === 0 ? 'ALL CHECKS PASSED' : 'FAILURES: ' + errs);
process.exit(errs === 0 ? 0 : 1);
