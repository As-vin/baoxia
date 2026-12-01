// URL 参数解析工具：拆解 query 可视化编辑（增删改）、按键排序、重组 URL、一键复制。
// 无后端，纯本机字符串处理；容错解析「完整 URL」或「仅 query 串」两种输入。
const storage = require('../../../utils/storage');

const TOOL_ID = 'url-param';
const EXAMPLE = 'https://example.com/search?q=藏宝侠&page=2&sort=asc#top';

// 拆解 URL 为 base（协议+主机+路径）、query、hash 三段
function splitUrl(url) {
  let rest = url;
  let hash = '';
  const h = rest.indexOf('#');
  if (h >= 0) { hash = rest.slice(h); rest = rest.slice(0, h); }
  let query = '';
  const q = rest.indexOf('?');
  if (q >= 0) { query = rest.slice(q + 1); rest = rest.slice(0, q); }
  return { base: rest, query, hash };
}

// query 串 → [{key,value}]，值做 decode
function parseQuery(query) {
  if (!query) return [];
  return query.split('&').filter(Boolean).map(pair => {
    const eq = pair.indexOf('=');
    const k = eq < 0 ? pair : pair.slice(0, eq);
    const v = eq < 0 ? '' : pair.slice(eq + 1);
    return { key: safeDecode(k), value: safeDecode(v) };
  });
}

function safeDecode(s) {
  try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch (e) { return s; }
}
function safeEncode(s) {
  return encodeURIComponent(s);
}

Page({
  data: {
    isFavorite: false,
    url: EXAMPLE,
    base: '',
    hash: '',
    params: [],
    result: '',
    copiedResult: false,
    copiedQuery: false
  },

  onLoad() { this.refreshFavorite(); this.parse(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this.data.url = ''; this.data.result = ''; },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  onUrlInput(e) { this.setData({ url: e.detail.value }); },

  parse() {
    const { base, query, hash } = splitUrl((this.data.url || '').trim());
    this.setData({ base, hash, params: parseQuery(query) });
    this.rebuild();
  },

  // 依据当前 base/hash/params 重组完整 URL 预览
  rebuild() {
    const qs = this.data.params
      .filter(p => p.key !== '')
      .map(p => safeEncode(p.key) + '=' + safeEncode(p.value))
      .join('&');
    const result = this.data.base + (qs ? '?' + qs : '') + this.data.hash;
    this.setData({ result });
  },

  /* ---------- 参数编辑 ---------- */

  onKeyInput(e) {
    const i = e.currentTarget.dataset.index;
    this.setData({ ['params[' + i + '].key']: e.detail.value });
    this.rebuild();
  },
  onValueInput(e) {
    const i = e.currentTarget.dataset.index;
    this.setData({ ['params[' + i + '].value']: e.detail.value });
    this.rebuild();
  },
  addParam() {
    const params = this.data.params.concat([{ key: '', value: '' }]);
    this.setData({ params });
  },
  delParam(e) {
    const params = this.data.params.slice();
    params.splice(e.currentTarget.dataset.index, 1);
    this.setData({ params });
    this.rebuild();
  },

  // 按键名升序排序（稳定、区分大小写用 locale）
  sortAsc() {
    const params = this.data.params.slice().sort((a, b) => a.key.localeCompare(b.key));
    this.setData({ params });
    this.rebuild();
  },

  /* ---------- 复制 / 清空 ---------- */

  copyResult() {
    if (!this.data.result) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(this.data.result, this, 'copiedResult');
  },
  copyQuery() {
    const qs = (this.data.result.split('?')[1] || '').split('#')[0];
    if (!qs) { wx.showToast({ title: '没有参数', icon: 'none' }); return; }
    storage.copyAndFlash(qs, this, 'copiedQuery');
  },
  clearAll() { this.setData({ url: '', base: '', hash: '', params: [], result: '' }); },
  loadExample() { this.setData({ url: EXAMPLE }); this.parse(); }
});
