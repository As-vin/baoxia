// 在线网页访问：输入网址 → 跳转全屏 web-view 页面加载。
// 硬约束（微信官方规则，页面必须向用户说明）：web-view 只能打开「小程序管理后台配置的业务域名」
// （要求 HTTPS + ICP 备案 + 校验文件），任意网站无法直接打开；个人主体无 web-view 权限。
// 因此本工具定位：浏览自己/团队已备案配置的站点（活动页、文档站、内部系统）。
const storage = require('../../../utils/storage');
const availability = require('./availability');

const TOOL_ID = 'web-browser';
const HISTORY_KEY = TOOL_ID; // 走通用工具缓存命名空间
const MAX_HISTORY = 12;
const AVAILABLE = availability.AVAILABLE;   // 页内标记暂不可用（原因见 availability.js）

// 列表展示用主域名：https://www.a.com/x/y → a.com（历史条目第一行只显示它，完整网址另起一行）
function hostOf(url) {
  const m = /^https?:\/\/([^/?#]+)/i.exec(url || '');
  if (!m) return url || '';
  return m[1].replace(/^www\./i, '');
}

// 归一化输入：补协议、剔空白、粗验域名
function normalizeUrl(raw) {
  let s = String(raw || '').trim().replace(/\s+/g, '');
  if (!s) return '';
  if (/^[\w-]+(\.[\w-]+)+.*$/.test(s) && !/^https?:\/\//i.test(s)) s = 'https://' + s;
  if (!/^https:\/\/[^\s]+\.[^\s]+/i.test(s)) return '';
  return s;
}

Page({
  data: {
    isFavorite: false,
    available: AVAILABLE,
    reason: availability.REASON,
    url: '',
    canGo: false,
    history: [],
    maxHistory: MAX_HISTORY,
    errorMsg: '',
    copied: false
  },

  onLoad() {
    this.refreshFavorite();
    const cache = storage.getToolCache(HISTORY_KEY) || {};
    this.setData({ history: this.buildHistory(Array.isArray(cache.history) ? cache.history : []) });
  },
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

  // 缓存里存的是网址字符串，展示时补一份主域名
  buildHistory(list) {
    return list.map(function (u) { return { url: u, host: hostOf(u) }; });
  },

  onUrlInput(e) {
    this.setData({ url: e.detail.value, canGo: !!normalizeUrl(e.detail.value), errorMsg: '' });
  },
  onConfirm(e) { this.go(e.detail.value); },

  // 粘贴：网址多来自聊天/浏览器，给一步到位的入口，省得手打
  pasteUrl() {
    const that = this;
    wx.getClipboardData({
      success(res) {
        const target = normalizeUrl(res.data);
        if (!target) { wx.showToast({ title: '剪贴板里没有网址', icon: 'none' }); return; }
        that.setData({ url: target, canGo: true, errorMsg: '' });
      },
      fail() { wx.showToast({ title: '读取剪贴板失败', icon: 'none' }); }
    });
  },

  clearUrl() { this.setData({ url: '', canGo: false, errorMsg: '' }); },

  go(v) {
    // bindtap 传入事件对象→用输入框值；传字符串（历史/确认）→直接用
    const raw = typeof v === 'string' ? v : this.data.url;
    const target = normalizeUrl(raw);
    if (!target) { this.setData({ errorMsg: '请输入完整网址，如 https://example.com 或 example.com', canGo: false }); return; }
    // 未拿到 web-view 权限/未配业务域名时不跳转，直接复制，省一次点击
    if (!AVAILABLE) {
      this.saveHistory(target);
      this.copyToClipboard(target, '该功能暂不可用，已复制网址');
      return;
    }
    this.saveHistory(target);
    this.setData({ errorMsg: '' });
    wx.navigateTo({ url: '/pages/tools/web-browser/viewer?url=' + encodeURIComponent(target) });
  },

  // 记录历史（去重置顶）
  saveHistory(target) {
    const olds = this.data.history.map(function (h) { return h.url; });
    const list = [target].concat(olds.filter(function (h) { return h !== target; })).slice(0, MAX_HISTORY);
    storage.setToolCache(HISTORY_KEY, { history: list });
    this.setData({ history: this.buildHistory(list) });
  },

  // 复制网址：功能暂不可用时引导用户到浏览器打开（入口按钮与历史条目共用）
  copyUrl(e) {
    const url = e.currentTarget.dataset.url || this.data.url;
    if (!url) { wx.showToast({ title: '没有可复制的网址', icon: 'none' }); return; }
    this.copyToClipboard(url, '已复制');
  },

  copyToClipboard(url, tip) {
    storage.copyAndFlash(url, this, 'copied');
  },

  // 点历史条目：能用就打开，不能用就复制（都是把网址送到该去的地方）
  useHistory(e) {
    const url = e.currentTarget.dataset.url || '';
    if (AVAILABLE) { this.go(url); return; }
    this.setData({ url: url, canGo: true, errorMsg: '' });
    this.copyToClipboard(url, '已复制，可在浏览器打开');
  },

  // 打不开网页时的替代去处：站库里有现成链接可复制
  goWebsite() { wx.navigateTo({ url: '/pkg-ref-life/pages/website/website' }); },

  clearHistory() {
    storage.setToolCache(HISTORY_KEY, { history: [] });
    this.setData({ history: [] });
  },

  back() { wx.navigateBack(); }
});
