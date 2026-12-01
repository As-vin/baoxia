// Base64 编解码工具：文本 Base64 双向转换、URL Safe 互转、本地图片转 Base64。
// 小程序无 btoa/atob，这里实现 UTF-8 安全的 Base64 编解码；图片读取用 FileSystemManager。
// 踩坑提示：wx.chooseMessageFile 不传 extension 过滤（部分机型过滤会导致选不到文件），改为选完后按类型判断。
const storage = require('../../../utils/storage');

const TOOL_ID = 'base64';
const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=';

// 字符串 → UTF-8 字节数组（处理中文等多字节字符）
function utf8Bytes(str) {
  const bytes = [];
  for (let i = 0; i < str.length; i++) {
    let c = str.charCodeAt(i);
    if (c < 128) bytes.push(c);
    else if (c < 2048) { bytes.push(192 | (c >> 6), 128 | (c & 63)); }
    else if ((c & 0xFC00) === 0xD800 && i + 1 < str.length && (str.charCodeAt(i + 1) & 0xFC00) === 0xDC00) {
      // 代理对：组合成 4 字节
      c = 65536 + ((c & 0x3FF) << 10) + (str.charCodeAt(++i) & 0x3FF);
      bytes.push(240 | (c >> 18), 128 | ((c >> 12) & 63), 128 | ((c >> 6) & 63), 128 | (c & 63));
    } else { bytes.push(224 | (c >> 12), 128 | ((c >> 6) & 63), 128 | (c & 63)); }
  }
  return bytes;
}

// UTF-8 字节数组 → 字符串
function bytesToUtf8(bytes) {
  let str = '';
  for (let i = 0; i < bytes.length;) {
    const c = bytes[i];
    if (c < 128) { str += String.fromCharCode(c); i += 1; }
    else if (c > 191 && c < 224) { str += String.fromCharCode(((c & 31) << 6) | (bytes[i + 1] & 63)); i += 2; }
    else if (c > 239) {
      const cp = (((c & 7) << 18) | ((bytes[i + 1] & 63) << 12) | ((bytes[i + 2] & 63) << 6) | (bytes[i + 3] & 63)) - 65536;
      str += String.fromCharCode(0xD800 + (cp >> 10), 0xDC00 + (cp & 0x3FF)); i += 4;
    } else { str += String.fromCharCode(((c & 15) << 12) | ((bytes[i + 1] & 63) << 6) | (bytes[i + 2] & 63)); i += 3; }
  }
  return str;
}

// 字节数组 → 标准 Base64
function bytesToB64(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i], b1 = bytes[i + 1], b2 = bytes[i + 2];
    out += B64_CHARS[b0 >> 2];
    out += B64_CHARS[((b0 & 3) << 4) | (b1 === undefined ? 0 : (b1 >> 4))];
    out += b1 === undefined ? '=' : B64_CHARS[((b1 & 15) << 2) | (b2 === undefined ? 0 : (b2 >> 6))];
    out += b2 === undefined ? '=' : B64_CHARS[b2 & 63];
  }
  return out;
}

// 标准 Base64 → 字节数组
function b64ToBytes(b64) {
  const clean = b64.replace(/[^A-Za-z0-9+/=]/g, '');
  const bytes = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = B64_CHARS.indexOf(clean[i]), c1 = B64_CHARS.indexOf(clean[i + 1]);
    const c2 = B64_CHARS.indexOf(clean[i + 2]), c3 = B64_CHARS.indexOf(clean[i + 3]);
    bytes.push((c0 << 2) | (c1 >> 4));
    if (c2 !== -1 && clean[i + 2] !== '=') bytes.push(((c1 & 15) << 4) | (c2 >> 2));
    if (c3 !== -1 && clean[i + 3] !== '=') bytes.push(((c2 & 3) << 6) | c3);
  }
  return bytes;
}

// 标准 ↔ URL Safe：+→- /→_ 去填充
function toUrlSafe(s) { return s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function fromUrlSafe(s) { return s.replace(/-/g, '+').replace(/_/g, '/'); }

Page({
  data: {
    isFavorite: false,
    mode: 'encode',   // encode / decode
    urlSafe: false,   // 是否使用 URL Safe 字符集
    input: '藏宝侠 Base64 demo',
    output: '',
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

  setMode(e) { this.setData({ mode: e.currentTarget.dataset.mode }); this.swapRun(); },
  toggleUrlSafe() { this.setData({ urlSafe: !this.data.urlSafe }); this.run(); },
  onInput(e) { this.setData({ input: e.detail.value }); },

  // 模式切换时把上次的输出带入输入框，方便往返验证
  swapRun() {
    if (this.data.output) this.setData({ input: this.data.output, output: '' });
    this.run();
  },

  run() {
    const src = this.data.input || '';
    try {
      if (this.data.mode === 'encode') {
        let b64 = bytesToB64(utf8Bytes(src));
        b64 = this.data.urlSafe ? toUrlSafe(b64) : b64;
        this.setData({ output: b64 });
      } else {
        const b64 = this.data.urlSafe ? fromUrlSafe(src) : src;
        this.setData({ output: bytesToUtf8(b64ToBytes(b64)) });
      }
    } catch (e) {
      this.setData({ output: '' });
      wx.showToast({ title: '解码内容不是合法 Base64', icon: 'none' });
    }
  },

  /* ---------- 图片转 Base64 ---------- */

  chooseImage() {
    wx.chooseMessageFile({
      count: 1,
      // 不传 extension 过滤：部分机型传了反而选不到文件（已知踩坑）
      success: (res) => {
        const file = res.tempFiles && res.tempFiles[0];
        if (!file) return;
        // 10MB 上限，与现有 Excel 类文件输入保持一致
        if (file.size > 10 * 1024 * 1024) { wx.showToast({ title: '文件超过 10MB', icon: 'none' }); return; }
        const manager = wx.getFileSystemManager();
        manager.readFile({
          filePath: file.path,
          encoding: 'base64',
          success: (r) => {
            const dataUrl = 'data:' + (file.type === 'image' ? 'image/*' : 'application/octet-stream') + ';base64,' + r.data;
            this.setData({ mode: 'encode', urlSafe: false, output: dataUrl });
            wx.showToast({ title: '已读取图片', icon: 'success' });
          },
          fail: () => wx.showToast({ title: '读取文件失败', icon: 'none' })
        });
      }
    });
  },

  /* ---------- 复制 / 清空 ---------- */

  copyOutput() {
    if (!this.data.output) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(this.data.output, this, 'copied');
  },
  clearAll() { this.setData({ input: '', output: '' }); },
  loadExample() { this.setData({ mode: 'encode', input: '藏宝侠 Base64 demo' }); this.run(); }
});
