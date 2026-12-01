// 进制转换工具：2/8/10/16 进制任意互转，用 BigInt 支持超大整数；附带按字节分组展示。
// 输入一个数字串 + 选择其来源进制，实时给出其余进制结果与字节（每 2 位十六进制）视图。纯本机完成。
const storage = require('../../../utils/storage');

const TOOL_ID = 'hex-convert';
const EXAMPLE = '255';
const BASES = [
  { id: '2', name: '二进制' },
  { id: '8', name: '八进制' },
  { id: '10', name: '十进制' },
  { id: '16', name: '十六进制' }
];

// 校验字符串是否为指定进制的合法非负整数
function valid(str, base) {
  const b = Number(base);
  const re = b === 2 ? /^[01]+$/ : b === 8 ? /^[0-7]+$/ : b === 10 ? /^\d+$/ : /^[0-9a-fA-F]+$/;
  return re.test(str);
}

// 按字节展示：十六进制串补齐偶数位后每 2 字符一组
function toBytes(hexStr) {
  const h = hexStr.length % 2 ? '0' + hexStr : hexStr;
  const parts = [];
  for (let i = 0; i < h.length; i += 2) parts.push(h.substr(i, 2).toUpperCase());
  return parts.join(' ');
}

Page({
  data: {
    isFavorite: false,
    bases: BASES,
    base: '10',
    input: EXAMPLE,
    result: null,   // { bin, oct, dec, hex, bytes }
    powers: [],     // 双向图幂展开：[{ b, p }]
    srcName: '十进制',
    error: '',
    copiedField: ''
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

  setBase(e) { this.setData({ base: e.currentTarget.dataset.base }); this.run(); },
  onInput(e) { this.setData({ input: e.detail.value }); this.run(); },

  run() {
    const raw = (this.data.input || '').trim();
    if (!raw) { this.setData({ result: null, error: '' }); return; }
    if (!valid(raw, this.data.base)) { this.setData({ result: null, error: '输入与所选进制不匹配' }); return; }
    try {
      const prefix = this.data.base === '16' ? '0x' : this.data.base === '8' ? '0o' : this.data.base === '2' ? '0b' : '';
      const value = BigInt(prefix + raw);
      const hex = value.toString(16);
      const nameByBase = { '2': '二进制', '8': '八进制', '10': '十进制', '16': '十六进制' };
      this.setData({
        error: '',
        srcName: nameByBase[this.data.base],
        // 幂展开供双向图展示：源数 → 各进制按位权求和
        powers: [
          { b: '2', p: this.data.base === '2' ? raw + '₂' : value + ' = Σ dᵢ×2ⁱ → ' + value.toString(2) },
          { b: '8', p: this.data.base === '8' ? raw + '₈' : value + ' = Σ dᵢ×8ⁱ → ' + value.toString(8) },
          { b: '10', p: this.data.base === '10' ? raw + '₁₀' : value + ' = Σ dᵢ×10ⁱ → ' + value.toString(10) },
          { b: '16', p: this.data.base === '16' ? raw + '₁₆' : value + ' = Σ dᵢ×16ⁱ → ' + hex.toUpperCase() }
        ],
        result: {
          bin: value.toString(2),
          oct: value.toString(8),
          dec: value.toString(10),
          hex: hex.toUpperCase(),
          bytes: toBytes(hex)
        }
      });
    } catch (e) {
      this.setData({ result: null, error: '数值过大或格式非法' });
    }
  },

  copyField(e) {
    const text = e.currentTarget.dataset.text || '';
    if (!text) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copiedField', 1200, text);
  },
  clearAll() { this.setData({ input: '', result: null, powers: [], error: '' }); },
  loadExample() { this.setData({ input: EXAMPLE, base: '10' }); this.run(); }
});
