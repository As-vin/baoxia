// 计算器聚合入口：把分散的计算/换算/财务工具收敛为一页选择，点条目跳转原工具页。
// 仅做入口列表，不含计算逻辑；被聚合的页面文件与 app.json 注册保持不变。
const storage = require('../../../utils/storage');

const TOOL_ID = 'calc-hub';

const GROUPS = [
  {
    title: '换算与日程',
    items: [
      { name: '单位换算', desc: '存储/带宽/时间单位换算', iconKey: 'unit-calc', path: '/pages/tools/unit-calc/unit-calc' },
      { name: '日期计算器', desc: '日期间隔与工作日统计', iconKey: 'date-calc', path: '/pages/tools/date-calc/date-calc' },
      { name: '换算计算器', desc: '分数/度分秒/时间码/BPM/罗马/摩尔质量', iconKey: 'convert-pack', path: '/pages/tools/convert-pack/convert-pack' }
    ]
  },
  {
    title: '专用计算器',
    items: [
      { name: '进制计算器', desc: '2/8/10/16 进制跨进制四则运算', iconKey: 'base-calc', path: '/pages/tools/base-calc/base-calc' },
      { name: 'IP 子网计算器', desc: 'IP+掩码算网络/广播/主机数', iconKey: 'ip-calc', path: '/pages/tools/ip-calc/ip-calc' },
      { name: '房产·装修计算器', desc: '得房率/二手房税费/装修用量估算', iconKey: 'house-calc', path: '/pages/tools/house-calc/house-calc' },
      { name: '用车计算器', desc: '百公里油耗与行程油费过路费', iconKey: 'car-calc', path: '/pages/tools/car-calc/car-calc' }
    ]
  },
  {
    title: '财务计算器',
    items: [
      { name: '房贷计算器', desc: '商贷/公积金/组合贷月供与利息', iconKey: 'mortgage', path: '/pages/tools/mortgage/mortgage' },
      { name: '个税计算器', desc: '工资薪金到手与税负测算', iconKey: 'income-tax', path: '/pages/tools/income-tax/income-tax' },
      { name: '金额大写', desc: '数字转人民币大写', iconKey: 'rmb-calc', path: '/pages/tools/rmb-calc/rmb-calc' },
      { name: '生意计算器', desc: '毛利率/反推售价/折扣/良率不良率', iconKey: 'biz-calc', path: '/pages/tools/biz-calc/biz-calc' }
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
