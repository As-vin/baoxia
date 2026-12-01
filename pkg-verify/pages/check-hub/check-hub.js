// 核验工具集聚合入口：一类号码/代码一个入口，点条目进同一个批量核验页（?kind= 区分类别）。
// 类别清单与规则文案一律取自 utils/verify-rules，避免入口列表和引擎各写一份、改一处漏一处。
const storage = require('../../../utils/storage');
const verify = require('../../utils/verify-rules');

const TOOL_ID = 'check-hub';

// 分组只写 id 顺序，名称/规则/示例由引擎补齐
const GROUPS = [
  { title: '证件与联系方式', ids: ['idcard', 'phone', 'email', 'postcode'] },
  { title: '账号与设备', ids: ['qq', 'credit', 'imei'] },
  { title: '企业与资质', ids: ['uscc', 'org'] },
  { title: '网络与链接', ids: ['net', 'url'] },
  { title: '交通与物流', ids: ['plate', 'vin'] },
  { title: '图书与坐标', ids: ['isbn', 'coord'] }
];

const ITEMS = GROUPS.map((g) => ({
  title: g.title,
  items: g.ids.map((id) => {
    const k = verify.findKind(id);
    return { name: k.name, desc: k.rule, iconKey: 'vf-' + id, path: '/pkg-verify/pages/batch-verify/batch-verify?kind=' + id };
  })
}));

Page({
  data: {
    isFavorite: false,
    groups: ITEMS,
    count: verify.KINDS.length
  },

  onLoad() { this.refreshFavorite(); },
  onShow() { this.refreshFavorite(); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find((item) => item.id === TOOL_ID);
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
