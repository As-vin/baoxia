// 扫雷：翻开格子避开地雷，数字提示周围 8 格雷数；四档棋盘（9×9 两档 / 12 / 16）+ 盲扫档
// （仅部分格带数字提示，需找规律）。点按=挖开、长按=插旗（无模式按钮），已翻数字格双击和棋。
// 洪水展开按波次分批揭开，踩雷爆点扩散、余雷错峰翻开，胜利逐雷插旗动画。
const storage = require('../../../utils/storage');

const TOOL_ID = 'mines';
const LEVELS = [
  { key: 'easy', name: '初级', size: 9, mines: 10 },
  { key: 'mid', name: '中级', size: 9, mines: 15 },
  { key: 'blind', name: '盲扫', size: 9, mines: 10, blind: true },
  { key: 'big', name: '十二', size: 12, mines: 30 },
  { key: 'max', name: '十六', size: 16, mines: 40 }
];
const WAVE_MS = 30;          // 波浪揭开每波间隔
const CHORD_MS = 350;        // 双击和棋判定窗口
const BLIND_HINT = 0.45;     // 盲扫档：翻开格带数字提示的比例

function nbOf(idx, size) {
  const r = Math.floor(idx / size), c = idx % size, out = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (dr === 0 && dc === 0) continue;
    const nr = r + dr, nc = c + dc;
    if (nr >= 0 && nr < size && nc >= 0 && nc < size) out.push(nr * size + nc);
  }
  return out;
}
function fmtTime(s) { const m = Math.floor(s / 60); return (m < 10 ? '0' + m : m) + ':' + (s % 60 < 10 ? '0' + (s % 60) : s % 60); }

Page({
  data: {
    isFavorite: false,
    levels: LEVELS, level: 'easy', size: 9, mineTotal: 10, blind: false,
    cells: [], revealed: 0, flagCount: 0, safeLeft: 71,
    seconds: 0, timeText: '00:00', running: false,
    status: 'play', // play / win / lose
    first: true, busy: false
  },

  onLoad() { this._timers = []; this.refreshFavorite(); this.newGame('easy'); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this.stopTimer(); this.clearTimers(); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  later(fn, ms) { this._timers.push(setTimeout(fn, ms)); },
  clearTimers() { (this._timers || []).forEach((t) => clearTimeout(t)); this._timers = []; },

  setLevel(e) { this.newGame(e.currentTarget.dataset.level); },

  newGame(level) {
    this.stopTimer(); this.clearTimers();
    const cfg = LEVELS.filter((l) => l.key === level)[0];
    const cells = [];
    for (let i = 0; i < cfg.size * cfg.size; i++) cells.push({ mine: false, adj: 0, hint: false, up: false, flag: false, fx: '' });
    this._lastTap = null;
    this.setData({
      level, size: cfg.size, mineTotal: cfg.mines, blind: !!cfg.blind, cells, revealed: 0, flagCount: 0,
      safeLeft: cfg.size * cfg.size - cfg.mines, seconds: 0, timeText: '00:00',
      running: false, status: 'play', first: true, busy: false
    });
  },

  // 首次点击后布雷：避开被点格及其邻居，保证第一下不踩雷且能开出一片；
  // 盲扫档同步抽签决定哪些翻开格带数字提示（规律可找：提示密度低≠安全）
  plant(firstIdx, count) {
    const size = this.data.size, cells = this.data.cells;
    const banned = {}; banned[firstIdx] = 1; nbOf(firstIdx, size).forEach((n) => { banned[n] = 1; });
    let placed = 0;
    while (placed < count) {
      const idx = Math.floor(Math.random() * cells.length);
      if (cells[idx].mine || banned[idx]) continue;
      cells[idx].mine = true; placed++;
    }
    for (let i = 0; i < cells.length; i++) {
      let a = 0; nbOf(i, size).forEach((n) => { if (cells[n].mine) a++; });
      cells[i].adj = a;
      cells[i].hint = Math.random() < BLIND_HINT;
    }
    return cells;
  },

  // 统一入口：点按=挖开，已翻数字格双击和棋；长按=插旗（长按后紧跟的 tap 用时间戳判重丢弃）
  onCell(e) {
    if (this.data.status !== 'play' || this.data.busy) return;
    if (Date.now() - (this._lpAt || 0) < 600) return;
    const idx = e.currentTarget.dataset.index;
    const c = this.data.cells[idx];
    if (c.flag) return;
    if (c.up) { this.tryChord(idx); return; }
    this._lastTap = null;
    this.revealAt(idx);
  },
  onCellLong(e) {
    if (this.data.status !== 'play' || this.data.busy) return;
    this._lpAt = Date.now();
    this.toggleFlagAt(e.currentTarget.dataset.index);
  },

  tryChord(idx) {
    if (this.data.blind) return;   // 盲扫档数字不全，和棋无法校验旗数，不启用
    const now = Date.now();
    const last = this._lastTap;
    if (last && last.idx === idx && now - last.t < CHORD_MS) { this._lastTap = null; this.chord(idx); }
    else this._lastTap = { idx, t: now };
  },

  revealAt(idx) {
    let cells = this.data.cells;
    if (this.data.first) {
      cells = this.plant(idx, this.data.mineTotal);
      // 布雷只改了逻辑层对象，视图层副本里 adj/mine/hint 仍是旧值：必须整组 setData 同步，
      // 否则后续按路径只更新 up/fx，翻开的格子永远显不出数字
      this.setData({ first: false, cells });
      this.startTimer();
    }
    if (cells[idx].mine) { this.boom(idx); return; }
    this.floodWaves(idx);
  },

  // 洪水展开分波：0 格向外扩散为一层，每层切成 4~8 格的小波，30ms 一波逐个揭开
  floodWaves(startIdx) {
    const cells = this.data.cells, size = this.data.size;
    const waves = [];
    let layer = [startIdx];
    const seen = {}; seen[startIdx] = 1;
    while (layer.length) {
      const next = [];
      layer.forEach((cur) => {
        const c = cells[cur];
        if (!c.up && !c.mine && !c.flag) {
          waves.push([cur]);
          if (c.adj === 0) {
            nbOf(cur, size).forEach((n) => {
              if (!seen[n] && !cells[n].up && !cells[n].mine && !cells[n].flag) { seen[n] = 1; next.push(n); }
            });
          }
        }
      });
      layer = next;
    }
    // 合并相邻小波，控制在每波 4~8 格
    const merged = [];
    for (let i = 0; i < waves.length; i++) {
      if (i > 0 && merged.length && merged[merged.length - 1].length < 5) Array.prototype.push.apply(merged[merged.length - 1], waves[i]);
      else merged.push(waves[i].slice());
    }
    this.setData({ busy: true });
    let acc = [];
    const step = (k) => {
      if (k >= merged.length) { this.setData({ busy: false }); this.checkWin(); return; }
      const patch = {};
      merged[k].forEach((i) => { patch['cells[' + i + '].up'] = true; patch['cells[' + i + '].fx'] = 'mc-in'; acc.push(i); });
      if (k % 2 === 0) { try { wx.vibrateShort({ type: 'light' }); } catch (e) {} }
      this.setData(patch);
      this.setData({ revealed: this.data.revealed + merged[k].length });
      this.later(() => step(k + 1), WAVE_MS);
    };
    if (merged.length === 1) {
      const patch = {};
      patch['cells[' + startIdx + '].up'] = true; patch['cells[' + startIdx + '].fx'] = 'mc-in';
      this.setData(patch);
      this.setData({ busy: false });
      this.paintNow();
      return;
    }
    step(0);
  },

  // 双击和棋：周围旗数与数字一致时补开其余未翻邻格（踩雷照旧爆），不一致则格子抖动
  chord(idx) {
    const cells = this.data.cells, size = this.data.size;
    const nbs = nbOf(idx, size);
    let flags = 0;
    nbs.forEach((n) => { if (cells[n].flag && !cells[n].up) flags++; });
    if (flags !== cells[idx].adj) {
      const patch = {}; patch['cells[' + idx + '].fx'] = 'mc-shake';
      this.setData(patch);
      this.later(() => { const p = {}; p['cells[' + idx + '].fx'] = ''; this.setData(p); }, 400);
      try { wx.vibrateShort({ type: 'light' }); } catch (e) {}
      return;
    }
    const toOpen = nbs.filter((n) => !cells[n].up && !cells[n].flag);
    if (!toOpen.length) return;
    const boomOn = toOpen.filter((n) => cells[n].mine);
    if (boomOn.length) { this.boom(boomOn[0]); return; }
    this.setData({ busy: true });
    let delay = 0;
    toOpen.forEach((n) => {
      this.later(() => {
        const patch = {}; patch['cells[' + n + '].up'] = true; patch['cells[' + n + '].fx'] = 'mc-in';
        this.setData(patch);
        this.setData({ revealed: this.data.revealed + 1 });
      }, delay);
      delay += 60;
    });
    this.later(() => { this.setData({ busy: false }); this.checkWin(); }, delay + 30);
  },

  toggleFlagAt(idx) {
    if (this.data.first) return;
    const cells = this.data.cells;
    if (cells[idx].up) return;
    const patch = {};
    cells[idx].flag = !cells[idx].flag;
    patch['cells[' + idx + '].flag'] = cells[idx].flag;
    patch['cells[' + idx + '].fx'] = cells[idx].flag ? 'flag-in' : '';
    this.setData(patch);
    let flagCount = 0; cells.forEach((c) => { if (c.flag && !c.up) flagCount++; });
    this.setData({ flagCount });
    try { wx.vibrateShort({ type: 'light' }); } catch (e) {}
  },

  // 踩雷：爆点格扩散动画，其余雷 50ms 一颗错峰翻开，最后落结算
  boom(idx) {
    this.stopTimer(); this.clearTimers();
    const cells = this.data.cells;
    cells.forEach((c) => { c.fx = ''; });
    cells[idx].up = true; cells[idx].fx = 'boom';
    this.setData({ cells, busy: true });
    try { wx.vibrateShort({ type: 'heavy' }); } catch (e) {}
    const mineIdx = [];
    cells.forEach((c, i) => { if (c.mine && i !== idx) mineIdx.push(i); });
    mineIdx.forEach((m, k) => {
      this.later(() => {
        const patch = {}; patch['cells[' + m + '].up'] = true; patch['cells[' + m + '].fx'] = 'mc-dim';
        this.setData(patch);
      }, 350 + k * 50);
    });
    this.later(() => { this.setData({ status: 'lose', busy: false }); }, 350 + mineIdx.length * 50 + 200);
  },

  paintNow() {
    const cells = this.data.cells;
    let revealed = 0; cells.forEach((c) => { if (c.up) revealed++; });
    let flagCount = 0; cells.forEach((c) => { if (c.flag && !c.up) flagCount++; });
    this.setData({ revealed, flagCount });
    if (revealed === this.data.safeLeft) this.win();
  },
  checkWin() { if (this.data.revealed >= this.data.safeLeft && this.data.status === 'play') this.win(); },

  // 胜利：剩余雷逐格错峰插旗，再落结算
  win() {
    this.stopTimer(); this.clearTimers();
    const cells = this.data.cells;
    const mineIdx = [];
    cells.forEach((c, i) => { if (c.mine && !c.flag) mineIdx.push(i); });
    cells.forEach((c) => { if (c.mine) c.flag = true; });
    this.setData({ cells });
    mineIdx.forEach((m, k) => {
      this.later(() => {
        const patch = {}; patch['cells[' + m + '].fx'] = 'flag-in';
        this.setData(patch);
      }, k * 70);
    });
    this.later(() => {
      this.setData({ status: 'win', flagCount: this.data.mineTotal });
      const c = storage.getToolCache(TOOL_ID) || {};
      const key = 'best_' + this.data.level;
      if (!c[key] || this.data.seconds < c[key]) { c[key] = this.data.seconds; storage.setToolCache(TOOL_ID, c); }
      try { wx.vibrateShort({ type: 'heavy' }); } catch (e) {}
    }, mineIdx.length * 70 + 240);
  },

  startTimer() {
    this._timer = setInterval(() => { const s = this.data.seconds + 1; this.setData({ seconds: s, timeText: fmtTime(s) }); }, 1000);
    this.setData({ running: true });
  },
  stopTimer() { if (this._timer) { clearInterval(this._timer); this._timer = null; } }
});
