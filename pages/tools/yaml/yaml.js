// YAML ↔ JSON 双向转换工具：基于 utils/yaml-lite.js 的子集解析与生成，带错误行号提示。
// 方向可切换；结果支持复制；YAML 解析异常透出「第 N 行」定位。纯本机完成。
const storage = require('../../../utils/storage');
const yaml = require('../../../utils/yaml-lite');

const TOOL_ID = 'yaml';
const EX_YAML = 'name: 藏宝侠\nversion: 1\ntags:\n  - tools\n  - offline\nauthor:\n  nick: Shen\n  active: true';
const EX_JSON = '{\n  "name": "藏宝侠",\n  "version": 1,\n  "enabled": true\n}';

Page({
  data: {
    isFavorite: false,
    dir: 'yaml2json',   // yaml2json / json2yaml
    input: EX_YAML,
    output: '',
    error: '',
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

  setDir(e) {
    const dir = e.currentTarget.dataset.dir;
    if (dir === this.data.dir) return;
    // 切换方向时，若上一结果合法则作为新方向输入，便于往返核对；否则保留原输入
    const nextInput = (this.data.output && !this.data.error) ? this.data.output : this.data.input;
    this.setData({ dir, input: nextInput });
    this.run();
  },
  onInput(e) { this.setData({ input: e.detail.value }); },

  run() {
    const src = this.data.input || '';
    if (!src.trim()) { this.setData({ output: '', error: '' }); return; }
    try {
      if (this.data.dir === 'yaml2json') {
        const obj = yaml.parse(src);
        this.setData({ output: JSON.stringify(obj, null, 2), error: '' });
      } else {
        const obj = JSON.parse(src);
        this.setData({ output: yaml.stringify(obj), error: '' });
      }
    } catch (err) {
      this.setData({ output: '', error: (err && err.message) ? err.message : '解析失败' });
    }
  },

  copyOutput() {
    if (!this.data.output) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(this.data.output, this, 'copied');
  },
  clearAll() { this.setData({ input: '', output: '', error: '' }); },
  loadExample() {
    this.setData({ input: this.data.dir === 'yaml2json' ? EX_YAML : EX_JSON });
    this.run();
  }
});
