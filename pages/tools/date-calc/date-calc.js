// 日期计算器：三种模式——日期间隔、日期推算（N 天前/后）、工作日统计（排除周末）。
// 日期以 UTC 零点解析避免时区漂移；工作日按整周分段计算，大跨度也不卡顿。纯本机完成。
const storage = require('../../../utils/storage');

const TOOL_ID = 'date-calc';
const DAY = 86400000;
const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function pad(n) { return n < 10 ? '0' + n : '' + n; }

// 'YYYY-MM-DD' → UTC 毫秒；非法返回 null
function toUTC(str) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec((str || '').trim());
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const t = Date.UTC(y, mo - 1, d);
  // 回读校验，挡掉 2024-02-30 这类非法日期
  const dt = new Date(t);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return t;
}

// UTC 毫秒 → 'YYYY-MM-DD'
function toStr(t) {
  const d = new Date(t);
  return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
}
function weekdayOf(t) { return WEEKDAYS[new Date(t).getUTCDay()]; }

// 含首尾统计工作日：整周 5 天 + 余数天逐日判断（余数最多 6 天）
function countWorkdays(start, end) {
  const n = Math.round((end - start) / DAY) + 1;
  const full = Math.floor(n / 7);
  const rem = n % 7;
  const startWd = new Date(start).getUTCDay();
  let count = full * 5;
  for (let i = 0; i < rem; i++) {
    const wd = (startWd + i) % 7;
    if (wd >= 1 && wd <= 5) count++;
  }
  return count;
}

Page({
  data: {
    isFavorite: false,
    mode: 'diff',                 // diff 间隔 | add 推算 | work 工作日
    d1: '2024-01-01',
    d2: toStr(Date.now()),
    delta: '30',
    dir: 'add',                   // add 之后 | sub 之前
    result: null,
    error: '',
    copied: false
  },

  onLoad() { this.refreshFavorite(); this.run(); },
  onShow() { this.refreshFavorite(); },
  onUnload() {},

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  setMode(e) { this.setData({ mode: e.currentTarget.dataset.mode }); this.run(); },
  setDir(e) { this.setData({ dir: e.currentTarget.dataset.dir }); this.run(); },
  onD1(e) { this.setData({ d1: e.detail.value }); this.run(); },
  onD2(e) { this.setData({ d2: e.detail.value }); this.run(); },
  onDelta(e) { this.setData({ delta: e.detail.value }); this.run(); },

  run() {
    const mode = this.data.mode;
    if (mode === 'add') return this.calcAdd();
    if (mode === 'work') return this.calcWork();
    return this.calcDiff();
  },

  // 日期间隔：相差天数 + 周余天 + 年月日分解
  calcDiff() {
    const a = toUTC(this.data.d1);
    const b = toUTC(this.data.d2);
    if (a === null || b === null) { this.setData({ result: null, error: '日期格式不正确' }); return; }
    const days = Math.round((b - a) / DAY);
    const abs = Math.abs(days);
    const ymd = this.ymdDiff(a, b);
    this.setData({
      error: '',
      result: {
        title: '日期间隔',
        lines: [
          { k: '相差天数', v: String(abs) + ' 天' },
          { k: '折合周数', v: Math.floor(abs / 7) + ' 周 ' + (abs % 7) + ' 天' },
          { k: '年月日差', v: ymd },
          { k: '起始', v: this.data.d1 + '（' + weekdayOf(a) + '）' },
          { k: '结束', v: this.data.d2 + '（' + weekdayOf(b) + '）' }
        ],
        copy: String(abs)
      }
    });
  },

  // 年月日差：从较早日期到较晚日期经过的 年/月/日
  ymdDiff(a, b) {
    let start = a, end = b;
    if (start > end) { const t = start; start = end; end = t; }
    const s = new Date(start), e = new Date(end);
    let years = e.getUTCFullYear() - s.getUTCFullYear();
    let months = e.getUTCMonth() - s.getUTCMonth();
    let days = e.getUTCDate() - s.getUTCDate();
    if (days < 0) {
      months -= 1;
      // 借上个月的天数
      const prevMonthDays = new Date(Date.UTC(e.getUTCFullYear(), e.getUTCMonth(), 0)).getUTCDate();
      days += prevMonthDays;
    }
    if (months < 0) { months += 12; years -= 1; }
    return years + ' 年 ' + months + ' 个月 ' + days + ' 天';
  },

  // 日期推算：起始日 ± N 天
  calcAdd() {
    const a = toUTC(this.data.d1);
    const n = parseInt(this.data.delta, 10);
    if (a === null) { this.setData({ result: null, error: '日期格式不正确' }); return; }
    if (isNaN(n) || n < 0) { this.setData({ result: null, error: '天数需为非负整数' }); return; }
    const sign = this.data.dir === 'sub' ? -1 : 1;
    const target = a + sign * n * DAY;
    this.setData({
      error: '',
      result: {
        title: '日期推算',
        lines: [
          { k: '起始', v: this.data.d1 + '（' + weekdayOf(a) + '）' },
          { k: '偏移', v: (sign > 0 ? '之后 ' : '之前 ') + n + ' 天' },
          { k: '结果', v: toStr(target) + '（' + weekdayOf(target) + '）' }
        ],
        copy: toStr(target)
      }
    });
  },

  // 工作日统计：区间内周一至周五的天数
  calcWork() {
    const a = toUTC(this.data.d1);
    const b = toUTC(this.data.d2);
    if (a === null || b === null) { this.setData({ result: null, error: '日期格式不正确' }); return; }
    const start = Math.min(a, b);
    const end = Math.max(a, b);
    const total = Math.round((end - start) / DAY) + 1;
    const work = countWorkdays(start, end);
    this.setData({
      error: '',
      result: {
        title: '工作日统计（含首尾，不含法定节假日）',
        lines: [
          { k: '区间', v: toStr(start) + ' ～ ' + toStr(end) },
          { k: '总天数', v: total + ' 天' },
          { k: '工作日', v: work + ' 天' },
          { k: '周末天', v: (total - work) + ' 天' }
        ],
        copy: String(work)
      }
    });
  },

  copyResult() {
    const text = this.data.result && this.data.result.copy;
    if (!text) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copied');
  }
});
