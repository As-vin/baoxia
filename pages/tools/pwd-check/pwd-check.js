// 密码强度：长度 + 四类字符（大小写/数字/符号）综合打分，命中常见弱口令直接判为最弱；
// 附连续/重复字符与不足项提示，可选“生成建议密码”（本机随机，独立实现，不依赖其它页面）。
const storage = require('../../../utils/storage');

const TOOL_ID = 'pwd-check';

// 常见弱口令字典（小写比对）
const COMMON = [
  '123456', '123456789', '12345678', 'password', 'passw0rd', 'abc123', '111111',
  '123123', '654321', 'qwerty', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm', 'iloveyou',
  'admin', 'welcome', 'monkey', '000000', '1234567', '1234567890', '1q2w3e4r',
  'a123456', '123abc', 'password1', '123qwe', 'woaini', '123456789', '147258369',
  'qwe123', '123456789a', 'sunshine', 'letmein', 'football', 'baseball', 'batman'
];

// 判断是否连续（升/降）或全重复字符
function isSequential(pwd) {
  const s = pwd.toLowerCase();
  let up = true, down = true, same = true;
  for (let i = 1; i < s.length; i++) {
    const d = s.charCodeAt(i) - s.charCodeAt(i - 1);
    if (d !== 1) up = false;
    if (d !== -1) down = false;
    if (s[i] !== s[0]) same = false;
  }
  return same || (s.length >= 3 && (up || down));
}

// 综合打分：返回 { score, level, checks, warnings }
function analyze(pwd) {
  const len = pwd.length;
  const hasLower = /[a-z]/.test(pwd);
  const hasUpper = /[A-Z]/.test(pwd);
  const hasDigit = /[0-9]/.test(pwd);
  const hasSymbol = /[^a-zA-Z0-9]/.test(pwd);
  const catCount = (hasLower ? 1 : 0) + (hasUpper ? 1 : 0) + (hasDigit ? 1 : 0) + (hasSymbol ? 1 : 0);

  const checks = [
    { label: '长度 ≥ 8 位', ok: len >= 8 },
    { label: '含小写字母', ok: hasLower },
    { label: '含大写字母', ok: hasUpper },
    { label: '含数字', ok: hasDigit },
    { label: '含符号', ok: hasSymbol }
  ];

  // 长度分量
  let score = 0;
  if (len >= 16) score += 40;
  else if (len >= 12) score += 30;
  else if (len >= 8) score += 20;
  else if (len >= 6) score += 10;
  // 字符类别分量
  score += catCount * 10;
  // 长度与多样性加成
  if (len >= 12 && catCount >= 3) score += 10;

  const warnings = [];
  const lower = pwd.toLowerCase();
  const isCommon = len > 0 && COMMON.indexOf(lower) >= 0;
  if (isCommon) warnings.push('命中常见弱口令，极易被破解');
  if (len > 0 && len < 8) warnings.push('长度不足 8 位，建议加长');
  if (len > 0 && catCount <= 1) warnings.push('字符种类过于单一');
  if (len >= 3 && isSequential(pwd)) warnings.push('含连续或重复字符，安全性下降');

  let level;
  if (len === 0) level = -1;                       // 未输入
  else if (isCommon || score <= 20) level = 0;      // 很弱
  else if (score <= 40) level = 1;                  // 弱
  else if (score <= 60) level = 2;                  // 中等
  else if (score <= 80) level = 3;                  // 强
  else level = 4;                                   // 很强

  return { score, level, checks, warnings };
}

// 生成本机随机建议密码：保证四类字符各一，其余从全字符集补足，再洗牌
function generate(len) {
  const SETS = ['abcdefghijkmnopqrstuvwxyz', 'ABCDEFGHJKLMNPQRSTUVWXYZ', '23456789', '!@#$%^&*()-_=+[]{}'];
  const ALL = SETS.join('');
  const n = Math.max(8, Math.min(len || 16, 64));
  const chars = SETS.map(s => s[Math.floor(Math.random() * s.length)]);
  while (chars.length < n) chars.push(ALL[Math.floor(Math.random() * ALL.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = chars[i]; chars[i] = chars[j]; chars[j] = t;
  }
  return chars.join('');
}

const LEVEL_LABELS = ['很弱', '弱', '中等', '强', '很强'];

Page({
  data: {
    isFavorite: false,
    password: '',
    hasPwd: false,
    level: -1,
    levelLabel: '',
    levelClass: '',
    checks: [],
    warnings: [],
    suggestion: '',
    copied: false
  },

  onLoad() { this.refreshFavorite(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { /* 密码属敏感输入，不落缓存；仅保留收藏 */ },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  onInput(e) {
    const password = e.detail.value;
    const a = analyze(password);
    this.setData({
      password,
      hasPwd: password.length > 0,
      level: a.level,
      levelLabel: a.level < 0 ? '' : LEVEL_LABELS[a.level],
      levelClass: a.level < 0 ? '' : 'lv-' + a.level,
      checks: a.checks,
      warnings: a.warnings
    });
  },
  clearAll() {
    this.setData({ password: '', hasPwd: false, level: -1, levelLabel: '', levelClass: '', checks: [], warnings: [], suggestion: '' });
  },
  loadExample() {
    this.onInput({ detail: { value: 'P@ssw0rd#2024' } });
  },

  genSuggest() {
    const s = generate(16);
    this.setData({ suggestion: s });
  },
  copySuggestion() {
    if (!this.data.suggestion) { wx.showToast({ title: '请先生成', icon: 'none' }); return; }
    storage.copyAndFlash(this.data.suggestion, this, 'copied');
  }
});
