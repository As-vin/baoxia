// 书签目录层级树：把解析出的多级文件夹路径（解析器以 " / " 连接，见 utils/bookmark-parser.js）
// 构建为多叉树，并支持「按层级前缀筛选（含子层级）」与「按展开状态摊平成一行列表」两种视图输出。
// 独立成模块是为了能被 tools-test 直接 require 校验计数与边界，页面与测试共用同一份实现。
const UNGROUPED = '未分类'; // 解析器对根层书签给出空 folder，统一归入此层
const SEP = ' / ';

// 书签归属路径（空 folder → 未分类）
function folderOf(item) { return (item && item.folder) || UNGROUPED; }

// 构建多叉树；节点 { name, path, depth, count, hasKids, open, children, map }
// count 为「含子层级」的汇总条数：条目每经过一层就累加一次，天然得到父层级总数
function buildTree(items) {
  const root = { name: '全部', path: '', depth: -1, count: 0, hasKids: false, open: true, children: [], map: {} };
  (items || []).forEach(function (x) {
    const parts = folderOf(x).split(SEP);
    let node = root;
    let acc = '';
    parts.forEach(function (p) {
      acc = acc ? acc + SEP + p : p;
      if (!node.map[acc]) {
        const n = { name: p, path: acc, depth: node.depth + 1, count: 0, hasKids: false, open: false, children: [], map: {} };
        node.children.push(n);
        node.map[acc] = n;
        node.hasKids = true;
      }
      node = node.map[acc];
      node.count++;
    });
  });
  return root;
}

// 按当前展开状态把树摊平成一维行（WXML 不便递归渲染，摊平后直接 wx:for + 按 depth 缩进）
function flattenTree(root) {
  const rows = [];
  (function walk(list) {
    list.forEach(function (n) {
      rows.push({ name: n.name, path: n.path, depth: n.depth, count: n.count, hasKids: n.hasKids, open: n.open });
      if (n.open && n.children.length) walk(n.children);
    });
  })(root.children);
  return rows;
}

// 按路径定位节点（path 全局唯一）；找不到返回 null
function findNode(root, path) {
  if (!root || !path) return null;
  let nodes = root.children;
  let found = null;
  const parts = path.split(SEP);
  for (let i = 0; i < parts.length; i++) {
    found = null;
    for (let j = 0; j < nodes.length; j++) { if (nodes[j].name === parts[i]) { found = nodes[j]; break; } }
    if (!found) return null;
    nodes = found.children;
  }
  return found;
}

// 展开某条路径的所有父层级（抽屉打开时定位当前层级用）；本身不强制展开
function expandAncestors(root, path) {
  if (!root || !path) return;
  const parts = path.split(SEP);
  let acc = '';
  parts.forEach(function (p, i) {
    acc = acc ? acc + SEP + p : p;
    const n = findNode(root, acc);
    if (n && i < parts.length - 1) n.open = true;
  });
}

// 层级筛选：本层级 + 所有子层级。带分隔符边界比较，避免「工作 / 前端」误命中「工作 / 前端工程」
function inPath(item, path) {
  if (!path) return true;
  const fp = folderOf(item);
  return fp === path || fp.indexOf(path + SEP) === 0;
}

// 面包屑：由 activePath 拆出 [{ name, path }]，供页面逐级回退
function breadcrumb(path) {
  if (!path) return [];
  const parts = path.split(SEP);
  return parts.map(function (p, i) { return { name: p, path: parts.slice(0, i + 1).join(SEP) }; });
}

module.exports = {
  UNGROUPED: UNGROUPED,
  SEP: SEP,
  folderOf: folderOf,
  buildTree: buildTree,
  flattenTree: flattenTree,
  findNode: findNode,
  expandAncestors: expandAncestors,
  inPath: inPath,
  breadcrumb: breadcrumb
};
