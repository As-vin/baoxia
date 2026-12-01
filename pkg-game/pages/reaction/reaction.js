// 反应速度测试：三种玩法，成绩与玩法区分开——「我的成绩」是独立集合视图。
// 1) 简单反应：红转绿瞬间点击测毫秒，结果与历史最佳对比并标记新纪录，等待窗口随机 1~3.5 秒；
// 2) 找不同：同字格混入一个形近字，简单/正常/困难 = 3×3/4×4/5×5，五关连测记总用时；
// 3) 舒尔特方格：简单 3×3、正常 4×4 连续数字按序点；困难 5×5 从 1~50 随机抽 25 个数按升序点（不连续）。
// 记录按玩法（及难度）分开保存：最佳/平均/次数 + 最近 8 次条形，全部本机存储、不联网。
const storage = require('../../../utils/storage');

const TOOL_ID = 'reaction';
const DIFFS = [
  { key: 'easy', name: '简单' },
  { key: 'mid', name: '正常' },
  { key: 'hard', name: '困难' }
];
const SIMPLE_GRADE = [
  { max: 200, tag: '闪电反应', color: '#2E7D5B' },
  { max: 280, tag: '相当敏捷', color: '#2E5478' },
  { max: 380, tag: '正常水平', color: '#8C6B1F' },
  { max: 500, tag: '稍慢一点', color: '#B45309' },
  { max: Infinity, tag: '再试一次', color: '#B4453A' }
];
// 形近字对：每对取其一做满屏底字，另一颗混入
const LOOKALIKE = [
  ['己', '已'], ['日', '曰'], ['未', '末'], ['人', '入'], ['干', '于'],
  ['天', '夫'], ['甲', '由'], ['由', '申'], ['白', '自'], ['木', '本'],
  ['米', '来'], ['勾', '句'], ['士', '土'], ['玉', '王'], ['少', '小'],
  ['月', '用'], ['目', '且'], ['候', '侯'], ['拆', '折'], ['分', '今']
];
// 找不同难度：边长 / 关数 / 总秒数评级
const FIND_CONF = {
  easy: { size: 3, rounds: 5, grade: [
    { max: 4, tag: '火眼金睛', color: '#2E7D5B' }, { max: 7, tag: '相当敏捷', color: '#2E5478' },
    { max: 11, tag: '正常水平', color: '#8C6B1F' }, { max: Infinity, tag: '再快一点', color: '#B45309' }] },
  mid: { size: 4, rounds: 5, grade: [
    { max: 8, tag: '火眼金睛', color: '#2E7D5B' }, { max: 13, tag: '相当敏捷', color: '#2E5478' },
    { max: 20, tag: '正常水平', color: '#8C6B1F' }, { max: Infinity, tag: '再快一点', color: '#B45309' }] },
  hard: { size: 5, rounds: 5, grade: [
    { max: 14, tag: '火眼金睛', color: '#2E7D5B' }, { max: 22, tag: '相当敏捷', color: '#2E5478' },
    { max: 32, tag: '正常水平', color: '#8C6B1F' }, { max: Infinity, tag: '再快一点', color: '#B45309' }] }
};
// 舒尔特难度：边长 / 秒数评级；hard 为 1~50 抽 25 个非连续数字
const SC_CONF = {
  easy: { size: 3, grade: [
    { max: 6, tag: '眼手如风', color: '#2E7D5B' }, { max: 10, tag: '相当流畅', color: '#2E5478' },
    { max: 15, tag: '正常水平', color: '#8C6B1F' }, { max: Infinity, tag: '再快一点', color: '#B45309' }] },
  mid: { size: 4, grade: [
    { max: 16, tag: '眼手如风', color: '#2E7D5B' }, { max: 26, tag: '相当流畅', color: '#2E5478' },
    { max: 40, tag: '正常水平', color: '#8C6B1F' }, { max: Infinity, tag: '再快一点', color: '#B45309' }] },
  hard: { size: 5, sparse: true, grade: [
    { max: 35, tag: '眼手如风', color: '#2E7D5B' }, { max: 50, tag: '相当流畅', color: '#2E5478' },
    { max: 75, tag: '正常水平', color: '#8C6B1F' }, { max: Infinity, tag: '再快一点', color: '#B45309' }] }
};
const MAX_RECORDS = 50;    // 每玩法（每难度）最多留档条数

function gradeOf(list, v) { for (let i = 0; i < list.length; i++) { if (v <= list[i].max) return list[i]; } }
function shuffle(arr) {
  for (let k = arr.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); const t = arr[k]; arr[k] = arr[j]; arr[j] = t; }
  return arr;
}

Page({
  data: {
    isFavorite: false,
    view: 'mode',            // mode 玩法入口卡片 / play 测试页 / stats 成绩集合（三块不混排）
    mode: 'simple',          // simple / find / schulte
    modeName: '简单反应',
    diffs: DIFFS,
    findDiff: 'mid', scDiff: 'mid',
    // 简单反应
    phase: 'idle',           // idle / waiting / ready / early / done
    padText: '点击开始测试',
    last: 0, gradeTag: null, newRecord: false, deltaText: '',
    // 找不同
    findPhase: 'idle',       // idle / run / done
    findRound: 0, findTotal: 5, findSize: 4, findCells: [], findErr: 0,
    // 舒尔特
    scPhase: 'idle',         // idle / run / done
    scSize: 4, scCells: [], scNext: 1, scTotal: 16, scErr: 0,
    // 成绩集合视图
    statCards: []
  },

  onLoad() {
    this.refreshFavorite();
    const c = storage.getToolCache(TOOL_ID) || {};
    // 旧版缓存 times 是纯数组（只有简单反应），迁移到新结构
    if (Array.isArray(c.times)) this._data = { simple: c.times.slice(), find: [], schulte: [] };
    else this._data = { simple: (c.times && c.times.simple) || [], find: (c.times && c.times.find) || [], schulte: (c.times && c.times.schulte) || [] };
    if (c.diffs) this.setData({ findDiff: c.diffs.find || 'mid', scDiff: c.diffs.schulte || 'mid' });
  },
  onShow() { this.refreshFavorite(); },
  onHide() { this.abortAll(); },
  onUnload() { this.abortAll(); },

  persist() { storage.setToolCache(TOOL_ID, { times: this._data, diffs: { find: this.data.findDiff, schulte: this.data.scDiff } }); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  // 入口卡片选玩法（仿谁是卧底模式选择）；旧 seg 的 setMode 保留兼容
  selectMode(e) {
    this.setMode(e);
  },
  setMode(e) {
    const MODE_NAMES = { simple: '简单反应', find: '找不同', schulte: '舒尔特方格' };
    this.abortAll();
    this.setData({ mode: e.currentTarget.dataset.mode, modeName: MODE_NAMES[e.currentTarget.dataset.mode], view: 'play' });
  },
  backToMode() { this.abortAll(); this.setData({ view: 'mode' }); },
  // 成绩集合入口：切视图时现算三张卡（玩法页不再常驻统计）
  openStats() {
    this.abortAll();
    this.setData({ view: 'stats', statCards: this.buildStatCards() });
  },
  backToPlay() { this.setData({ view: 'play' }); },

  clearTimer() { if (this._t) { clearTimeout(this._t); this._t = null; } },
  abortAll() {
    this.clearTimer();
    if (this.data.phase === 'waiting' || this.data.phase === 'ready') this.setData({ phase: 'idle', padText: '点击继续测试' });
    if (this.data.findPhase === 'run') this.setData({ findPhase: 'idle' });
    if (this.data.scPhase === 'run') this.setData({ scPhase: 'idle' });
  },

  // 难度切换：作废进行中的回合，成绩按难度分开统计
  setDiff(e) {
    const k = e.currentTarget.dataset.k, d = e.currentTarget.dataset.d;
    if (!FIND_CONF[d] && !SC_CONF[d]) return;
    this.abortAll();
    if (k === 'find') this.setData({ findDiff: d });
    else this.setData({ scDiff: d });
    this.persist();
    if (this.data.view === 'stats') this.setData({ statCards: this.buildStatCards() });
  },

  // ===== 统计：按玩法（及难度）取记录，算最佳/平均/次数/最近 8 次条形 =====
  calcStats(mode, diff) {
    const rawAll = this._data[mode] || [];
    const raw = diff ? rawAll.filter((r) => (r && typeof r === 'object') ? ((r.d || 'mid') === diff) : mode === 'simple') : rawAll;
    const vals = raw.map((r) => (typeof r === 'object' ? r.s : r));
    let best = 0, sum = 0;
    vals.forEach((v) => { sum += v; if (!best || v < best) best = v; });
    const recent = vals.slice(-8);
    const maxV = recent.length ? Math.max.apply(null, recent) : 1;
    const bars = recent.map((v) => ({ h: Math.max(8, Math.round(v / maxV * 100)), v }));
    return {
      best, avg: vals.length ? (mode === 'simple' ? Math.round(sum / vals.length) : Math.round(sum / vals.length * 10) / 10) : 0,
      count: vals.length, unit: mode === 'simple' ? 'ms' : 's', bars
    };
  },
  buildStatCards() {
    const mk = (mode, name, diffKey, diffName) => {
      const st = this.calcStats(mode, diffKey);
      st.mode = mode; st.name = name;
      st.diffText = diffKey ? ('难度：' + diffName) : '';
      return st;
    };
    const dn = {}; DIFFS.forEach((x) => { dn[x.key] = x.name; });
    return [
      mk('simple', '简单反应', null, ''),
      mk('find', '找不同', this.data.findDiff, dn[this.data.findDiff]),
      mk('schulte', '舒尔特方格', this.data.scDiff, dn[this.data.scDiff])
    ];
  },

  // ===== 玩法一：简单反应（结果与最佳对比，新纪录标记） =====
  tapPad() {
    const p = this.data.phase;
    if (p === 'idle' || p === 'done' || p === 'early') { this.begin(); return; }
    if (p === 'waiting') {
      this.clearTimer();
      this.setData({ phase: 'early', padText: '太早了！等变绿再点' });
      try { wx.vibrateShort({ type: 'light' }); } catch (e) {}
      return;
    }
    if (p === 'ready') this.finish();
  },
  begin() {
    this.clearTimer();
    this.setData({ phase: 'waiting', padText: '等待变绿…' });
    // 等待窗口 1.0 ~ 3.5 秒随机，防预判
    const delay = 1000 + Math.floor(Math.random() * 2500);
    this._t = setTimeout(() => {
      this._t = null;
      this._go = Date.now();
      this.setData({ phase: 'ready', padText: '点！' });
    }, delay);
  },
  finish() {
    const ms = Date.now() - this._go;
    const list = this._data.simple;
    let prevBest = 0;
    list.forEach((v) => { if (!prevBest || v < prevBest) prevBest = v; });
    const newRecord = !prevBest || ms < prevBest;
    list.push(ms);
    if (list.length > MAX_RECORDS) list.splice(0, list.length - MAX_RECORDS);
    this.persist();
    let deltaText = '';
    if (prevBest && newRecord) deltaText = '新最佳！比原纪录快 ' + (prevBest - ms) + ' ms';
    else if (prevBest) deltaText = '比最佳慢 ' + (ms - prevBest) + ' ms';
    this.setData({ phase: 'done', last: ms, gradeTag: gradeOf(SIMPLE_GRADE, ms), newRecord, deltaText });
    try { wx.vibrateShort({ type: 'medium' }); } catch (e) {}
  },

  // ===== 玩法二：找不同（难度定边长，五关连测记总秒数） =====
  findStart() {
    const conf = FIND_CONF[this.data.findDiff];
    this._findConf = conf;
    this._findT0 = Date.now();
    this._findRound = 0;
    this.setData({ findPhase: 'run', findErr: 0, findTotal: conf.rounds, findSize: conf.size });
    this.findNext();
  },
  findNext() {
    const conf = this._findConf;
    const round = this._findRound + 1;
    this._findRound = round;
    const size = conf.size;
    const pair = LOOKALIKE[Math.floor(Math.random() * LOOKALIKE.length)];
    const swap = Math.random() < 0.5;
    const base = swap ? pair[1] : pair[0];
    const odd = swap ? pair[0] : pair[1];
    const n = size * size;
    const oddIdx = Math.floor(Math.random() * n);
    const cells = [];
    for (let i = 0; i < n; i++) cells.push({ ch: i === oddIdx ? odd : base, odd: i === oddIdx, fx: '' });
    this.setData({ findRound: round, findCells: cells });
  },
  findTap(e) {
    if (this.data.findPhase !== 'run') return;
    const idx = e.currentTarget.dataset.index;
    const cells = this.data.findCells;
    if (cells[idx].done) return;
    if (cells[idx].odd) {
      cells[idx].done = true;
      this.setData({ ['findCells[' + idx + '].done']: true });
      try { wx.vibrateShort({ type: 'light' }); } catch (err) {}
      if (this._findRound >= this._findConf.rounds) {
        const sec = Math.max(1, Math.round((Date.now() - this._findT0) / 1000));
        const list = this._data.find;
        list.push({ s: sec, e: this.data.findErr, d: this.data.findDiff });
        if (list.length > MAX_RECORDS) list.splice(0, list.length - MAX_RECORDS);
        this.persist();
        this.setData({ findPhase: 'done', findSec: sec, findGrade: gradeOf(this._findConf.grade, sec) });
      } else this.findNext();
    } else {
      // 点错：错点 +1，该格抖动提示但不结束
      this.setData({ findErr: this.data.findErr + 1, ['findCells[' + idx + '].fx']: 'wrong' });
      try { wx.vibrateShort({ type: 'heavy' }); } catch (err) {}
      this._t = setTimeout(() => { this.setData({ ['findCells[' + idx + '].fx']: '' }); }, 400);
    }
  },

  // ===== 玩法三：舒尔特方格（难度定边长；困难抽 25 个非连续数字按升序点） =====
  scStart() {
    const conf = SC_CONF[this.data.scDiff];
    const n = conf.size * conf.size;
    let seq;
    if (conf.sparse) {
      const pool = [];
      for (let i = 1; i <= 50; i++) pool.push(i);
      seq = shuffle(pool).slice(0, n);
      seq.sort((a, b) => a - b);          // 目标顺序：升序但不连续
    } else {
      seq = [];
      for (let i = 1; i <= n; i++) seq.push(i);
    }
    this._scSeq = seq;
    this._scIdx = 0;
    this._scT0 = Date.now();
    const cells = shuffle(seq.slice()).map((v) => ({ v, done: false, fx: '' }));
    this.setData({ scPhase: 'run', scSize: conf.size, scCells: cells, scNext: seq[0], scTotal: n, scErr: 0 });
  },
  scTap(e) {
    if (this.data.scPhase !== 'run') return;
    const idx = e.currentTarget.dataset.index;
    const c = this.data.scCells[idx];
    if (c.done) return;
    if (c.v === this._scSeq[this._scIdx]) {
      const patch = {};
      patch['scCells[' + idx + '].done'] = true;
      patch['scCells[' + idx + '].fx'] = 'ok';
      this._scIdx++;
      patch.scNext = this._scSeq[this._scIdx];
      this.setData(patch);
      try { wx.vibrateShort({ type: 'light' }); } catch (err) {}
      if (this._scIdx >= this._scSeq.length) {
        const sec = Math.max(1, Math.round((Date.now() - this._scT0) / 1000));
        const conf = SC_CONF[this.data.scDiff];
        const list = this._data.schulte;
        list.push({ s: sec, e: this.data.scErr, d: this.data.scDiff });
        if (list.length > MAX_RECORDS) list.splice(0, list.length - MAX_RECORDS);
        this.persist();
        this.setData({ scPhase: 'done', scSec: sec, scGrade: gradeOf(conf.grade, sec) });
      }
    } else {
      this.setData({ scErr: this.data.scErr + 1, ['scCells[' + idx + '].fx']: 'wrong' });
      try { wx.vibrateShort({ type: 'heavy' }); } catch (err) {}
      this._t = setTimeout(() => { this.setData({ ['scCells[' + idx + '].fx']: '' }); }, 400);
    }
  },

  // 清空某玩法全部难度记录（在成绩集合视图内操作）
  reset(e) {
    const self = this;
    const mode = e.currentTarget.dataset.mode;
    const names = { simple: '简单反应', find: '找不同', schulte: '舒尔特方格' };
    wx.showModal({
      title: '清空成绩记录？', content: '将删除「' + names[mode] + '」在本机的全部记录（含各难度）。',
      success(r) {
        if (!r.confirm) return;
        self._data[mode] = [];
        self.persist();
        self.setData({ phase: 'idle', padText: '点击开始测试', last: 0, gradeTag: null, deltaText: '', newRecord: false, findPhase: 'idle', scPhase: 'idle' });
        self.setData({ statCards: self.buildStatCards() });
      }
    });
  }
});
