// 单位换算工具：存储容量（B–TB）、带宽速率（bps/Byte·s）、时间单位三类互转。
// 选定源单位输入数值，实时换算为该组全部单位，逐条可复制。纯本机计算。
const storage = require('../../../utils/storage');

const TOOL_ID = 'unit-calc';

// 每组单位统一折算到一个基准量（factor 为「1 该单位 = 多少基准量」）。
const GROUPS = [
  {
    id: 'storage', name: '存储容量', base: '字节 Byte',
    units: [
      { id: 'B', name: '字节 B', factor: 1 },
      { id: 'KB', name: '千字节 KB', factor: 1024 },
      { id: 'MB', name: '兆字节 MB', factor: 1024 * 1024 },
      { id: 'GB', name: '吉字节 GB', factor: 1024 * 1024 * 1024 },
      { id: 'TB', name: '太字节 TB', factor: 1024 * 1024 * 1024 * 1024 }
    ]
  },
  {
    // 带宽以「比特/秒 bps」为基准；Byte/s 系列按 1 字节 = 8 比特、1K=1000 换算
    id: 'bandwidth', name: '带宽速率', base: '比特/秒 bps',
    units: [
      { id: 'bps', name: '比特/秒 bps', factor: 1 },
      { id: 'Kbps', name: '千比特/秒 Kbps', factor: 1e3 },
      { id: 'Mbps', name: '兆比特/秒 Mbps', factor: 1e6 },
      { id: 'Gbps', name: '吉比特/秒 Gbps', factor: 1e9 },
      { id: 'Bps', name: '字节/秒 B/s', factor: 8 },
      { id: 'KBps', name: '千字节/秒 KB/s', factor: 8000 },
      { id: 'MBps', name: '兆字节/秒 MB/s', factor: 8e6 }
    ]
  },
  {
    id: 'time', name: '时间', base: '毫秒 ms',
    units: [
      { id: 'ms', name: '毫秒 ms', factor: 1 },
      { id: 's', name: '秒 s', factor: 1000 },
      { id: 'min', name: '分钟 min', factor: 60000 },
      { id: 'h', name: '小时 h', factor: 3600000 },
      { id: 'd', name: '天 d', factor: 86400000 },
      { id: 'wk', name: '周 wk', factor: 604800000 }
    ]
  }
];

// 数字格式化：整数直接显示，小数最多 6 位并去尾零；超大/超小用科学计数
function fmt(n) {
  if (!isFinite(n)) return '—';
  if (n === 0) return '0';
  const abs = Math.abs(n);
  if (abs >= 1e15 || abs < 1e-6) return n.toExponential(4);
  if (Number.isInteger(n)) return String(n);
  return String(parseFloat(n.toFixed(6)));
}

Page({
  data: {
    isFavorite: false,
    groups: GROUPS,
    groupId: 'storage',
    curUnits: GROUPS[0].units,
    unitId: 'MB',
    input: '1',
    rows: [],   // [{name, value, copy}]
    copiedField: ''
  },

  onLoad() { this.refreshFavorite(); this.compute(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this.data.input = ''; },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  // 切换换算组：默认选中该组第一个单位并重算
  selectGroup(e) {
    const groupId = e.currentTarget.dataset.id;
    const group = GROUPS.find(g => g.id === groupId);
    this.setData({ groupId, curUnits: group.units, unitId: group.units[0].id });
    this.compute();
  },
  selectUnit(e) { this.setData({ unitId: e.currentTarget.dataset.id }); this.compute(); },
  onInput(e) { this.setData({ input: e.detail.value }); this.compute(); },

  compute() {
    const group = GROUPS.find(g => g.id === this.data.groupId);
    const src = group.units.find(u => u.id === this.data.unitId);
    const val = parseFloat(this.data.input);
    if (!src || isNaN(val)) { this.setData({ rows: [] }); return; }
    const baseVal = val * src.factor;   // 先折算到基准量
    const rows = group.units.map(u => ({
      name: u.name,
      value: fmt(baseVal / u.factor),
      copy: fmt(baseVal / u.factor)
    }));
    this.setData({ rows });
  },

  copyField(e) {
    const text = e.currentTarget.dataset.text || '';
    if (!text || text === '—') { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copiedField', 1200, text);
  },
  clearAll() { this.setData({ input: '', rows: [] }); }
});
