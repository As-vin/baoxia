// 通用导航封装：页面跳转集中在这里，方便以后统一处理埋点或错误提示。
// 工具页面仍需在 app.json 中声明，微信原生小程序不支持自动动态注册页面。
// query 为可选参数对象（如 { c: '#242A3C' }），用于带参跳到目标工具页。
function openTool(tool, query) {
  if (!tool || !tool.path) {
    wx.showToast({ title: '工具页面配置缺失', icon: 'none' });
    return;
  }
  let qs = '';
  if (query) {
    qs = Object.keys(query).filter(function (k) { return query[k] !== undefined && query[k] !== ''; })
      .map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(query[k]); }).join('&');
  }
  wx.navigateTo({
    url: '/' + tool.path + (qs ? '?' + qs : ''),
    fail() {
      wx.showToast({ title: '打开失败，请检查 app.json 页面配置', icon: 'none' });
    }
  });
}
function backToPrevious() {
  const pages = getCurrentPages();
  if (pages.length > 1) wx.navigateBack({ delta: 1 });
  else wx.reLaunch({ url: '/pages/index/index' });
}
module.exports = { openTool, backToPrevious };
