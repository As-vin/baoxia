// 书签层级树校验：用真实解析器输出驱动 utils/bookmark-tree.js，验证汇总计数、
// 前缀筛选的边界（同前缀但不同层级不得误命中）、摊平与面包屑行为。
const { parseBookmarksHtml } = require('../utils/bookmark-parser');
const bt = require('../utils/bookmark-tree');

let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) pass++; else { fail++; console.log('FAIL: ' + msg); } }

const html =
  '<!DOCTYPE NETSCAPE-Bookmark-file-1>\r\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\r\n' +
  '<TITLE>Bookmarks</TITLE><H1>Bookmarks</H1><DL><p>\r\n' +
  '  <DT><H3>书签栏</H3><DL><p>\r\n' +
  '    <DT><A HREF="https://a.com">根层A</A>\r\n' +
  '    <DT><H3>工作</H3><DL><p>\r\n' +
  '      <DT><A HREF="https://b.com">工作B</A>\r\n' +
  '      <DT><H3>前端</H3><DL><p>\r\n' +
  '        <DT><A HREF="https://c.com">前端C</A>\r\n' +
  '        <DT><A HREF="https://d.com">前端D</A>\r\n' +
  '      </DL><p>\r\n' +
  '      <DT><H3>前端工程</H3><DL><p>\r\n' +
  '        <DT><A HREF="https://e.com">工程E</A>\r\n' +
  '      </DL><p>\r\n' +
  '    </DL><p>\r\n' +
  '  </DL><p>\r\n' +
  '</DL><p>\r\n';

const items = parseBookmarksHtml(html).items;
ok(items.length === 5, '解析条数 5，实际 ' + items.length);

const tree = bt.buildTree(items);
const top = tree.children[0];
ok(top.name === '书签栏' && top.depth === 0, '首层节点名与深度');
ok(top.count === 5, '首层汇总含全部子层，实际 ' + top.count);

const work = bt.findNode(tree, '书签栏 / 工作');
ok(!!work && work.count === 4, '「工作」汇总 4 条（含两个子文件夹），实际 ' + (work && work.count));
ok(work.children.length === 2, '「工作」下 2 个子文件夹（直接归属的书签不建节点），实际 ' + work.children.length);
const fe = bt.findNode(tree, '书签栏 / 工作 / 前端');
ok(!!fe && fe.count === 2 && fe.depth === 2, '「前端」2 条且深度 2');

// 前缀筛选边界：「前端」不能把「前端工程」的条目一起带进来
const onlyFe = items.filter(x => bt.inPath(x, '书签栏 / 工作 / 前端'));
ok(onlyFe.length === 2 && onlyFe.every(x => x.title.indexOf('前端') === 0), '筛选「前端」得 2 条，实际 ' + onlyFe.length);
const engFe = items.filter(x => bt.inPath(x, '书签栏 / 工作 / 前端工程'));
ok(engFe.length === 1 && engFe[0].title === '工程E', '筛选「前端工程」得 1 条');
const allFe = items.filter(x => bt.inPath(x, '书签栏 / 工作'));
ok(allFe.length === 4, '筛选「工作」含全部子层 4 条，实际 ' + allFe.length);
ok(items.filter(x => bt.inPath(x, '')).length === 5, '空前缀 = 不过滤');

// 摊平：默认全折叠只剩顶层；逐层打开后才出现子层
const collapsed = bt.flattenTree(tree);
ok(collapsed.length === 1 && collapsed[0].path === '书签栏', '全折叠时可见 1 行，实际 ' + collapsed.length);
const bar = bt.findNode(tree, '书签栏');
bar.open = true;
ok(bt.flattenTree(tree).length === 2, '打开首层后可见 2 行（书签栏 + 工作）');
work.open = true;
const expanded = bt.flattenTree(tree);
ok(expanded.length === 4, '再打开「工作」后可见 4 行，实际 ' + expanded.length);
ok(expanded.filter(r => r.depth === 2).every(r => r.open === false), '孙层默认折叠');

// expandAncestors：定位到最深一层时，其所有父层应被展开
const tree2 = bt.buildTree(items);
bt.expandAncestors(tree2, '书签栏 / 工作 / 前端');
const rows2 = bt.flattenTree(tree2);
ok(rows2.some(r => r.path === '书签栏 / 工作 / 前端'), '展开父层级后目标层级可见');
ok(!bt.findNode(tree2, '书签栏 / 工作 / 前端').open, '目标层级自身不被强制展开');

// 面包屑
const crumb = bt.breadcrumb('书签栏 / 工作 / 前端');
ok(crumb.length === 3 && crumb[2].path === '书签栏 / 工作 / 前端' && crumb[1].path === '书签栏 / 工作', '面包屑逐级路径');
ok(bt.breadcrumb('').length === 0, '空路径无面包屑');

// 根层书签（folder 为空）归入「未分类」
const tree3 = bt.buildTree([{ url: 'https://x.com', title: 'X', folder: '' }]);
ok(tree3.children.length === 1 && tree3.children[0].name === bt.UNGROUPED && tree3.children[0].count === 1, '空 folder 归入未分类');

console.log((fail ? 'FAILURES: ' + fail : 'ALL BOOKMARK-TREE CHECKS PASSED') + ' (pass ' + pass + ')');
process.exit(fail ? 1 : 0);
