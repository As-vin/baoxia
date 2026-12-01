// web-view 承载页：微信规定 web-view 会铺满整页，页面自身只负责取参渲染。
// src 非法或未配置业务域名时展示文字提示（此时不渲染 web-view，避免空白页）。
const availability = require('./availability');

const storage = require('../../../utils/storage');

Page({
  data: { src: '', url: '', errorMsg: '', notice: '', copied: false },

  onLoad(query) {
    const url = decodeURIComponent(query.url || '');
    // 暂不可用（无 web-view 权限/未配业务域名）：不渲染 web-view，给出说明与复制链接
    if (!availability.AVAILABLE) {
      this.setData({ url: url, errorMsg: '暂不可用，未能打开网页', notice: availability.REASON });
      return;
    }
    if (!/^https:\/\/[^\s]+\.[^\s]+/i.test(url)) {
      this.setData({ errorMsg: '网址无效，请返回重新输入' });
      return;
    }
    this.setData({ src: url, url: url });
    wx.setNavigationBarTitle({ title: url.replace(/^https:\/\//, '').split('/')[0] });
  },

  // 网页内 wx.miniProgram 消息回传（页面卸载/分享时可取）
  onWebMessage(e) { this._messages = e.detail.data; },

  copyUrl() {
    if (!this.data.url) { wx.showToast({ title: '没有可复制的网址', icon: 'none' }); return; }
    storage.copyAndFlash(this.data.url, this, 'copied');
  },

  back() { wx.navigateBack(); }
});
