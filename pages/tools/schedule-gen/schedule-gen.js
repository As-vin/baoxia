// 流程时间表生成：活动流程时间轴（婚礼/会议/团建/发布会/生日）与学校作息时间表（通用/小学/初中/高中/幼儿园），条目可增删改，载入模板，一键复制文本。
// 每类条目独立缓存在本地 { school: {rows,preset,custom}, event: 同构 }，退出保留、可重置回模板；模板高亮与条目同进同退。
// 切换模板不拦截（直接切）；只有当前模板被改过才问一句「是否保存该模板」，保存则下次载入该模板时带着修改，不保存则丢弃。
// 时间统一用 picker 选（与日期选择一致），避免手打写成 8:0 / 25:61。
// 时段分布图把整场按小时分桶，看得到哪里挤、哪里空、时间有没有回跳。
// 选了活动日期后可以把整张流程表逐条写进手机日历（每条一个时间块）。
const storage = require('../../../utils/storage');
const calendar = require('../../../utils/phone-calendar');

const TOOL_ID = 'schedule-gen';
const NL = String.fromCharCode(10);

// 学段作息行数据抽到 utils/school-periods.js（与「课程表生成工具」共用同一份时刻表，避免两处各存一份慢慢漂）；
// 活动流程类模板只有本页在用，仍留在下面。
const schoolRows = require('../../../utils/school-periods').ROWS;

// 内置模板：{ 时间, 事项 }
const PRESETS = {
  school: schoolRows.school,
  kindergarten: schoolRows.kindergarten,
  primary: schoolRows.primary,
  junior: schoolRows.junior,
  senior: schoolRows.senior,
  wedding: [
    { time: '08:00', text: '新娘化妆开始' },
    { time: '10:00', text: '化妆完成 / 摄影就位' },
    { time: '11:00', text: '外景拍摄' },
    { time: '12:00', text: '迎宾签到' },
    { time: '12:30', text: '婚礼仪式开始' },
    { time: '13:00', text: '交换戒指 / 宣誓' },
    { time: '13:15', text: '敬茶改口' },
    { time: '14:00', text: '婚宴开席' },
    { time: '14:30', text: '换装敬酒' },
    { time: '16:00', text: '送客收尾' }
  ],
  meeting: [
    { time: '09:00', text: '签到入场' },
    { time: '09:15', text: '主持人开场 / 介绍议程' },
    { time: '09:30', text: '第一项议题汇报' },
    { time: '10:15', text: '茶歇' },
    { time: '10:30', text: '第二项议题讨论' },
    { time: '11:15', text: '决议事项与分工确认' },
    { time: '11:30', text: '总结发言 / 散会' }
  ],
  teambuilding: [
    { time: '08:30', text: '公司集合出发' },
    { time: '10:00', text: '到达营地 / 分组破冰' },
    { time: '10:30', text: '拓展项目一（团队协作）' },
    { time: '12:00', text: '午餐 / 休憩' },
    { time: '13:30', text: '拓展项目二（趣味竞赛）' },
    { time: '15:30', text: '颁奖与合影' },
    { time: '16:00', text: '返程' }
  ],
  launch: [
    { time: '13:30', text: '嘉宾签到 / 体验区开放' },
    { time: '14:00', text: '开场视频 / 主持人开场' },
    { time: '14:10', text: '创始人主题演讲' },
    { time: '14:40', text: '新品发布与演示' },
    { time: '15:10', text: '合作伙伴致辞' },
    { time: '15:25', text: '媒体问答 Q&A' },
    { time: '15:55', text: '抽奖与合影 / 茶歇交流' }
  ],
  birthday: [
    { time: '17:30', text: '场地布置 / 音乐准备' },
    { time: '18:00', text: '宾客入场 / 签到' },
    { time: '18:30', text: '开席 / 主持人开场' },
    { time: '19:00', text: '寿星登场 / 许愿吹蜡烛' },
    { time: '19:20', text: '切蛋糕 / 分发合影' },
    { time: '19:40', text: '游戏互动 / 送礼祝福' },
    { time: '20:30', text: '收尾送客' }
  ]
};
// 每个 Tab 对应的模板键与备选模板（默认展示「活动流程」，作息类模板统一命名并覆盖各学段）
const TAB_META = {
  event: { store: 'event', title: '活动流程时间轴', presets: [['婚礼流程', 'wedding'], ['会议议程', 'meeting'], ['团建拓展', 'teambuilding'], ['发布会/活动', 'launch'], ['生日派对', 'birthday']] },
  school: { store: 'school', title: '学校作息时间表', presets: [['学校通用作息', 'school'], ['小学作息', 'primary'], ['初中作息', 'junior'], ['高中作息', 'senior'], ['幼儿园一日流程', 'kindergarten']] }
};

function clone(arr) { return arr.map((x) => ({ time: x.time, text: x.text })); }
function pad(n) { return n < 10 ? '0' + n : '' + n; }
// 只接受 HH:MM，解析不了算空条目，不进分布图
function toMin(t) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim());
  if (!m) return -1;
  const h = parseInt(m[1], 10), mi = parseInt(m[2], 10);
  if (h > 23 || mi > 59) return -1;
  return h * 60 + mi;
}
function spanText(min) { const h = Math.floor(min / 60), m = min % 60; return (h ? h + ' 小时' + (m ? ' ' : '') : '') + (m ? m + ' 分' : (h ? '' : '0 分')); }
// 读缓存：新结构 {rows,preset,custom}；旧结构为裸数组（只能记住条目、记不住选了哪个模板），都没有则回默认
function readStore(cache, meta) {
  const raw = cache[meta.store];
  if (raw && Array.isArray(raw.rows)) {
    const known = meta.presets.filter((x) => x[1] === raw.preset).length;
    return { rows: raw.rows, preset: known ? raw.preset : meta.presets[0][1], custom: raw.custom || {}, date: raw.date || '' };
  }
  if (Array.isArray(raw)) { return raw.length ? { rows: raw, preset: cache[meta.store + 'Preset'] || meta.presets[0][1], custom: {} } : null; }
  return null;
}

Page({
  data: {
    isFavorite: false,
    tab: 'event',
    title: '活动流程时间轴',
    presets: TAB_META.event.presets,
    rows: [],
    currentPreset: 'wedding',
    // eventDate：活动日期，写入手机日历时拿它拼每条日程的开始时间
    eventDate: '',
    calBusy: false,
    hero: null,        // 时段结论（总时长 / 最忙时段 / 问题提示）
    hours: [],         // 小时桶 [{label,n,pct,level,items}]
    busyNote: '',
    copied: false
  },

  onLoad() { this.refreshFavorite(); this.initTab('event'); },
  onShow() { this.refreshFavorite(); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  // 切 Tab：优先取该 Tab 的本地缓存（含上次选的模板），否则用默认模板
  setTab(e) {
    const next = e.currentTarget.dataset.tab;
    if (next === this.data.tab) return;
    // 先处理当前模板的未保存修改（保存 / 不保存），再切走；没改过就不问
    this.guardDirty(() => this.initTab(next));
  },
  initTab(tab) {
    const meta = TAB_META[tab];
    const cache = storage.getToolCache(TOOL_ID) || {};
    const stored = readStore(cache, meta);
    const preset = stored ? stored.preset : meta.presets[0][1];
    const rows = stored ? clone(stored.rows) : clone(PRESETS[preset]);
    this._custom = (stored && stored.custom) || {};
    this._baseline = clone(rows);
    this.setData({ tab, title: meta.title, presets: meta.presets, currentPreset: preset, rows, eventDate: stored ? (stored.date || '') : '' });
    this.analyze();
  },

  presetName(key) {
    const hit = TAB_META[this.data.tab].presets.filter((p) => p[1] === key)[0];
    return hit ? hit[0] : key;
  },
  // 当前条目与进入该模板时的基准不一致，就是真的改过
  isDirty() {
    if (!this.data.rows.length) return false;
    return JSON.stringify(clone(this.data.rows)) !== JSON.stringify(this._baseline || []);
  },
  // 只有改过才弹窗：确认=把修改作为该模板的内容保存，取消=丢弃修改
  guardDirty(next) {
    if (!this.isDirty()) { next(); return; }
    const name = this.presetName(this.data.currentPreset);
    wx.showModal({
      title: '保存模板修改？',
      content: '「' + name + '」已被修改。保存后下次载入该模板会带上这些修改；不保存则丢弃本次修改。',
      confirmText: '保存',
      cancelText: '不保存',
      confirmColor: '#2E5478',
      success: (res) => {
        if (res.confirm) { this._custom[this.data.currentPreset] = clone(this.data.rows); this.save(); }
        else { delete this._custom[this.data.currentPreset]; }
        next();
      },
      fail: () => next()
    });
  },

  // 切换模板：不再问「是否覆盖载入」，直接切；切之前只会问一次是否保存当前模板的修改
  loadPreset(e) {
    const key = e.currentTarget.dataset.key;
    if (key === this.data.currentPreset) {
      // 点已选中的模板：视为放弃修改、回到模板初始态
      return this.guardDirty(() => this.resetToPreset(key));
    }
    this.guardDirty(() => {
      const custom = this._custom[key];
      const rows = custom ? clone(custom) : clone(PRESETS[key]);
      this._baseline = clone(rows);
      this.setData({ rows, currentPreset: key });
      this.save();
      this.analyze();
      wx.showToast({ title: custom ? '已载入（含已存修改）' : '已切换模板', icon: 'none' });
    });
  },
  // 回到模板原始内容：同时抹掉该模板的已存修改
  resetToPreset(key) {
    delete this._custom[key];
    const rows = clone(PRESETS[key]);
    this._baseline = clone(rows);
    this.setData({ rows, currentPreset: key });
    this.save();
    this.analyze();
    wx.showToast({ title: '已重置回模板', icon: 'none' });
  },

  onRow(e) {
    const index = e.currentTarget.dataset.index;
    const field = e.currentTarget.dataset.field;
    const patch = {}; patch['rows[' + index + '].' + field] = e.detail.value;
    this.setData(patch);
    this.save();
    this.analyze();
  },
  addRow() {
    const rows = this.data.rows.concat([{ time: '', text: '' }]);
    this.setData({ rows });
    this.save();
    this.analyze();
  },
  removeRow(e) {
    const index = e.currentTarget.dataset.index;
    const rows = this.data.rows.slice();
    rows.splice(index, 1);
    this.setData({ rows });
    this.save();
    this.analyze();
  },

  // 一键清空当前模板的全部条目（二次确认，避免误触抹掉编辑内容）
  clearAllRows() {
    if (!this.data.rows.length) { wx.showToast({ title: '当前没有条目', icon: 'none' }); return; }
    wx.showModal({
      title: '清空全部流程',
      content: '将删除当前列表的全部条目，不可恢复。确定继续？',
      confirmText: '清空',
      confirmColor: '#B4453A',
      success: res => {
        if (!res.confirm) return;
        this.setData({ rows: [] });
        this.save();
        this.analyze();
        wx.showToast({ title: '已清空', icon: 'none' });
      }
    });
  },

  // 持久化到当前 Tab 命名空间（连模板高亮与各模板已存修改一起存，重进不会串模板）
  save() {
    const meta = TAB_META[this.data.tab];
    const cache = storage.getToolCache(TOOL_ID) || {};
    cache[meta.store] = { rows: this.data.rows, preset: this.data.currentPreset, custom: this._custom || {}, date: this.data.eventDate || '' };
    storage.setToolCache(TOOL_ID, cache);
  },

  onEventDate(e) { this.setData({ eventDate: e.detail.value }); this.save(); },

  /* ---------- 把整张流程表写进手机日历：每条事项一个时间块，结束时间取下一条的开始时间 ---------- */
  addFlowToCalendar() {
    if (this.data.tab !== 'event') { wx.showToast({ title: '作息表是每日模板，活动流程才写日历', icon: 'none' }); return; }
    const date = this.data.eventDate;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) { wx.showToast({ title: '先选活动日期', icon: 'none' }); return; }
    const timed = this.data.rows
      .map((r) => ({ time: String(r.time || '').trim(), text: String(r.text || '').trim(), min: toMin(r.time) }))
      .filter((r) => r.min >= 0 && r.text)
      .sort((a, b) => a.min - b.min);
    if (!timed.length) { wx.showToast({ title: '至少填一条带时间的事项', icon: 'none' }); return; }
    const preset = this.presetName(this.data.currentPreset);
    const events = timed.map((r) => {
      // 下一条的开始就是本条的结束；最后一条或时间撞在同一分钟时，默认给 30 分钟
      const next = timed.filter((x) => x.min > r.min)[0];
      const endMin = next ? next.min : Math.min(1439, r.min + 30);
      const safe = endMin <= r.min ? Math.min(1439, r.min + 30) : endMin;
      return {
        title: r.time + ' ' + r.text,
        start: date + ' ' + r.time,
        end: date + ' ' + pad(Math.floor(safe / 60)) + ':' + pad(safe % 60),
        desc: '藏宝侠活动流程 · ' + preset + ' · ' + date,
        allDay: false
      };
    });
    if (this.data.calBusy) return;
    const self = this;
    this.setData({ calBusy: true });
    wx.showLoading({ title: '写入日历…', mask: true });
    calendar.addMany(events, function (err, r) {
      wx.hideLoading();
      self.setData({ calBusy: false });
      if (err === 'nosupport') {
        const text = events.map((ev) => calendar.describe(ev)).join('\n');
        wx.setClipboardData({
          data: text,
          success: () => wx.showModal({ title: '已复制流程文本', content: '当前微信版本不支持直接写入日历，流程内容已复制，可在系统日历里粘贴添加。', showCancel: false }),
          fail: () => wx.showToast({ title: '当前微信不支持写入日历', icon: 'none' })
        });
        return;
      }
      if (err) { wx.showToast({ title: err, icon: 'none' }); return; }
      const tail = r.fail ? '，' + r.fail + ' 条失败' : '';
      if (!r.ok) { wx.showToast({ title: '没有条目写入成功' + tail, icon: 'none' }); return; }
      try { wx.vibrateShort({ type: 'light' }); } catch (e) { wx.vibrateShort(); }
      wx.showToast({ title: '已写入 ' + r.ok + ' 条日程' + tail, icon: 'none', duration: 2200 });
    });
  },

  // 时段分布：按小时分桶统计事项数，得到“哪里挤 / 哪里空 / 时间有没有回跳”
  analyze() {
    const rows = this.data.rows;
    let marked = 0;
    const pts = rows.map((r) => ({ time: String(r.time || '').trim(), text: String(r.text || '').trim(), min: toMin(r.time) }));
    pts.forEach((r) => { if (r.min >= 0) marked++; });
    if (marked < 2) {
      this.setData({ hero: null, hours: [], busyNote: marked ? '至少两个带时间的条目才能出分布图。' : '填上时间（HH:MM）后自动出现时段分布图。' });
      return;
    }
    const timed = pts.filter((r) => r.min >= 0);
    // 时间回跳：条目顶序里出现比上一行更早的时间，流程表会讲不清先后
    let back = 0;
    for (let i = 1; i < timed.length; i++) { if (timed[i].min < timed[i - 1].min) back++; }
    const sorted = timed.slice().sort((a, b) => a.min - b.min);
    const firstHour = Math.floor(sorted[0].min / 60);
    const lastHour = Math.floor(sorted[sorted.length - 1].min / 60);
    const buckets = [];
    for (let h = firstHour; h <= lastHour; h++) buckets.push({ h, n: 0 });
    timed.forEach((r) => { buckets[Math.floor(r.min / 60) - firstHour].n++; });
    const max = Math.max.apply(null, buckets.map((b) => b.n));
    const idle = buckets.filter((b) => b.n === 0).length;
    const hours = buckets.map((b) => ({
      label: pad(b.h) + ':00',
      n: b.n,
      pct: max ? Math.round(b.n / max * 100) : 0,
      level: b.n >= 3 ? '挤' : (b.n === 2 ? '中' : (b.n === 1 ? '松' : '空'))
    }));
    const span = sorted[sorted.length - 1].min - sorted[0].min;
    const busiest = buckets.filter((b) => b.n === max)[0];
    const hero = {
      big: spanText(span),
      label: '共 ' + marked + ' 项 · 最忙 ' + pad(busiest.h) + ':00–' + pad(busiest.h) + ':59（' + max + ' 项）',
      state: back ? 'late' : (idle ? 'warn' : 'run')
    };
    let note = '';
    if (back) note = '有 ' + back + ' 处时间比上一行更早，按从上到下越晚排会更好读。';
    else if (idle) note = '中间空了 ' + idle + ' 个整点时段，要么拉紧流程，要么给这几小时安排自由环节。';
    else note = '每个时段都有安排，节奏不算松，执行时记得给过渡留 5–10 分钟。';
    this.setData({ hero, hours, busyNote: note });
  },

  // 生成纯文本：时间 + 事项，按行输出
  buildText() {
    return this.data.rows
      .filter((r) => r.time || r.text)
      .map((r) => (r.time ? r.time + '  ' : '') + r.text)
      .join(NL);
  },
  copyText() {
    const text = this.buildText();
    if (!text) { wx.showToast({ title: '没有内容可复制', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copied');
  }
});
