// 简繁互转：输入文本，一键在简体↔繁体之间转换，实时出结果，可复制。
// 采用同目录 s2t-data.js 的单字对照表（分包内静态引用），只转「一对一无歧义」常用字，
// 多形字（如 干/后/发）保持原样避免错字；全程本机处理，不联网。
const storage = require('../../../utils/storage');
const map = require('./s2t-data');

const TOOL_ID = 's2t';
const EXAMPLE = '汉字简化与繁体转换，计算机科学与技术。';

Page({
  data: {
    isFavorite: false,
    dir: 's2t',          // s2t 简→繁 / t2s 繁→简
    input: EXAMPLE,
    output: '',
    changed: 0,          // 实际发生转换的字数
    copied: false
  },

  onLoad() { this.refreshFavorite(); this.run(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this.data.input = ''; this.data.output = ''; },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  setDir(e) { this.setData({ dir: e.currentTarget.dataset.dir }); this.run(); },
  onInput(e) { this.setData({ input: e.detail.value }); this.run(); },

  run() {
    const tbl = this.data.dir === 's2t' ? map.S2T : map.T2S;
    const src = this.data.input || '';
    let changed = 0;
    let out = '';
    for (let i = 0; i < src.length; i++) {
      const c = src[i];
      const t = tbl[c];
      if (t) { out += t; changed++; } else { out += c; }
    }
    this.setData({ output: out, changed: changed });
  },

  swap() { this.setData({ dir: this.data.dir === 's2t' ? 't2s' : 's2t', input: this.data.output }); this.run(); },
  copyOutput() {
    if (!this.data.output) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(this.data.output, this, 'copied');
  },
  clearAll() { this.setData({ input: '', output: '', changed: 0 }); },
  loadExample() { this.setData({ input: EXAMPLE }); this.run(); }
});
