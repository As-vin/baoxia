// 进制计算器：两个操作数各自选择进制（2/8/10/16），执行 + − × ÷ 四则运算，结果按选定进制输出。
// 用 BigInt 计算，支持超大整数；除法给出商与余数。纯本机完成。
const storage = require('../../../utils/storage');

const TOOL_ID = 'base-calc';
const BASES = [
  { id: '2', name: '二进制' },
  { id: '8', name: '八进制' },
  { id: '10', name: '十进制' },
  { id: '16', name: '十六进制' }
];
const OPS = [
  { id: '+', name: '+' },
  { id: '-', name: '−' },
  { id: '*', name: '×' },
  { id: '/', name: '÷' }
];

// 校验字符串是否为指定进制的合法非负整数（允许前导 +/- 号）
function valid(str, base) {
  const b = Number(base);
  const core = str[0] === '+' || str[0] === '-' ? str.slice(1) : str;
  if (!core) return false;
  const re = b === 2 ? /^[01]+$/ : b === 8 ? /^[0-7]+$/ : b === 10 ? /^\d+$/ : /^[0-9a-fA-F]+$/;
  return re.test(core);
}

// 按进制把字符串解析为 BigInt（带符号）
function toBigInt(str, base) {
  const b = Number(base);
  const neg = str[0] === '-';
  const core = (str[0] === '+' || str[0] === '-') ? str.slice(1) : str;
  const prefix = b === 16 ? '0x' : b === 8 ? '0o' : b === 2 ? '0b' : '';
  const v = BigInt(prefix + core);
  return neg ? -v : v;
}

Page({
  data: {
    isFavorite: false,
    bases: BASES,
    ops: OPS,
    a: '12', aBase: '10',
    b: '10', bBase: '10',
    op: '+', outBase: '10',
    result: null,   // { dec, out, remainder? }
    error: '',
    copiedField: ''
  },

  onLoad() { this.refreshFavorite(); this.run(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this.data.a = ''; this.data.b = ''; },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  setField(e) {
    const key = e.currentTarget.dataset.key;
    this.setData({ [key]: e.currentTarget.dataset.value });
    this.run();
  },
  onA(e) { this.setData({ a: e.detail.value }); this.run(); },
  onB(e) { this.setData({ b: e.detail.value }); this.run(); },

  run() {
    const a = (this.data.a || '').trim();
    const b = (this.data.b || '').trim();
    if (!a || !b) { this.setData({ result: null, error: '' }); return; }
    if (!valid(a, this.data.aBase)) { this.setData({ result: null, error: '操作数 A 与所选进制不匹配' }); return; }
    if (!valid(b, this.data.bBase)) { this.setData({ result: null, error: '操作数 B 与所选进制不匹配' }); return; }
    try {
      const x = toBigInt(a, this.data.aBase);
      const y = toBigInt(b, this.data.bBase);
      let res, remainder = null;
      switch (this.data.op) {
        case '+': res = x + y; break;
        case '-': res = x - y; break;
        case '*': res = x * y; break;
        case '/':
          if (y === BigInt(0)) { this.setData({ result: null, error: '除数不能为 0' }); return; }
          res = x / y;                       // BigInt 向零截断
          remainder = x % y;
          break;
        default: res = BigInt(0);
      }
      this.setData({
        error: '',
        result: {
          dec: res.toString(10),
          out: res.toString(Number(this.data.outBase)).toUpperCase(),
          remainder: remainder === null ? '' : remainder.toString(10)
        }
      });
    } catch (e) {
      this.setData({ result: null, error: '数值过大或格式非法' });
    }
  },

  copyField(e) {
    const text = e.currentTarget.dataset.text || '';
    if (!text) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copiedField', 1200, text);
  },
  clearAll() { this.setData({ a: '', b: '', result: null, error: '' }); },
  loadExample() { this.setData({ a: '12', aBase: '10', b: '10', bBase: '2', op: '+', outBase: '16' }); this.run(); }
});
