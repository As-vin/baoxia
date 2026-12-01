// 人民币金额大写转换：阿拉伯数字 → 中文大写（元角分厘毫，支持负数、最多 4 位小数、容错非法输入）。
// 转换算法已抽到 utils/rmb.js（借条收据等共用），本页只负责交互与反向核对。纯本机完成。
const storage = require('../../../utils/storage');
const { toUpper, groupSep } = require('../../../utils/rmb');

const TOOL_ID = 'rmb-calc';

Page({
  data: {
    isFavorite: false,
    input: '1234.56',
    upper: '',
    check: '',   // 反向核对串
    error: '',
    copied: false
  },

  onLoad() { this.refreshFavorite(); this.run(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this.data.input = ''; },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  onInput(e) { this.setData({ input: e.detail.value }); this.run(); },

  run() {
    const raw = this.data.input;
    if ((raw || '').trim() === '') { this.setData({ upper: '', check: '', error: '' }); return; }
    const r = toUpper(raw);
    this.setData({
      upper: r.upper,
      error: r.error,
      check: r.error ? '' : this.buildCheck(raw)
    });
  },

  // 反向核对：把规范化后的数字以千分位与角分厘毫拆开显示，便于逐位比对
  buildCheck(input) {
    const norm = String(input).trim().replace(/,/g, '');
    const m = /^(-?)(\d+)(?:\.(\d{1,4}))?$/.exec(norm);
    if (!m) return '';
    const intPart = m[2];
    const dec = (m[3] || '').padEnd(4, '0');
    return (m[1] === '-' ? '-' : '') + groupSep(intPart) + ' 元 ' + dec[0] + ' 角 ' + dec[1] + ' 分 ' + dec[2] + ' 厘 ' + dec[3] + ' 毫';
  },

  copyUpper() {
    if (!this.data.upper) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(this.data.upper, this, 'copied');
  },
  clearAll() { this.setData({ input: '', upper: '', check: '', error: '' }); },
  loadExample() { this.setData({ input: '1234.56' }); this.run(); }
});
