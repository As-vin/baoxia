// 哈希计算工具：文本与本地文件的 MD5 / SHA-1 / SHA-256 摘要，支持十六进制大小写切换。
// 算法来自 utils/crypto-hash.js（纯 JS，已用 Node crypto 对照验证）；文件读取上限 10MB。
const crypto = require('../../../utils/crypto-hash');
const storage = require('../../../utils/storage');

const TOOL_ID = 'hash';
const ALGOS = [
  { key: 'md5', name: 'MD5', text: (s) => crypto.md5(s), bytes: (b) => crypto.md5Bytes(b) },
  { key: 'sha1', name: 'SHA-1', text: (s) => crypto.sha1(s), bytes: (b) => crypto.sha1Bytes(b) },
  { key: 'sha256', name: 'SHA-256', text: (s) => crypto.sha256(s), bytes: (b) => crypto.sha256Bytes(b) }
];
const FILE_LIMIT = 10 * 1024 * 1024;

// 按开关把十六进制结果转大小写
function applyCase(hex, upper) {
  return upper ? hex.toUpperCase() : hex.toLowerCase();
}

Page({
  data: {
    isFavorite: false,
    source: 'text',   // text / file
    input: '藏宝侠 hash demo',
    upper: false,
    fileName: '',
    fileNote: '',
    results: [],      // [{ name, value }]
    copiedItem: '',
    copiedAll: false
  },

  onLoad() { this.refreshFavorite(); this.calcText(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this.data.input = ''; this.data.results = []; },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  setSource(e) {
    this.setData({ source: e.currentTarget.dataset.source, results: [] });
    if (this.data.source === 'text') this.calcText();
  },
  onInput(e) { this.setData({ input: e.detail.value }); },

  // 大小写切换：只重排已算结果，不必重新计算
  toggleCase() {
    const upper = !this.data.upper;
    const results = this.data.rawHex
      ? this.buildResults(this.data.rawHex, upper)
      : this.data.results;
    this.setData({ upper, results });
  },

  calcText() {
    const raw = this.data.rawHex = ALGOS.map(a => ({ key: a.key, hex: a.text(this.data.input || '') }));
    this.setData({ results: this.buildResults(raw, this.data.upper) });
  },

  // 由原始十六进制表 + 大小写开关生成展示结果
  buildResults(raw, upper) {
    return ALGOS.map((a, i) => ({ name: a.name, value: applyCase(raw[i].hex, upper) }));
  },

  /* ---------- 文件摘要 ---------- */

  chooseFile() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file', // 与 Excel 一致：文件列表横向单选（默认 all 会进相册九宫格）
      // 不传 extension 过滤，避免部分机型选不到文件（已知踩坑）
      success: (res) => {
        const file = res.tempFiles && res.tempFiles[0];
        if (!file) return;
        if (file.size > FILE_LIMIT) { wx.showToast({ title: '文件超过 10MB', icon: 'none' }); return; }
        wx.showLoading({ title: '计算中' });
        wx.getFileSystemManager().readFile({
          filePath: file.path,
          // 不指定 encoding，返回 ArrayBuffer，按原始字节计算摘要
          success: (r) => {
            const bytes = new Uint8Array(r.data);
            const raw = ALGOS.map(a => ({ key: a.key, hex: a.bytes(bytes) }));
            this.setData({
              rawHex: raw,
              source: 'file',
              fileName: file.name,
              fileNote: file.size + ' 字节',
              results: this.buildResults(raw, this.data.upper)
            });
            wx.hideLoading();
          },
          fail: () => { wx.hideLoading(); wx.showToast({ title: '读取文件失败', icon: 'none' }); }
        });
      }
    });
  },

  /* ---------- 复制 ---------- */

  copyOne(e) {
    const value = e.currentTarget.dataset.value;
    if (!value) return;
    storage.copyAndFlash(value, this, 'copiedItem', 1200, value);
  },
  copyAll() {
    if (!this.data.results.length) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    const text = this.data.results.map(r => r.name + ': ' + r.value).join('\n');
    storage.copyAndFlash(text, this, 'copiedAll');
  },
  loadExample() { this.setData({ source: 'text', input: '藏宝侠 hash demo' }); this.calcText(); }
});
