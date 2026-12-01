// 行处理工具：对多行文本做去重、删空行、去首尾空格、排序、打乱、批量加前后缀。
// 所有操作按「一次输入 → 逐条流水线处理」进行，处理后展示前后行数统计，纯本机完成。
const storage = require('../../../utils/storage');

const TOOL_ID = 'text-line';
const EXAMPLE = 'apple\nbanana\napple\n  cherry  \n\nbanana\ndate';

// 去除重复行（保持首次出现顺序）；keyFn 决定比较键（原样/小写/忽略空白）
function dedupe(lines, keyFn) {
  const seen = {};
  return lines.filter(l => { const k = keyFn(l); return seen[k] ? false : (seen[k] = true); });
}

// Fisher-Yates 随机打乱（不改动原数组）
function shuffle(lines) {
  const arr = lines.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}

Page({
  data: {
    isFavorite: false,
    input: EXAMPLE,
    output: '',
    copied: false,
    inCount: 0,
    outCount: 0,
    // 已生效操作摘要（处理后展示，便于确认流水线内容）
    applied: '',
    // 输入快照栈：每次点「处理」前存档，可逐步撤销恢复原输入
    undoStack: [],
    canUndo: false,
    // 处理选项：各开关独立，按固定顺序应用
    opts: {
      trim: true,
      dropEmpty: true,
      dedupe: false,
      dedupeIg: false,    // 忽略大小写去重
      dedupeBl: false,    // 忽略行内空白去重
      sort: 'none',       // none / asc / desc
      shuffle: false,
      prefix: '',
      suffix: ''
    }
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

  onInput(e) { this.setData({ input: e.detail.value }); },
  // 布尔开关：去空格 / 删空行 / 去重 / 打乱
  toggleOpt(e) {
    const key = e.currentTarget.dataset.key;
    this.setData({ ['opts.' + key]: !this.data.opts[key] });
    this.run();
  },
  // 排序方式三态
  setSort(e) { this.setData({ 'opts.sort': e.currentTarget.dataset.sort }); this.run(); },
  onPrefix(e) { this.setData({ 'opts.prefix': e.detail.value }); },
  onSuffix(e) { this.setData({ 'opts.suffix': e.detail.value }); },

  run() {
    const o = this.data.opts;
    // 每次完整处理前存档当前输入，供「撤销」逐步回退（限 20 层）
    this.undoStack = (this.undoStack || []).concat([this.data.input]);
    if (this.undoStack.length > 20) this.undoStack.shift();
    let lines = (this.data.input || '').split('\n');
    const inCount = lines.length;
    const applied = [];
    if (o.trim) { lines = lines.map(l => l.trim()); applied.push('去空格'); }
    if (o.dropEmpty) { lines = lines.filter(l => l.length > 0); applied.push('删空行'); }
    if (o.dedupe) { lines = dedupe(lines, l => l); applied.push('去重'); }
    if (o.dedupeIg) { lines = dedupe(lines, l => l.toLowerCase()); applied.push('忽略大小写去重'); }
    if (o.dedupeBl) { lines = dedupe(lines, l => l.toLowerCase().replace(/\s+/g, '')); applied.push('忽略空白去重'); }
    if (o.sort === 'asc') { lines = lines.slice().sort((a, b) => a.localeCompare(b, 'zh')); applied.push('升序'); }
    else if (o.sort === 'desc') { lines = lines.slice().sort((a, b) => b.localeCompare(a, 'zh')); applied.push('降序'); }
    if (o.shuffle) { lines = shuffle(lines); applied.push('打乱'); }
    if (o.prefix || o.suffix) { lines = lines.map(l => o.prefix + l + o.suffix); applied.push('前后缀'); }
    this.setData({ output: lines.join('\n'), inCount, outCount: lines.length, applied: applied.join(' → '), canUndo: this.undoStack.length > 1 });
  },

  // 撤销最近一次处理：把上一次存档的输入恢复回输入区
  undo() {
    if (!this.undoStack || this.undoStack.length < 2) { wx.showToast({ title: '没有可撤销的操作', icon: 'none' }); return; }
    this.undoStack.pop();                 // 丢弃当前态
    const prev = this.undoStack[this.undoStack.length - 1];
    this.setData({ input: prev, output: '', inCount: 0, outCount: 0, applied: '', canUndo: this.undoStack.length > 1 });
    wx.showToast({ title: '已撤销，可重新处理', icon: 'none' });
  },

  // 结果转输入：把本次输出作为下一轮流水线的基础，支持连续加工
  useAsInput() {
    if (!this.data.output) { wx.showToast({ title: '没有可用结果', icon: 'none' }); return; }
    this.setData({ input: this.data.output });
    wx.showToast({ title: '已转入输入区', icon: 'none' });
  },

  copyOutput() {
    if (!this.data.output) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(this.data.output, this, 'copied');
  },
  clearAll() { this.setData({ input: '', output: '', inCount: 0, outCount: 0, applied: '', canUndo: false }); this.undoStack = []; },
  loadExample() { this.setData({ input: EXAMPLE }); this.run(); }
});
