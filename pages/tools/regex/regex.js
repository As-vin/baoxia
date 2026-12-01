// 正则测试器：实时高亮匹配片段、展示分组，常用正则模板可收藏进工具缓存。
// 说明：小程序 JS 引擎原生支持 RegExp，这里直接在本机匹配；g/m/i 修饰符按需开关。
const storage = require('../../../utils/storage');

const TOOL_ID = 'regex';
const EXAMPLE_PATTERN = '\\d+';
const EXAMPLE_TEXT = '订单 12345 金额 6789 元，编号 A-2024，共 3 件';
const TEMPLATES = [
  { name: '手机号', pattern: '1[3-9]\\d{9}' },
  { name: '邮箱', pattern: '[\\w.+-]+@[\\w-]+\\.[\\w.-]+' },
  { name: 'URL', pattern: 'https?://[\\w./?=&%-]+' },
  { name: 'IPv4', pattern: '((25[0-5]|2[0-4]\\d|[01]?\\d?\\d)\\.){3}(25[0-5]|2[0-4]\\d|[01]?\\d?\\d)' },
  { name: '身份证', pattern: '\\d{17}[\\dXx]' },
  { name: '日期', pattern: '\\d{4}-\\d{2}-\\d{2}' },
  { name: '时间', pattern: '([01]\\d|2[0-3]):[0-5]\\d(:[0-5]\\d)?' },
  { name: '中文', pattern: '[\\u4e00-\\u9fa5]+' },
  { name: '邮编', pattern: '[1-9]\\d{5}(?!\\d)' },
  { name: '座机', pattern: '0\\d{2,3}-?\\d{7,8}' },
  { name: '颜色', pattern: '#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})\\b' },
  { name: 'MAC', pattern: '([0-9a-fA-F]{2}:){5}[0-9a-fA-F]{2}' },
  { name: '版本号', pattern: '\\d+\\.\\d+\\.\\d+' },
  { name: 'HTML标签', pattern: '<[^>]+>' },
  { name: '数字', pattern: '-?\\d+(?:\\.\\d+)?' },
  { name: '车牌号', pattern: '[\\u4e00-\\u9fa5][A-Z][A-Z0-9]{5}' },
  { name: '信用代码', pattern: '[0-9A-HJ-NPQRTUWXY]{2}\\d{6}[0-9A-HJ-NPQRTUWXY]{10}' },
  { name: '文件名', pattern: '[^\\s:*?"<>|]+\\.(?:jpg|jpeg|png|gif|pdf|docx?|xlsx?|zip|rar)' },
  { name: 'Base64', pattern: '(?:[A-Za-z0-9+/]{4})+(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?' },
  { name: 'JWT令牌', pattern: 'eyJ[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+' },
  { name: 'MD链接', pattern: '\\[([^\\]]*)\\]\\(([^)]+)\\)' },
  { name: '重复词', pattern: '\\b(\\w+)\\s+\\1\\b' },
  { name: '强密码', pattern: '(?=.*[a-z])(?=.*[A-Z])(?=.*\\d).{8,}' },
  { name: '全角字符', pattern: '[\\uFF01-\\uFF5E]' }
];

Page({
  data: {
    isFavorite: false,
    pattern: EXAMPLE_PATTERN,
    text: EXAMPLE_TEXT,
    flags: { g: true, i: false, m: false, s: false, u: false, y: false },
    segments: [],      // 高亮分段：[{ text, hit }]
    matches: [],       // 匹配与分组：[{ full, index, groups }]
    positions: [],     // 位置轴：匹配在原文中的分布 [{ l, w, d }]
    matchCount: 0,
    error: '',
    templates: TEMPLATES,
    favPatterns: [],   // 已收藏的常用正则（缓存）
    copiedPattern: false,
    copiedResult: false,
    copiedItem: ''
  },

  onLoad() {
    this.refreshFavorite();
    this.loadFavorites();
    this.test();
  },
  onShow() { this.refreshFavorite(); },
  onUnload() { this.data.text = ''; },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  onPatternInput(e) { this.setData({ pattern: e.detail.value }); this.test(); },
  onTextInput(e) { this.setData({ text: e.detail.value }); this.test(); },

  // 修饰符开关：点击切换 g/i/m 后重新匹配
  toggleFlag(e) {
    const f = e.currentTarget.dataset.flag;
    const flags = Object.assign({}, this.data.flags);
    flags[f] = !flags[f];
    this.setData({ flags });
    this.test();
  },

  // 组装 flags 字符串（顺序不影响语义）。g 全局 / i 忽略大小写 / m 多行 / s 点号匹配换行 / u Unicode / y 粘性
  buildFlags() {
    let s = '';
    ['g', 'i', 'm', 's', 'u', 'y'].forEach(k => { if (this.data.flags[k]) s += k; });
    return s;
  },

  test() {
    const pattern = this.data.pattern;
    const text = this.data.text;
    if (!pattern) { this.setData({ error: '', segments: [{ text, hit: false }], matches: [], positions: [], matchCount: 0 }); return; }
    let re;
    try {
      re = new RegExp(pattern, this.buildFlags());
    } catch (e) {
      this.setData({ error: '正则表达式无效：' + e.message, segments: [], matches: [], positions: [], matchCount: 0 });
      return;
    }
    // 无 g 修饰符时只匹配第一处；有 g 时循环匹配。空匹配（如 a*）需手动前进避免死循环。
    const matches = [];
    let m;
    if (this.data.flags.g) {
      let guard = 0;
      while ((m = re.exec(text)) !== null && guard < 5000) {
        matches.push(this.capture(m));
        if (m[0] === '') re.lastIndex += 1; // 零宽匹配强制前进
        guard++;
      }
    } else {
      m = re.exec(text);
      if (m) matches.push(this.capture(m));
    }
    this.setData({
      error: '',
      matches,
      matchCount: matches.length,
      positions: this.buildPositions(text, matches),
      segments: this.buildSegments(text, matches)
    });
  },

  // 从一次 exec 结果中提取完整匹配、位置与分组
  capture(m) {
    return { full: m[0], index: m.index, groups: m.slice(1) };
  },

  // 位置轴：把每个匹配换算为在原文中的百分比区间（最多 200 个），命中块带错峰出现动画
  buildPositions(text, matches) {
    const len = (text || '').length;
    if (!len) return [];
    return matches.slice(0, 200).map((m, i) => ({
      l: Math.min(m.index / len * 100, 98.5),
      w: Math.max(m.full.length / len * 100, 1.2),
      d: Math.min(i * 14, 420)
    }));
  },

  // 依据匹配位置把原文切成高亮/普通交替的分段，供 WXML 逐段渲染
  buildSegments(text, matches) {
    const segs = [];
    let pos = 0;
    matches.forEach(mt => {
      if (mt.index > pos) segs.push({ text: text.slice(pos, mt.index), hit: false });
      if (mt.full.length) segs.push({ text: mt.full, hit: true });
      pos = mt.index + mt.full.length;
    });
    if (pos < text.length) segs.push({ text: text.slice(pos), hit: false });
    return segs;
  },

  /* ---------- 模板与收藏 ---------- */

  applyTemplate(e) {
    this.setData({ pattern: this.data.templates[e.currentTarget.dataset.index].pattern });
    this.test();
  },

  loadFavorites() {
    const c = storage.getToolCache(TOOL_ID);
    if (c && Array.isArray(c.favPatterns)) this.setData({ favPatterns: c.favPatterns });
  },

  // 收藏当前正则表达式（去重，最多 12 条）
  favCurrent() {
    const p = (this.data.pattern || '').trim();
    if (!p) { wx.showToast({ title: '请先输入正则', icon: 'none' }); return; }
    const list = this.data.favPatterns.filter(x => x !== p);
    list.unshift(p);
    const favPatterns = list.slice(0, 12);
    this.setData({ favPatterns });
    storage.setToolCache(TOOL_ID, { favPatterns });
    wx.showToast({ title: '已收藏正则', icon: 'none' });
  },

  useFav(e) { this.setData({ pattern: this.data.favPatterns[e.currentTarget.dataset.index] }); this.test(); },

  delFav(e) {
    const list = this.data.favPatterns.slice();
    list.splice(e.currentTarget.dataset.index, 1);
    this.setData({ favPatterns: list });
    storage.setToolCache(TOOL_ID, { favPatterns: list });
  },

  /* ---------- 复制 / 清空 ---------- */

    // 复制表达式本身：raw 只给正文，lit 给 /正文/标志 的 JS 字面量（可直接粘进代码）
    copyPattern(e) {
      const p = (this.data.pattern || '').trim();
      if (!p) { wx.showToast({ title: '请先输入正则', icon: 'none' }); return; }
      const mode = (e.currentTarget.dataset.mode) || 'raw';
      const fl = ['g', 'i', 'm', 's', 'u', 'y'].filter((k) => this.data.flags[k]).join('');
      const text = mode === 'lit' ? '/' + p + '/' + fl : p;
      storage.copyAndFlash(text, this, 'copiedPattern');
    },
  
    copyResult() {
    const text = this.data.matches.map(mt => mt.full).join('\n');
    if (!text) { wx.showToast({ title: '没有匹配结果', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copiedResult');
  },

  // 点击单个分组芯片 / 整行完整匹配：单独复制该项。
  copyOne(e) {
    const v = e.currentTarget.dataset.val;
    if (v === undefined || v === null || v === '') { wx.showToast({ title: '该项为空', icon: 'none' }); return; }
    storage.copyAndFlash(String(v), this, 'copiedItem', 1200, String(v));
  },

  loadExample() { this.setData({ pattern: EXAMPLE_PATTERN, text: EXAMPLE_TEXT }); this.test(); },
  clearAll() { this.setData({ pattern: '', text: '', segments: [], matches: [], positions: [], matchCount: 0, error: '' }); }
});
