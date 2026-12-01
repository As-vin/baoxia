// 开发速查聚合入口：命令/协议类纯速查工具收敛为一页选择，点条目跳转原工具页。
// 仅做入口列表，不含业务逻辑；被聚合的页面文件与 app.json 注册保持不变。
const storage = require('../../../utils/storage');

const TOOL_ID = 'dev-hub';

// count 为手写常量，需与各页 <id>-data.js 的条目数保持一致；
// 不在入口页 require 全部数据文件，避免为了取条数把七份数据全部拉进首屏。
const ITEMS = [
  { group: '命令速查', name: 'Linux 语法速查', desc: '服务器登录步骤与常用命令', iconKey: 'linux', count: 263, path: '/pkg-ref-dev/pages/linux/linux' },
  { group: '命令速查', name: 'Git 命令速查', desc: '分支/合并/rebase/回滚卡片', iconKey: 'git', count: 58, path: '/pkg-ref-dev/pages/git/git' },
  { group: '命令速查', name: 'Docker 命令速查', desc: '容器/镜像/日志/挂载', iconKey: 'docker', count: 47, path: '/pkg-ref-dev/pages/docker/docker' },
  { group: '命令速查', name: 'Redis 命令速查', desc: '五大数据类型与场景', iconKey: 'redis', count: 58, path: '/pkg-ref-dev/pages/redis/redis' },
  { group: '对照速查', name: 'HTTP 状态码', desc: '1xx-5xx 含义与排查线索', iconKey: 'http-code', count: 34, path: '/pkg-ref-dev/pages/http-code/http-code' },
  { group: '对照速查', name: 'MIME 类型对照', desc: '后缀与 Content-Type 双向查', iconKey: 'mime', count: 46, path: '/pkg-ref-dev/pages/mime/mime' },
  { group: '对照速查', name: '端口对照表', desc: '常用端口与 TCP/UDP 协议', iconKey: 'port-ref', count: 60, path: '/pkg-ref-dev/pages/port-ref/port-ref' }
];

// 按 group 字段分段落渲染（保持定义顺序 = 展示顺序）
const GROUPS = ITEMS.reduce(function (acc, item) {
  const hit = acc.filter(function (g) { return g.name === item.group; })[0];
  if (hit) { hit.items.push(item); } else { acc.push({ name: item.group, items: [item] }); }
  return acc;
}, []);

Page({
  data: {
    isFavorite: false,
    groups: GROUPS,
    total: ITEMS.length
  },

  onLoad() { this.refreshFavorite(); },
  onShow() { this.refreshFavorite(); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  openItem(e) {
    const path = e.currentTarget.dataset.path;
    if (path) wx.navigateTo({ url: path });
  }
});
