// 中文排版清洗：粘贴一段乱排版的中英文混排文本，勾选规则后实时生成规范结果，纯本机、不上传。
// 规则按固定顺序组成一条流水线：去零宽字符 → 全/半角转换 → 中英文之间加空格 → 合并连续空格 → 去行首尾空格 → 删空行。
// 顺序固定保证同样输入同样勾选必得同样输出（确定性），结果区实时刷新且定高，逐字输入不跳动（规范 5.5）。
const storage = require('../../../utils/storage');

const TOOL_ID = 'text-clean';
const EXAMPLE = '　Ｈｅｌｌｏ，世界\u200B！　这是　一\u200b段测试   文本。\n\n第二行前后有空格   \n\n\n第三段。';

// 逐字符转换，保留换行不动
function convertByChar(text, fn) {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    out += (ch === '\n') ? ch : fn(ch);
  }
  return out;
}
// 全角 → 半角：全角空格转半角空格，FF01~FF5E 段整体减 0xFEE0
function toHalf(ch) {
  const c = ch.charCodeAt(0);
  if (c === 0x3000) return ' ';
  if (c >= 0xFF01 && c <= 0xFF5E) return String.fromCharCode(c - 0xFEE0);
  return ch;
}
// 半角 → 全角：空格转全角空格，21~7E 段整体加 0xFEE0
function toFull(ch) {
  const c = ch.charCodeAt(0);
  if (c === 0x20) return '　';
  if (c >= 0x21 && c <= 0x7E) return String.fromCharCode(c + 0xFEE0);
  return ch;
}
// 盘古之白：中日韩汉字与英文/数字之间补一个空格（已相邻空格由合并空格步骤兜底，这里只补缺）
const CJK = '\\u4e00-\\u9fa5\\u3400-\\u4dbf\\uf900-\\ufaff';
function addSpaceCnEn(text) {
  text = text.replace(new RegExp('([' + CJK + '])([A-Za-z0-9])', 'g'), '$1 $2');
  text = text.replace(new RegExp('([A-Za-z0-9])([' + CJK + '])', 'g'), '$1 $2');
  return text;
}
// 去零宽 / 方向控制 / BOM 等不可见字符
function dropZeroWidth(text) {
  return text.replace(/[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, '');
}

// 纯函数流水线：给定文本与选项，返回 { text, applied[] }
function clean(raw, o) {
  let text = raw || '';
  const applied = [];
  if (o.dropZeroWidth) { const t = dropZeroWidth(text); if (t !== text) { applied.push('去零宽'); text = t; } }
  if (o.width === 'half') { text = convertByChar(text, toHalf); applied.push('转半角'); }
  else if (o.width === 'full') { text = convertByChar(text, toFull); applied.push('转全角'); }
  if (o.spaceCnEn) { const t = addSpaceCnEn(text); if (t !== text) { applied.push('中英加空格'); text = t; } }
  if (o.mergeSpace) { text = text.replace(/[ \t]{2,}/g, ' '); applied.push('合并空格'); }
  let lines = text.split('\n');
  if (o.trimLine) { lines = lines.map(l => l.replace(/^[ \t]+|[ \t]+$/g, '')); applied.push('去首尾空格'); }
  if (o.dropEmpty) { lines = lines.filter(l => l.length > 0); applied.push('删空行'); }
  return { text: lines.join('\n'), applied };
}

Page({
  data: {
    isFavorite: false,
    input: EXAMPLE,
    output: '',
    copied: false,
    inLen: 0,
    outLen: 0,
    changed: false,
    applied: '',
    opts: {
      width: 'none',        // none / half / full
      spaceCnEn: true,
      mergeSpace: true,
      trimLine: true,
      dropEmpty: false,
      dropZeroWidth: true
    }
  },

  onLoad() { this.refreshFavorite(); this.refresh(); },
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

  onInput(e) { this.setData({ input: e.detail.value }, () => this.refresh()); },
  // 布尔规则开关
  toggleOpt(e) {
    const key = e.currentTarget.dataset.key;
    this.setData({ ['opts.' + key]: !this.data.opts[key] }, () => this.refresh());
  },
  // 全/半角三态
  setWidth(e) { this.setData({ 'opts.width': e.currentTarget.dataset.width }, () => this.refresh()); },

  refresh() {
    const res = clean(this.data.input, this.data.opts);
    this.setData({
      output: res.text,
      inLen: (this.data.input || '').length,
      outLen: res.text.length,
      applied: res.applied.join(' → '),
      changed: res.text !== (this.data.input || '')
    });
  },

  copyOutput() {
    if (!this.data.output) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(this.data.output, this, 'copied');
  },
  useAsInput() {
    if (!this.data.output) { wx.showToast({ title: '没有可用结果', icon: 'none' }); return; }
    this.setData({ input: this.data.output }, () => this.refresh());
    wx.showToast({ title: '已转入输入区', icon: 'none' });
  },
  clearAll() { this.setData({ input: '', output: '', inLen: 0, outLen: 0, applied: '', changed: false }); },
  loadExample() { this.setData({ input: EXAMPLE }, () => this.refresh()); }
});
