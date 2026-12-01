// 学习速查聚合入口：学科类速查/练习工具收敛为一页选择，点条目跳转原工具页。
// 仅做入口列表，不含业务逻辑；被聚合的页面文件与 app.json 注册保持不变。
// 旅行对话手册、家庭常备药使用频繁，已拆为首页独立入口，此处不重复列。
// 分组口径照 开发设计规范.md 1.3：上半是「离线小抄」（不网、不打字、三秒可见），下半是「有交互的自测」。
const storage = require('../../../utils/storage');

const TOOL_ID = 'study-hub';

const GROUPS = [
  {
    title: '速查小抄',
    items: [
      { name: '元素周期表', desc: '整套背诵口诀（逐周期 1-118）+ 元素符号/序号/原子质量', iconKey: 'periodic', path: '/pkg-ref-life/pages/periodic/periodic' },
      { name: '学科常识速查', desc: '数学物理化学生物语文英语六科，分二级查看', iconKey: 'knowledge', path: '/pkg-edu/pages/knowledge/knowledge' },
      { name: '地理速查', desc: '34 省区按六大区分组 + 地形河流气候世界地理', iconKey: 'geo-ref', path: '/pkg-ref-life/pages/geo-ref/geo-ref' },
      { name: '人体科普速查', desc: '器官系统/化验单指标/急救处置与常用药', iconKey: 'body-ref', path: '/pkg-ref-life/pages/body-ref/body-ref' }
    ]
  },
  {
    title: '自测练习',
    items: [
      { name: '语言练习', desc: '五十音限时四选一、错题回炉，兼韩语数字与英语变形', iconKey: 'lang-tool', path: '/pages/tools/lang-tool/lang-tool' }
    ]
  }
];

Page({
  data: {
    isFavorite: false,
    groups: GROUPS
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
