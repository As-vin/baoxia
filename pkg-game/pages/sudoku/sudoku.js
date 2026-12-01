// 数独：程序生成一张有唯一解的完整终盘，按难度挖空给出题面；填数并高亮冲突，全对即胜。
// 智能操作：选中格高亮同行/列/宫与相同数字；键盘显示每数字剩余（归零置灰）；填对自动跳下一空格；
// 撤销历史栈最多 30 步；笔/擦便签模式记候选；填错红闪抖动，胜利全盘波浪 pop。纯本机，不联网。
const storage = require('../../../utils/storage');

const TOOL_ID = 'sudoku';
const DIFFS = [
  { key: 'easy', name: '简单', holes: 39 },
  { key: 'medium', name: '中等', holes: 47 },
  { key: 'hard', name: '困难', holes: 54 }
];
const HIST_MAX = 30;
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function boxOf(i) { return Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3); }
function rowOf(i) { return Math.floor(i / 9); }
function colOf(i) { return i % 9; }

// 回溯生成完整终盘
function fill(board, pos) {
  if (pos === 81) return true;
  if (board[pos] !== 0) return fill(board, pos + 1);
  const cand = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  for (let k = 0; k < 9; k++) {
    const v = cand[k];
    if (okPlace(board, pos, v)) { board[pos] = v; if (fill(board, pos + 1)) return true; board[pos] = 0; }
  }
  return false;
}
function okPlace(board, pos, v) {
  const r = rowOf(pos), c = colOf(pos), b = boxOf(pos);
  for (let i = 0; i < 9; i++) {
    if (board[r * 9 + i] === v || board[i * 9 + c] === v) return false;
    const br = Math.floor(b / 3) * 3 + Math.floor(i / 3), bc = (b % 3) * 3 + (i % 3);
    if (board[br * 9 + bc] === v) return false;
  }
  return true;
}
// 求解计数（最多 2 个解即可判断唯一性），用于挖空时保证唯一解
function countSolutions(board, limit) {
  let best = -1, cnt = 0;
  for (let i = 0; i < 81; i++) if (board[i] === 0) { best = i; break; }
  if (best === -1) return 1;
  for (let v = 1; v <= 9; v++) {
    if (okPlace(board, best, v)) {
      board[best] = v;
      cnt += countSolutions(board, limit - cnt);
      board[best] = 0;
      if (cnt >= limit) return cnt;
    }
  }
  return cnt;
}

function fmtTime(s) { const m = Math.floor(s / 60); return (m < 10 ? '0' + m : m) + ':' + (s % 60 < 10 ? '0' + (s % 60) : s % 60); }

Page({
  data: {
    isFavorite: false,
    diffs: DIFFS, diff: 'easy',
    cells: [],       // { v, given, sol, conflict, peer, notes, fx, di }
    sel: -1,
    seconds: 0, timeText: '00:00', running: false,
    status: 'play',  // play / win
    leftCount: 0, bestText: '—',
    noteMode: false, // true=笔（写候选） false=常规填数
    numLeft: [],     // [{n, left}] 键盘剩余计数
    boardSize: 0     // 盘面边长（px）：layoutFit 实测舞台区后取宽高较小者，单屏铺满
  },

  onLoad() { this._hist = []; this._timers = []; this.refreshFavorite(); this.newGame('easy'); },
  onShow() { this.refreshFavorite(); },
  onHide() { this.stopTimer(); },
  onUnload() { this.stopTimer(); (this._timers || []).forEach((t) => clearTimeout(t)); },

  later(fn, ms) { this._timers.push(setTimeout(fn, ms)); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  refreshBest() {
    const c = storage.getToolCache(TOOL_ID) || {};
    const b = c['best_' + this.data.diff];
    this.setData({ bestText: b ? fmtTime(b) : '—' });
  },

  setDiff(e) { this.newGame(e.currentTarget.dataset.diff); },
  toggleNote() { this.setData({ noteMode: !this.data.noteMode }); },

  newGame(diff) {
    this.stopTimer();
    this._hist = [];
    this._winning = false;
    wx.showLoading({ title: '生成题面…', mask: true });
    setTimeout(() => {
      const cfg = DIFFS.filter((d) => d.key === diff)[0];
      const sol = new Array(81).fill(0);
      fill(sol, 0);
      const puzzle = sol.slice();
      // 随机顺序挖空，每挖一格校验唯一解，非唯一则回补该格
      const order = shuffle(Array.from({ length: 81 }, (_, i) => i));
      let holes = 0;
      for (let k = 0; k < order.length && holes < cfg.holes; k++) {
        const idx = order[k];
        const backup = puzzle[idx];
        puzzle[idx] = 0;
        const probe = puzzle.slice();
        if (countSolutions(probe, 2) === 1) holes++;
        else puzzle[idx] = backup;
      }
      const cells = puzzle.map((v, i) => ({
        v, given: v !== 0, sol: sol[i], conflict: false, peer: false, notes: [], fx: '',
        di: ((i % 9) + rowOf(i) * 3) * 0.035 // 胜利波浪 pop 的行内错峰
      }));
      wx.hideLoading();
      this.setData({
        diff, cells, sel: -1, seconds: 0, timeText: '00:00', running: false, status: 'play',
        leftCount: cells.filter((c) => c.v === 0).length, noteMode: false
      }, () => this.layoutFit());
      this.calcLeft();
      this.refreshBest();
    }, 30);
  },

  // 单屏布局：.stage flex:1 已自动扣除 header+panel+fit-zone，
  // 所以盘面边长 = min(stage.width, stage.height)，无需再扣控件高度
  layoutFit() {
    wx.createSelectorQuery().select('.stage').boundingClientRect((rect) => {
      if (!rect || !rect.width) return;
      const size = Math.floor(Math.min(rect.width, rect.height));
      if (size === this.data.boardSize) return;
      this.setData({ boardSize: size });
    }).exec();
  },

  select(e) {
    const sel = e.currentTarget.dataset.index;
    const cells = this.data.cells;
    this.markPeers(cells, sel);
    this.setData({ cells, sel });
  },

  // 选中格的同行/列/宫 peer 标记（相同数字高亮由 wxml 按值判断）
  markPeers(cells, sel) {
    if (sel < 0) { cells.forEach((c) => { c.peer = false; }); return; }
    const r = rowOf(sel), c2 = colOf(sel), b = boxOf(sel);
    cells.forEach((c, i) => {
      c.peer = i !== sel && (rowOf(i) === r || colOf(i) === c2 || boxOf(i) === b);
    });
  },

  // 数字键盘剩余计数：9 - 盘面已出现次数
  calcLeft() {
    const cnt = new Array(10).fill(0);
    this.data.cells.forEach((c) => { if (c.v) cnt[c.v]++; });
    const numLeft = [];
    for (let n = 1; n <= 9; n++) numLeft.push({ n, left: 9 - cnt[n] });
    this.setData({ numLeft });
  },

  pushHist(idx) {
    const c = this.data.cells[idx];
    this._hist.push({ i: idx, v: c.v, notes: c.notes.slice() });
    if (this._hist.length > HIST_MAX) this._hist.shift();
  },

  undo() {
    if (this.data.status !== 'play') return;
    const h = this._hist.pop();
    if (!h) { wx.showToast({ title: '没有可撤销的操作', icon: 'none' }); return; }
    const cells = this.data.cells;
    cells[h.i].v = h.v; cells[h.i].notes = h.notes;
    this.markConflict(cells);
    this.setData({ cells, sel: h.i, leftCount: cells.filter((c) => c.v === 0).length });
    this.calcLeft();
  },

  // 键盘点按：便签模式写/擦候选，常规模式填数并自动跳下一空格
  input(e) {
    const sel = this.data.sel;
    if (sel < 0 || this.data.status !== 'play') return;
    const cells = this.data.cells;
    if (cells[sel].given) return;
    const v = parseInt(e.currentTarget.dataset.n, 10);
    if (this.data.noteMode) {
      const pos = cells[sel].notes.indexOf(v);
      if (v === 0) cells[sel].notes = [];
      else if (pos >= 0) cells[sel].notes.splice(pos, 1);
      else { cells[sel].notes.push(v); cells[sel].notes.sort(); }
      this.pushHist(sel);
      this.setData({ ['cells[' + sel + '].notes']: cells[sel].notes });
      try { wx.vibrateShort({ type: 'light' }); } catch (err) {}
      return;
    }
    if (cells[sel].v === v) return;
    this.pushHist(sel);
    cells[sel].v = v;
    if (v) cells[sel].notes = []; // 正式填入自动清该格候选，擦除保留
    if (v && !this.data.running) this.startTimer();
    this.markConflict(cells);
    const left = cells.filter((c) => c.v === 0).length;
    const patch = { cells, leftCount: left };
    if (v && cells[sel].conflict) {
      // 与同行/列/宫已有数字撞车：该格红闪抖动
      cells[sel].fx = 'sc-shake';
      this.setData(patch);
      this.calcLeft();
      try { wx.vibrateShort({ type: 'light' }); } catch (err) {}
      this.later(() => { const p = {}; p['cells[' + sel + '].fx'] = ''; this.setData(p); }, 450);
    } else {
      // 填对（无冲突）自动跳到下一个空格，连续操作不用反复选格
      if (v) patch.sel = this.nextEmpty(sel);
      this.setData(patch);
      if (patch.sel >= 0) { const c2 = this.data.cells; this.markPeers(c2, patch.sel); this.setData({ cells: c2 }); }
      this.calcLeft();
    }
    if (!left) this.checkWin(cells);
  },
  erase() {
    const sel = this.data.sel;
    if (sel < 0 || this.data.status !== 'play') return;
    const cells = this.data.cells;
    if (cells[sel].given) return;
    this.pushHist(sel);
    if (this.data.noteMode) cells[sel].notes = [];
    else cells[sel].v = 0;
    this.markConflict(cells);
    this.setData({ cells, leftCount: cells.filter((c) => c.v === 0).length });
    this.calcLeft();
  },

  nextEmpty(from) {
    const cells = this.data.cells;
    for (let k = 1; k <= 81; k++) {
      const i = (from + k) % 81;
      if (!cells[i].given && cells[i].v === 0) return i;
    }
    return from;
  },

  // 标记所有与同行/列/宫重复的已填格为冲突
  markConflict(cells) {
    for (let i = 0; i < 81; i++) cells[i].conflict = false;
    for (let i = 0; i < 81; i++) {
      const v = cells[i].v; if (!v) continue;
      const r = rowOf(i), c = colOf(i), b = boxOf(i);
      for (let j = 0; j < 9; j++) {
        const rr = cells[r * 9 + j], cc = cells[j * 9 + c];
        if (rr.v === v && j !== c) rr.conflict = true;
        if (cc.v === v && j !== r) cc.conflict = true;
      }
      const br = Math.floor(b / 3) * 3, bc = (b % 3) * 3;
      for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) {
        const t = cells[(br + x) * 9 + bc + y], idx = (br + x) * 9 + bc + y;
        if (t.v === v && idx !== i) t.conflict = true;
      }
    }
  },

  // 胜利：全盘按行波浪 pop，0.9s 后落结算面板
  checkWin(cells) {
    if (this._winning) return;
    for (let i = 0; i < 81; i++) if (cells[i].v !== cells[i].sol) { wx.showToast({ title: '还有错误，继续加油', icon: 'none' }); return; }
    this._winning = true;
    cells.forEach((c) => { c.fx = 'sc-wave'; c.peer = false; });
    this.setData({ cells, sel: -1 });
    this.stopTimer();
    try { wx.vibrateShort({ type: 'heavy' }); } catch (e) {}
    // 先让全盘波浪播完，再落结算面板
    this.later(() => {
      this.setData({ status: 'win' });
      const c = storage.getToolCache(TOOL_ID) || {};
      const key = 'best_' + this.data.diff;
      if (!c[key] || this.data.seconds < c[key]) { c[key] = this.data.seconds; storage.setToolCache(TOOL_ID, c); }
      this.refreshBest();
    }, 900);
  },

  hint() {
    const sel = this.data.sel;
    if (sel < 0) { wx.showToast({ title: '先选一个空格', icon: 'none' }); return; }
    const cells = this.data.cells;
    if (cells[sel].given) return;
    this.pushHist(sel);
    cells[sel].v = cells[sel].sol;
    cells[sel].notes = [];
    this.markConflict(cells);
    const left = cells.filter((c) => c.v === 0).length;
    const nx = this.nextEmpty(sel);
    this.markPeers(cells, left ? nx : -1);
    this.setData({ cells, leftCount: left, sel: left ? nx : sel });
    this.calcLeft();
    if (!left) this.checkWin(cells);
  },
  reveal() {
    const self = this;
    wx.showModal({
      title: '看完整答案？', content: '将直接填满终盘，本局不再计时。',
      success(r) {
        if (!r.confirm) return;
        self.stopTimer();
        const cells = self.data.cells.map((c) => ({ v: c.sol, given: true, sol: c.sol, conflict: false, peer: false, notes: [], fx: '', di: c.di }));
        self.setData({ cells, sel: -1, leftCount: 0, status: 'win', running: false });
      }
    });
  },
  check() {
    const cells = this.data.cells;
    this.markConflict(cells);
    let wrong = 0;
    cells.forEach((c) => { if (c.v && c.v !== c.sol) wrong++; });
    this.setData({ cells });
    wx.showToast({ title: wrong ? ('发现 ' + wrong + ' 处错误') : (cells.some((c) => !c.v) ? '目前所填都正确' : '全部正确！'), icon: 'none' });
  },

  startTimer() {
    this._timer = setInterval(() => { const s = this.data.seconds + 1; this.setData({ seconds: s, timeText: fmtTime(s) }); }, 1000);
    this.setData({ running: true });
  },
  stopTimer() { if (this._timer) { clearInterval(this._timer); this._timer = null; this.setData({ running: false }); } }
});
