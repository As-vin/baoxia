// JWT 解析工具：拆分 Header / Payload / Signature，base64url 解码并格式化 JSON，
// 对 exp/iat/nbf 做人性化时间展示。注意：本工具只解码不验签，无法证明 Token 合法。
const storage = require('../../../utils/storage');

const TOOL_ID = 'jwt';
const EXAMPLE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.'
  + 'eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IuiWg-WuneadgSIsImlhdCI6MTUxNjIzOTAyMiwiZXhwIjoxOTM3MTYwNjIyfQ.'
  + 'flKfR3xT8w0Z2y0Z8oJ0m8b5c2Q2m6T2yQ2m6T2yQ2m6';

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

// base64url 解码为 UTF-8 字符串（先还原标准 base64，再逐 4 字符解 3 字节）
function b64urlDecode(input) {
  const b64 = input.replace(/-/g, '+').replace(/_/g, '/');
  const padding = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const s = b64 + padding;
  const bytes = [];
  for (let i = 0; i < s.length; i += 4) {
    const c0 = B64.indexOf(s[i]), c1 = B64.indexOf(s[i + 1]);
    const c2 = B64.indexOf(s[i + 2]), c3 = B64.indexOf(s[i + 3]);
    bytes.push((c0 << 2) | (c1 >> 4));
    if (c2 !== -1 && s[i + 2] !== '=') bytes.push(((c1 & 15) << 4) | (c2 >> 2));
    if (c3 !== -1 && s[i + 3] !== '=') bytes.push(((c2 & 3) << 6) | c3);
  }
  return bytesToUtf8(bytes);
}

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

function pad(n) { return (n < 10 ? '0' : '') + n; }
function fmtDate(sec) {
  const d = new Date(sec * 1000);
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
    + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
}
// 相对当前时间的人性化描述
function humanize(sec) {
  const diff = sec * 1000 - Date.now();
  const abs = Math.abs(diff);
  const min = Math.round(abs / 60000);
  let span;
  if (min < 60) span = min + ' 分钟';
  else if (min < 1440) span = Math.round(min / 60) + ' 小时';
  else span = Math.round(min / 1440) + ' 天';
  return (diff >= 0 ? '还有 ' + span + ' 到期' : '已过期 ' + span);
}

Page({
  data: {
    isFavorite: false,
    token: EXAMPLE,
    error: '',
    header: '',
    payload: '',
    signature: '',
    timeFields: [],  // [{ key, date, note }]
    copiedField: ''
  },

  onLoad() { this.refreshFavorite(); this.decode(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this.data.token = ''; },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  onInput(e) { this.setData({ token: e.detail.value }); },

  decode() {
    const token = (this.data.token || '').trim();
    const parts = token.split('.');
    if (parts.length < 2) {
      this.setData({ error: 'JWT 应由三段以 . 分隔（Header.Payload.Signature）', header: '', payload: '', signature: '', timeFields: [] });
      return;
    }
    try {
      const header = JSON.parse(b64urlDecode(parts[0]));
      const payload = JSON.parse(b64urlDecode(parts[1]));
      const timeFields = [];
      ['iat', 'exp', 'nbf'].forEach(key => {
        if (typeof payload[key] === 'number') timeFields.push({ key, date: fmtDate(payload[key]), note: humanize(payload[key]) });
      });
      this.setData({
        error: '',
        header: JSON.stringify(header, null, 2),
        payload: JSON.stringify(payload, null, 2),
        signature: parts[2] || '（无签名段）',
        timeFields
      });
    } catch (e) {
      this.setData({ error: '解码失败：内容不是合法的 JWT 分段', header: '', payload: '', signature: '', timeFields: [] });
    }
  },

  /* ---------- 复制 ---------- */

  copy(e) {
    const value = e.currentTarget.dataset.value;
    if (!value) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(value, this, 'copiedField', 1200, value);
  },
  loadExample() { this.setData({ token: EXAMPLE }); this.decode(); },
  clearAll() { this.setData({ token: '', header: '', payload: '', signature: '', timeFields: [], error: '' }); }
});
