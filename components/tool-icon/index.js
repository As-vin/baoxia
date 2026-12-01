// 通用工具图标组件：只负责展示，不负责点击跳转或业务处理。
// 默认渲染文字/符号图标；配置里带 svg 的强品牌工具（Docker / Git / Redis / Markdown）渲染官方真图标。
// SVG 走 data URI + CSS background-image：不占图片资源位、不经网络，小程序 WebView 对 SVG 支持稳定。
const icons = require('../../config/icon-config');

// 把 SVG 源码编译成可直接填进 background-image 的 url()；encodeURIComponent 会顺手处理 # 与引号。
function toBrandUrl(svg) {
  if (!svg) return '';
  return 'url("data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) + '")';
}

Component({
  properties: {
    iconKey: { type: String, value: 'default' },
    size: { type: Number, value: 92 }
  },
  data: { iconStyle: {}, brand: '' },
  observers: {
    'iconKey, size': function(iconKey, size) {
      const item = icons[iconKey] || icons.default;
      this.setData({
        iconStyle: {
          text: item.text,
          background: item.background,
          color: item.color,
          size: size + 'rpx'
        },
        brand: toBrandUrl(item.svg)
      });
    }
  }
});
