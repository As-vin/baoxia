// 时间戳转换工具：秒/毫秒双向转换、实时当前时间戳、日期→时间戳、时间加减、批量多行转换。
// 日期选择用官方支持的 date + time 两个 picker 拼接（picker 并无 datetime 模式，用 mode="datetime" 在真机上选不了）。
// 所有计算基于本机 Date，无后端；最近转换记录通过 utils/storage 的工具缓存持久化。
const storage = require('../../../utils/storage');

const TOOL_ID = 'timestamp';
const HISTORY_KEY = 'history'; // 工具缓存内的历史记录字段
const MAX_HISTORY = 10;        // 最近记录保留上限，避免缓存膨胀

// 补零：把数字格式化成两位字符串，用于日期展示。
function pad(n) {
  return n < 10 ? '0' + n : '' + n;
}

// 把 Date 对象格式化为本地可读串：YYYY-MM-DD HH:mm:ss
function formatDateTime(date) {
  if (!date || isNaN(date.getTime())) return '';
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
    + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes()) + ':' + pad(date.getSeconds());
}

// 把 Date 拆成 date / time 两个 picker 能直接回显的字符串
function toParts(date) {
  return {
    day: date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()),
    time: pad(date.getHours()) + ':' + pad(date.getMinutes())
  };
}
// 手工拼装本地时间，避开 iOS 不认 'YYYY-MM-DD HH:mm' 字串的问题
function partsToDate(day, time) {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day || ''));
  const tm = /^(\d{1,2}):(\d{2})$/.exec(String(time || ''));
  if (!dm || !tm) return null;
  return new Date(Number(dm[1]), Number(dm[2]) - 1, Number(dm[3]), Number(tm[1]), Number(tm[2]), 0);
}

Page({
  data: {
    isFavorite: false,
    // —— 实时当前时间戳（每秒刷新） ——
    nowSec: 0,
    nowMs: 0,
    nowText: '',
    // —— 时间戳 → 日期 ——
    tsInput: String(Math.floor(Date.now() / 1000)),
    tsUnit: 's', // 's' 秒 / 'ms' 毫秒
    tsResult: '',      // 本地时间
    tsResultUtc: '',   // UTC 时间
    // —— 日期 → 时间戳 ——
    dateDay: '',
    dateTime: '',
    tsFromSec: 0,
    tsFromMs: 0,
    // —— 时间加减 ——
    baseDay: '',
    baseTime: '',
    offsetNum: '1',
    offsetUnit: 'day', // hour / day / week / month / year
    offsetDir: 'add',  // add / sub
    offsetResult: '',
    // —— 批量转换（每行一个时间戳） ——
    batchInput: '',
    batchLines: [],
    // —— 最近转换记录（来自缓存） ——
    history: [],
    copiedField: '',
    copiedBatch: false,
    copiedNow: false
  },

  onLoad() {
    this.refreshFavorite();
    const now = toParts(new Date());
    // 日期默认填当前时间，首次进入即可体验（规范 5.1 默认值友好）
    this.setData({ dateDay: now.day, dateTime: now.time, baseDay: now.day, baseTime: now.time });
    this.convertDate();
    this.startClock();
    this.convertTs();     // 用默认时间戳先算一次
    this.loadHistory();
  },

  onShow() {
    this.refreshFavorite();
    this.startClock(); // 回到页面恢复实时刷新
  },

  onHide() {
    this.stopClock();
  },

  onUnload() {
    // 清理定时器与临时输入，收藏与历史记录属于持久化数据，不在此清除
    this.stopClock();
    this.data.batchInput = '';
    this.data.batchLines = [];
  },

  /* ---------- 实时时钟 ---------- */

  // 用 1s 定时器刷新当前时间戳；先停再起，避免重复叠加定时器
  startClock() {
    this.stopClock();
    this.tickClock();
    this.clockTimer = setInterval(() => this.tickClock(), 1000);
  },

  stopClock() {
    if (this.clockTimer) {
      clearInterval(this.clockTimer);
      this.clockTimer = null;
    }
  },

  tickClock() {
    const ms = Date.now();
    this.setData({
      nowSec: Math.floor(ms / 1000),
      nowMs: ms,
      nowText: formatDateTime(new Date(ms))
    });
  },

  /* ---------- 收藏 ---------- */

  refreshFavorite() {
    this.setData({ isFavorite: storage.isFavorite(TOOL_ID) });
  },

  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const result = storage.toggleFavorite(tool);
      this.setData({ isFavorite: result.added });
      wx.showToast({ title: result.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) {
      wx.showToast({ title: '收藏保存失败', icon: 'none' });
    }
  },

  /* ---------- 时间戳 → 日期 ---------- */

  onTsInput(e) {
    // 文本键盘便于粘贴，这里过滤掉非数字字符（粘贴带空格/换行也能清洗）
    this.setData({ tsInput: String(e.detail.value || '').replace(/\D/g, '') });
  },

  // 点击当前时间戳快速填入
  useNow() {
    const now = Date.now();
    this.setData({
      tsInput: this.data.tsUnit === 's' ? String(Math.floor(now / 1000)) : String(now)
    });
    this.convertTs();
  },

  setUnit(e) {
    this.setData({ tsUnit: e.currentTarget.dataset.unit });
    this.convertTs(); // 单位切换后重新换算
  },

  convertTs() {
    const raw = (this.data.tsInput || '').trim();
    if (!raw || !/^-?\d+$/.test(raw)) {
      // 非法输入给出友好提示而非原始异常（规范 5.1 容错）
      this.setData({ tsResult: '', tsResultUtc: '' });
      if (raw) wx.showToast({ title: '请输入数字时间戳', icon: 'none' });
      return;
    }
    const n = Number(raw);
    const ms = this.data.tsUnit === 's' ? n * 1000 : n;
    const d = new Date(ms);
    if (isNaN(d.getTime())) {
      this.setData({ tsResult: '无法解析该时间戳', tsResultUtc: '' });
      return;
    }
    this.setData({ tsResult: formatDateTime(d), tsResultUtc: d.toISOString() });
    this.pushHistory(raw + '（' + this.data.tsUnit + '）→ ' + formatDateTime(d));
  },

  /* ---------- 日期 → 时间戳 ---------- */

  onDateChange(e) {
    this.setData({ dateDay: e.detail.value });
    this.convertDate();
  },

  onTimeChange(e) {
    this.setData({ dateTime: e.detail.value });
    this.convertDate();
  },

  // 快捷档：不自己翻轮盘，直接落到常用时间点
  quickDate(e) {
    const q = e.currentTarget.dataset.q;
    const now = new Date();
    const today = toParts(now);
    let day = today.day, time = today.time;
    if (q === 'd0') time = '00:00';
    else if (q === 'd23') time = '23:59';
    else if (q === 'm0') { day = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-01'; time = '00:00'; }
    else if (q === 'n0') { const n = new Date(now.getFullYear(), now.getMonth() + 1, 1); day = n.getFullYear() + '-' + pad(n.getMonth() + 1) + '-01'; time = '00:00'; }
    this.setData({ dateDay: day, dateTime: time });
    this.convertDate();
  },

  useNowDate() {
    const now = toParts(new Date());
    this.setData({ dateDay: now.day, dateTime: now.time });
    this.convertDate();
  },

  convertDate() {
    const d = partsToDate(this.data.dateDay, this.data.dateTime);
    if (!d) { this.setData({ tsFromSec: 0, tsFromMs: 0 }); return; }
    if (isNaN(d.getTime())) { this.setData({ tsFromSec: 0, tsFromMs: 0 }); return; }
    const ms = d.getTime();
    this.setData({ tsFromSec: Math.floor(ms / 1000), tsFromMs: ms });
  },

  /* ---------- 时间加减 ---------- */

  onBaseDayChange(e) {
    this.setData({ baseDay: e.detail.value });
    this.calcOffset();
  },

  onBaseTimeChange(e) {
    this.setData({ baseTime: e.detail.value });
    this.calcOffset();
  },

  onOffsetInput(e) {
    this.setData({ offsetNum: e.detail.value });
    this.calcOffset();
  },

  setOffsetUnit(e) {
    this.setData({ offsetUnit: e.currentTarget.dataset.unit });
    this.calcOffset();
  },

  setOffsetDir(e) {
    this.setData({ offsetDir: e.currentTarget.dataset.dir });
    this.calcOffset();
  },

  calcOffset() {
    const num = parseInt(this.data.offsetNum, 10);
    const d = partsToDate(this.data.baseDay, this.data.baseTime);
    if (!d || isNaN(num) || num < 0) {
      this.setData({ offsetResult: '' });
      return;
    }
    const sign = this.data.offsetDir === 'sub' ? -1 : 1;
    const unit = this.data.offsetUnit;
    if (unit === 'hour') d.setHours(d.getHours() + sign * num);
    else if (unit === 'day') d.setDate(d.getDate() + sign * num);
    else if (unit === 'week') d.setDate(d.getDate() + sign * num * 7);
    else if (unit === 'month') d.setMonth(d.getMonth() + sign * num);
    else if (unit === 'year') d.setFullYear(d.getFullYear() + sign * num);
    const res = formatDateTime(d);
    this.setData({ offsetResult: res });
    // 结果行可一键回填到「日期→时间戳」，满足“算完新日期想要时间戳”的连续操作
  },
  useOffsetResult() {
    if (!this.data.offsetResult) { wx.showToast({ title: '先算一个结果', icon: 'none' }); return; }
    const day = this.data.offsetResult.slice(0, 10);
    const time = this.data.offsetResult.slice(11, 16);
    this.setData({ dateDay: day, dateTime: time });
    this.convertDate();
    this.pushHistory(this.data.offsetResult + ' → 已带入日期转换');
  },

  /* ---------- 批量多行转换 ---------- */

  onBatchInput(e) {
    this.setData({ batchInput: e.detail.value });
  },

  convertBatch() {
    const lines = (this.data.batchInput || '').split('\n').map(s => s.trim()).filter(Boolean);
    const unit = this.data.tsUnit;
    const result = lines.map(line => {
      if (!/^-?\d+$/.test(line)) return { src: line, out: '非法时间戳' };
      const n = Number(line);
      const d = new Date(unit === 's' ? n * 1000 : n);
      return { src: line, out: isNaN(d.getTime()) ? '无法解析' : formatDateTime(d) };
    });
    this.setData({ batchLines: result });
  },

  /* ---------- 复制 / 清空 ---------- */

  // 通用复制：内容通过 data-content 传入，WXML 侧已做 &amp; 转义，这里还原
  copy(e) {
    const content = (e.currentTarget.dataset.content || '').replace(/&amp;/g, '&');
    if (!content) { wx.showToast({ title: '没有可复制的内容', icon: 'none' }); return; }
    // “现在”区两个按钮的值每秒变化，改用独立布尔字段
    if (content === String(this.data.nowSec) || content === String(this.data.nowMs)) {
      storage.copyAndFlash(content, this, 'copiedNow');
    } else {
      storage.copyAndFlash(content, this, 'copiedField', 1200, content);
    }
  },

  copyBatch() {
    const text = this.data.batchLines.map(l => l.src + '\t' + l.out).join('\n');
    if (!text) { wx.showToast({ title: '请先批量转换', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copiedBatch');
  },

  clearBatch() {
    this.setData({ batchInput: '', batchLines: [] });
  },

  /* ---------- 历史记录（工具缓存） ---------- */

  loadHistory() {
    const cache = storage.getToolCache(TOOL_ID);
    if (cache && Array.isArray(cache[HISTORY_KEY])) this.setData({ history: cache[HISTORY_KEY] });
  },

  // 记录一次转换，去重后置顶，最多保留 MAX_HISTORY 条
  pushHistory(text) {
    const list = [text].concat(this.data.history.filter(item => item !== text)).slice(0, MAX_HISTORY);
    this.setData({ history: list });
    storage.setToolCache(TOOL_ID, { [HISTORY_KEY]: list });
  },

  clearHistory() {
    this.setData({ history: [] });
    storage.setToolCache(TOOL_ID, { [HISTORY_KEY]: [] });
  },

  useHistory(e) {
    const text = this.data.history[e.currentTarget.dataset.index];
    // 记录格式为 "原始（单位）→ 日期"，这里只回填到时间戳输入框便于复现
    const m = /^(-?\d+)（(s|ms)）/.exec(text);
    if (m) {
      this.setData({ tsInput: m[1], tsUnit: m[2] });
      this.convertTs();
    }
  }
});
