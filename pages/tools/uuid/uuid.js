// UUID / 随机串工具：生成 v1/v4/v7 UUID、随机密码、随机数字串，支持批量与自定义字符集。
// 说明：小程序运行时无 crypto.getRandomValues，随机源统一用 Math.random（满足工具演示用途，
// 非密码学安全），已在结果区向用户注明；生成配置通过工具缓存持久化。
const storage = require('../../../utils/storage');

const TOOL_ID = 'uuid';
const HEX = '0123456789abcdef';
const DEFAULT_PWD_CHARSET = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*';

// 取 [0, n) 区间伪随机整数
function randInt(n) {
  return Math.floor(Math.random() * n);
}

// 从字符集中随机取一个字符
function pick(chars) {
  return chars[randInt(chars.length)];
}

// 生成指定长度的十六进制随机串
function randHex(len) {
  let s = '';
  for (let i = 0; i < len; i++) s += HEX[randInt(16)];
  return s;
}

// v4：随机 + 版本位 4 + 变体位 8/9/a/b
// UUID 格式 xxxxxxxx-xxxx-Mxxx-Nxxx-xxxxxxxxxxxx：M 为版本号(第三组首位)，N 为变体位(第四组首位)
function uuidV4() {
  const h = randHex(32);
  const variant = (parseInt(h[16], 16) & 0x3 | 0x8).toString(16);
  return [
    h.slice(0, 8),
    h.slice(8, 12),
    '4' + h.slice(13, 16),
    variant + h.slice(17, 20),
    h.slice(20, 32)
  ].join('-');
}

// v7：48 位毫秒时间戳(12 位 hex) + 版本 7 + 随机，时间有序便于排序
function uuidV7() {
  const ts = Date.now().toString(16).padStart(12, '0').slice(-12);
  const r = randHex(18); // 版本/变体位之外的 18 位随机十六进制
  const variant = (parseInt(r[0], 16) & 0x3 | 0x8).toString(16);
  return [
    ts.slice(0, 8), ts.slice(8, 12),
    '7' + r.slice(0, 3),
    variant + r.slice(3, 6),
    r.slice(6, 18)
  ].join('-');
}

// v1：时间戳 + 时钟序列 + 节点，构造为版本 1 形态（近似实现，node 段为随机）
function uuidV1() {
  // 100ns 间隔的 UUID 纪元时间（自 1582-10-15），此处用当前 ms 换算近似
  const ts = (BigInt(Date.now()) * 10000n + 122192928000000000n).toString(16).padStart(16, '0');
  const timeLow = ts.slice(-8);
  const timeMid = ts.slice(-12, -8);
  const timeHigh = '1' + ts.slice(-15, -12); // 版本 1
  const clock = randHex(4);
  const variant = (randInt(4) | 0x8).toString(16);
  const node = randHex(12); // 48 位节点地址（此处为随机近似）
  return [timeLow, timeMid, timeHigh, variant + clock.slice(0, 3), node].join('-');
}

Page({
  data: {
    isFavorite: false,
    mode: 'uuid',       // uuid / pwd / num
    uuidVersion: '4',   // 1 / 4 / 7
    uuidCase: 'lower',  // lower / upper：UUID 字母大小写
    uuidHyphen: true,   // 是否保留连字符 -
    count: 5,           // 批量数量
    results: [],        // 生成结果列表
    // 密码选项
    pwdLen: 16,
    pwdCharset: DEFAULT_PWD_CHARSET,
    // 数字选项
    numLen: 12,
    copiedAll: false,
    copiedOne: ''
  },

  onLoad() {
    this.refreshFavorite();
    this.loadConfig();
    this.generate(); // 首次进入即出一批结果
  },

  onShow() { this.refreshFavorite(); },

  onUnload() {
    // 临时结果不持久化；配置已单独缓存，离开不清除
    this.data.results = [];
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

  /* ---------- 配置持久化 ---------- */

  loadConfig() {
    const c = storage.getToolCache(TOOL_ID);
    if (c && c.config) this.setData(c.config);
  },

  saveConfig() {
    const { mode, uuidVersion, uuidCase, uuidHyphen, count, pwdLen, pwdCharset, numLen } = this.data;
    storage.setToolCache(TOOL_ID, { config: { mode, uuidVersion, uuidCase, uuidHyphen, count, pwdLen, pwdCharset, numLen } });
  },

  /* ---------- 表单交互 ---------- */

  setMode(e) { this.setData({ mode: e.currentTarget.dataset.mode }); this.generate(); },
  setVersion(e) { this.setData({ uuidVersion: e.currentTarget.dataset.ver }); this.generate(); },
  setCase(e) { this.setData({ uuidCase: e.currentTarget.dataset.c }); this.generate(); },
  setHyphen(e) { this.setData({ uuidHyphen: e.currentTarget.dataset.h === '1' }); this.generate(); },
  onCountInput(e) { this.setData({ count: e.detail.value }); },
  onPwdLenInput(e) { this.setData({ pwdLen: e.detail.value }); },
  onCharsetInput(e) { this.setData({ pwdCharset: e.detail.value }); },
  onNumLenInput(e) { this.setData({ numLen: e.detail.value }); },

  /* ---------- 生成 ---------- */

  generate() {
    const n = Math.min(Math.max(parseInt(this.data.count, 10) || 1, 1), 200);
    const list = [];
    for (let i = 0; i < n; i++) list.push(this.makeOne());
    this.setData({ results: list });
    this.saveConfig();
  },

  // 依据当前模式产出单条结果
  makeOne() {
    if (this.data.mode === 'pwd') return this.makePwd();
    if (this.data.mode === 'num') return this.makeNum();
    const v = this.data.uuidVersion;
    let u = v === '1' ? uuidV1() : (v === '7' ? uuidV7() : uuidV4());
    // 按「大小写 / 是否带短线」选项规定输出形态
    if (!this.data.uuidHyphen) u = u.replace(/-/g, '');
    if (this.data.uuidCase === 'upper') u = u.toUpperCase();
    return u;
  },

  makePwd() {
    const len = Math.min(Math.max(parseInt(this.data.pwdLen, 10) || 16, 1), 128);
    const chars = this.data.pwdCharset || DEFAULT_PWD_CHARSET;
    let s = '';
    for (let i = 0; i < len; i++) s += pick(chars);
    return s;
  },

  makeNum() {
    const len = Math.min(Math.max(parseInt(this.data.numLen, 10) || 12, 1), 128);
    let s = '';
    for (let i = 0; i < len; i++) s += randInt(10);
    return s;
  },

  /* ---------- 复制 ---------- */

  copyOne(e) {
    const text = e.currentTarget.dataset.text;
    storage.copyAndFlash(text, this, 'copiedOne', 1200, text);
  },

  copyAll() {
    if (!this.data.results.length) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    const text = this.data.results.join('\n');
    storage.copyAndFlash(text, this, 'copiedAll');
  },

  clear() { this.setData({ results: [] }); }
});
