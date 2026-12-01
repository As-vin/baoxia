// Markdown 预览工具：左侧输入、右侧（移动端上下排列）实时渲染预览。
// 解析走 utils/markdown-parser.js → rich-text nodes；输入内容做草稿缓存，重进自动恢复。
const storage = require('../../../utils/storage');
const md = require('../../../utils/markdown-parser');

const TOOL_ID = 'markdown';
const EXAMPLE = '# 藏宝侠\n\n这是 **Markdown** 预览示例，支持 `行内代码`、[链接](https://example.com)。\n\n- 列表项一\n- 列表项二\n\n> 引用一句话\n\n```js\nconsole.log("hello");\n```';

// rich-text 的 nodes 不读取页面 wxss，只能靠内联 style；这里把解析出的 class 映射为内联样式。
const NODE_STYLE = {
  'md-h': 'display:block;font-weight:800;margin:18rpx 0 10rpx;color:#172033;',
  'md-h1': 'font-size:40rpx;', 'md-h2': 'font-size:34rpx;', 'md-h3': 'font-size:30rpx;',
  'md-h4': 'font-size:28rpx;', 'md-h5': 'font-size:26rpx;', 'md-h6': 'font-size:24rpx;color:#7B8497;',
  'md-p': 'display:block;font-size:27rpx;line-height:1.7;color:#2A3242;margin:8rpx 0;word-break:break-all;',
  'md-quote': 'display:block;border-left:6rpx solid #4F46E5;background:#F5F7FF;padding:12rpx 18rpx;margin:12rpx 0;color:#555D73;font-size:26rpx;',
  'md-ul': 'display:block;padding-left:36rpx;margin:8rpx 0;',
  'md-ol': 'display:block;padding-left:36rpx;margin:8rpx 0;',
  'md-li': 'display:list-item;font-size:27rpx;line-height:1.7;color:#2A3242;margin:4rpx 0;',
  'md-pre': 'display:block;background:#1E293B;color:#E2E8F0;border-radius:14rpx;padding:20rpx;margin:12rpx 0;font-family:monospace;font-size:24rpx;white-space:pre-wrap;word-break:break-all;',
  'md-hr': 'display:block;height:1rpx;background:#EAEDF4;margin:20rpx 0;',
  'md-strong': 'font-weight:800;color:#172033;',
  'md-em': 'font-style:italic;',
  'md-del': 'text-decoration:line-through;color:#9AA1B1;',
  'md-icode': 'font-family:monospace;background:#EEF0FF;color:#4338CA;border-radius:6rpx;padding:2rpx 8rpx;font-size:24rpx;',
  'md-link': 'color:#4F46E5;text-decoration:underline;',
  'md-img': 'color:#7B8497;font-size:24rpx;'
};

// 递归给节点补充内联 style（按 class 命中的样式合并）
function decorate(node) {
  const cls = (node.class || '').split(/\s+/).filter(Boolean);
  const style = cls.map(c => NODE_STYLE[c]).filter(Boolean).join('');
  if (style) node.attrs = Object.assign({}, node.attrs, { style });
  if (Array.isArray(node.children)) node.children = node.children.map(decorate);
  return node;
}

Page({
  data: {
    isFavorite: false,
    source: EXAMPLE,
    nodes: [],
    saveTip: '',
    copied: false
  },

  onLoad() {
    this.refreshFavorite();
    // 恢复草稿缓存（若有）
    const cache = storage.getToolCache(TOOL_ID) || {};
    if (typeof cache.draft === 'string' && cache.draft) this.setData({ source: cache.draft });
    this.render();
  },
  onShow() { this.refreshFavorite(); },
  onUnload() {
    // 草稿属于缓存配置，保留；仅清内存态
    if (this._timer) { clearTimeout(this._timer); this._timer = null; }
  },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  render() {
    this.setData({ nodes: md.render(this.data.source).map(decorate) });
  },

  onSource(e) {
    this.setData({ source: e.detail.value });
    this.render();
    this.scheduleSave();
  },

  // 输入防抖 600ms 后写草稿，避免每次按键都落存储
  scheduleSave() {
    if (this._timer) clearTimeout(this._timer);
    this._timer = setTimeout(() => {
      storage.setToolCache(TOOL_ID, { draft: this.data.source });
      this.setData({ saveTip: '草稿已保存' });
      setTimeout(() => this.setData({ saveTip: '' }), 1500);
    }, 600);
  },

  copySource() {
    if (!this.data.source) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(this.data.source, this, 'copied');
  },
  clearAll() { this.setData({ source: '' }); this.render(); this.scheduleSave(); },
  loadExample() { this.setData({ source: EXAMPLE }); this.render(); this.scheduleSave(); },

  // 从微信会话选择 .md 文件，读入后渲染预览并写入草稿缓存
  chooseFile() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file', // 与 Excel 一致：文件列表横向单选（默认 all 会进相册九宫格）
      // 不传 extension：部分机型传了反而选不到文件，改为选完后按后缀校验
      success: (res) => {
        const file = res.tempFiles && res.tempFiles[0];
        if (!file) return;
        if (!/\.(md|markdown|txt)$/i.test(file.path)) {
          wx.showToast({ title: '请选择 .md 文件', icon: 'none' });
          return;
        }
        if (file.size > 10 * 1024 * 1024) { wx.showToast({ title: '文件超过 10MB', icon: 'none' }); return; }
        wx.getFileSystemManager().readFile({
          filePath: file.path,
          encoding: 'utf-8',
          success: (r) => {
            this.setData({ source: r.data || '' });
            this.render();
            storage.setToolCache(TOOL_ID, { draft: this.data.source });
            wx.showToast({ title: '已读入 ' + file.name, icon: 'none' });
          },
          fail: () => { wx.showToast({ title: '文件读取失败', icon: 'none' }); }
        });
      }
    });
  }
});
