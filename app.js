// 藏宝侠全局入口：只放跨页面共享的初始化逻辑，不放具体工具业务。
App({
  onLaunch() {
    // 首次启动时确保收藏数据结构可用；storage.js 负责后续读写。
    const key = 'cangbaoxia_favorites_v1';
    try {
      const value = wx.getStorageSync(key);
      if (!Array.isArray(value)) wx.setStorageSync(key, []);
    } catch (e) {
      console.warn('初始化本地收藏失败', e);
    }
  },
  globalData: {
    appName: '藏宝侠',
    appEnglishName: 'cangbaoxia'
  }
});
