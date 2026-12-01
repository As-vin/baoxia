// 节假日时间页面：以内置节日数据（公历/规则/农历对照）计算每个节日的“下一次降临日”，
// 展示最近一个节日的倒计时与即将到来的节日列表。纯本地计算，不联网。
const tools = require('../../../data/tools');
const storage = require('../../../utils/storage');
const data = require('./holiday-data');

const TOOL_ID = 'holiday';
const WEEK = ['日', '一', '二', '三', '四', '五', '六'];
const REST_LABEL = { full: '放假', partial: '部分放假', none: '' };
// 节日类型 → 标签配色（用拉丁 tone 名，避免中文 class 选择器）
const TONE = { '法定': 'red', '传统': 'amber', '国际': 'blue', '行业': 'teal' };

function pad(n) { return (n < 10 ? '0' : '') + n; }
function fmt(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function weekCn(d) { return '星期' + WEEK[d.getDay()]; }

// 当天 0 点（去掉时分秒），用于精确按“天”计算差值
function todayMid() { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }

// 公历固定日期：返回 >= 今天的最近一次
function nextSolar(md, today) {
  const parts = md.split('-');
  const mo = Number(parts[0]) - 1, day = Number(parts[1]);
  const y = today.getFullYear();
  let d = new Date(y, mo, day);
  if (d < today) d = new Date(y + 1, mo, day);
  return d;
}

// 第 nth 个星期 weekday（周日=0）的日期
function nthWeekday(year, month, weekday, nth) {
  const first = new Date(year, month - 1, 1);
  let offset = (weekday - first.getDay() + 7) % 7;
  return new Date(year, month - 1, 1 + offset + (nth - 1) * 7);
}
function nextRule(rule, today) {
  const y = today.getFullYear();
  let d = nthWeekday(y, rule.month, rule.weekday, rule.nth);
  if (d < today) d = nthWeekday(y + 1, rule.month, rule.weekday, rule.nth);
  return d;
}

// 农历节日：在给定 2025–2029 公历对照里找 >= 今天的最近一次
function nextLunar(item, today) {
  const years = Object.keys(item.dates).map(Number).sort((a, b) => a - b);
  for (let i = 0; i < years.length; i++) {
    const md = item.dates[years[i]].split('-');
    const d = new Date(years[i], Number(md[0]) - 1, Number(md[1]));
    if (d >= today) return d;
  }
  return null;
}

function daysUntil(d, today) { return Math.round((d.getTime() - today.getTime()) / 86400000); }

// 汇总所有节日的下一次日期并排序
function buildAll(today) {
  const list = [];
  data.solar.forEach(it => {
    const d = nextSolar(it.md, today);
    list.push({ name: it.name, type: it.type, rest: it.rest, desc: it.desc, date: fmt(d), week: weekCn(d), md: it.md, days: daysUntil(d, today) });
  });
  data.rules.forEach(it => {
    const d = nextRule(it, today);
    list.push({ name: it.name, type: it.type, rest: it.rest, desc: it.desc, date: fmt(d), week: weekCn(d), md: pad(it.month) + '-' + pad(d.getDate()), days: daysUntil(d, today) });
  });
  data.lunar.forEach(it => {
    const d = nextLunar(it, today);
    if (!d) return;
    list.push({ name: it.name, type: it.type, rest: it.rest, desc: it.desc, date: fmt(d), week: weekCn(d), md: pad(d.getMonth() + 1) + '-' + pad(d.getDate()), days: daysUntil(d, today) });
  });
  list.forEach(x => { x.restLabel = REST_LABEL[x.rest] || ''; x.tone = TONE[x.type] || 'slate'; });
  list.sort((a, b) => a.days - b.days);
  return list;
}

Page({
  data: {
    types: data.types,
    activeType: '全部',
    today: '',
    next: null,          // 最近一个节日（倒计时卡片）
    isToday: false,      // 今天是否恰逢节日
    list: [],            // 即将到来的节日列表（按剩余天数升序）
    isFavorite: false,
    copiedItem: ''
  },

  onLoad() { this.refreshFavorite(); this.compute(); },
  onShow() { this.refreshFavorite(); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },

  // 依据当前日期重算全部节日的下一次降临与剩余天数
  compute() {
    const today = todayMid();
    const all = buildAll(today);
    const type = this.data.activeType;
    const filtered = type === '全部' ? all : all.filter(x => x.type === type);
    const todayItems = all.filter(x => x.days === 0);
    this.setData({
      today: fmt(today),
      next: all[0] || null,
      isToday: todayItems.length > 0,
      todayNames: todayItems.map(x => x.name).join('、'),
      list: filtered
    });
  },

  selectType(e) {
    this.setData({ activeType: e.currentTarget.dataset.type }, () => this.compute());
  },

  // 拷贝某个节日的日期，便于粘贴到日历/待办
  copyDate(e) {
    const ds = e.currentTarget.dataset;
    const text = ds.name + ' ' + ds.date;
    storage.copyAndFlash(text, this, 'copiedItem', 1200, text);
  },

  toggleFavorite() {
    const tool = tools.find(item => item.id === TOOL_ID);
    if (!tool) { wx.showToast({ title: '工具配置不存在', icon: 'none' }); return; }
    try {
      const result = storage.toggleFavorite(tool);
      this.setData({ isFavorite: result.added });
      wx.showToast({ title: result.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  }
});
