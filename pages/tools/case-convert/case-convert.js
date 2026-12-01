// 命名转换工具：在大驼峰/小驼峰/蛇形/短横线/全大写/全小写之间互转，支持多行批量。
// 核心是先做「词元切分」：兼容 camelCase、PascalCase、snake_case、kebab-case、空格、数字边界，
// 再按目标风格重新拼接。纯本机处理。
const storage = require('../../../utils/storage');

const TOOL_ID = 'case-convert';
const EXAMPLE = 'user_name\ngetHTTPResponseCode\norder-item-id\nHello World 2';

// 把任意命名风格的字符串切成小写词元数组
function splitWords(raw) {
  const s = (raw || '').trim();
  if (!s) return [];
  // 1) 在大写边界处插入分隔（连续大写后的单大写视为新词，如 HTTPResponse -> HTTP_Response）
  let t = s
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    // 2) 把 _ - 空格等统一成空格
    .replace(/[_\-\s]+/g, ' ');
  return t.split(' ').filter(Boolean).map(w => w.toLowerCase());
}

const CAPS = {
  pascal: ws => ws.map(cap).join(''),
  camel: ws => ws.map(cap).join('').replace(/^./, c => c.toLowerCase()),
  snake: ws => ws.join('_'),
  kebab: ws => ws.join('-'),
  upper: ws => ws.map(cap).join('').toUpperCase(),
  lower: ws => ws.join(' ').toLowerCase()
};

function cap(w) { return w.charAt(0).toUpperCase() + w.slice(1); }

const STYLES = [
  { id: 'pascal', name: '大驼峰' },
  { id: 'camel', name: '小驼峰' },
  { id: 'snake', name: '蛇形' },
  { id: 'kebab', name: '短横线' },
  { id: 'upper', name: '全大写' },
  { id: 'lower', name: '全小写' }
];

Page({
  data: {
    isFavorite: false,
    styles: STYLES,
    style: 'pascal',
    input: EXAMPLE,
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

  setStyle(e) { this.setData({ style: e.currentTarget.dataset.style }); this.run(); },
  // 边输入边出结果，不需要多点一次「转换」
  onInput(e) { this.setData({ input: e.detail.value }); this.run(); },

  // 逐行转换：空行保留为空行，非空行按当前风格处理
  run() {
    const fn = CAPS[this.data.style];
    const lines = (this.data.input || '').split('\n');
    this.setData({ output: lines.map(l => (l.trim() ? fn(splitWords(l)) : '')).join('\n') });
  },

  copyOutput() {
    if (!this.data.output) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(this.data.output, this, 'copied');
  },
  clearAll() { this.setData({ input: '', output: '' }); },
  loadExample() { this.setData({ input: EXAMPLE }); this.run(); }
});
