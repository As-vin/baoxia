// Unicode 转义工具：\uXXXX 与中文（及任意字符）双向转换，支持批量与一键复制。
// 编码：非 ASCII 字符转 \uXXXX；解码：把 \uXXXX / \u{...} 还原为字符。纯本机处理。
const storage = require('../../../utils/storage');

const TOOL_ID = 'unicode';
const EXAMPLE = '藏宝侠 cangbaoxia';

function toHex4(code) {
  return '\\u' + code.toString(16).padStart(4, '0');
}

// 文本 → 转义串：ASCII 保留，其余转 \uXXXX（含代理对逐码元转换，还原时天然拼回）
function escapeUnicode(text) {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    out += c < 128 ? text[i] : toHex4(c);
  }
  return out;
}

// 转义串 → 文本：支持 \uXXXX；全量 ASCII 也保留
function unescapeUnicode(text) {
  return text.replace(/\\u([0-9a-fA-F]{4})/g, (m, hex) => String.fromCharCode(parseInt(hex, 16)));
}

Page({
  data: {
    isFavorite: false,
    mode: 'escape',   // escape / unescape
    input: EXAMPLE,
    output: '',
    batchInput: '',
    batchOut: '',
    copied: false,
    copiedBatch: false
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

  setMode(e) { this.setData({ mode: e.currentTarget.dataset.mode }); this.run(); },
  onInput(e) { this.setData({ input: e.detail.value }); },
  onBatchInput(e) { this.setData({ batchInput: e.detail.value }); },

  run() {
    const src = this.data.input || '';
    this.setData({ output: this.data.mode === 'escape' ? escapeUnicode(src) : unescapeUnicode(src) });
  },

  // 批量：对每一行按当前模式转换
  runBatch() {
    const lines = (this.data.batchInput || '').split('\n');
    const fn = this.data.mode === 'escape' ? escapeUnicode : unescapeUnicode;
    this.setData({ batchOut: lines.map(fn).join('\n') });
  },

  /* ---------- 复制 / 清空 ---------- */

  copyOutput() {
    if (!this.data.output) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(this.data.output, this, 'copied');
  },
  copyBatch() {
    if (!this.data.batchOut) { wx.showToast({ title: '请先批量转换', icon: 'none' }); return; }
    storage.copyAndFlash(this.data.batchOut, this, 'copiedBatch');
  },
  clearAll() { this.setData({ input: '', output: '' }); },
  loadExample() { this.setData({ input: EXAMPLE }); this.run(); }
});
