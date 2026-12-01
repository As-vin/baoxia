// 2048：4×4 棋盘，只靠「在棋盘上滑动」操作（滑动被棋盘捕获，不会带动页面滚动）。
// 棋子是绝对定位模型：每次移动先按原棋子身份算出终点坐标播 130ms 位移动画，
// 动画结束再落定合并（pop 动画）并生成新棋子（appear 动画），看得见运行轨迹。
// 死局判定严格：只要还有空格能滑或存在可对子就不算结束，棋盘全满且四向皆无路才终局；
// 终局弹「本局得分」，关闭后进入本机 Top10 排行榜（逐条上升入场）。纯本机、不联网。
const storage = require('../../../utils/storage');

const TOOL_ID = 'game2048';
const N = 4;
const PAD = 10;          // 棋盘内边距（px，与实测宽度同一坐标系）
const GAP = 8;           // 棋子间距（px）
const SLIDE_MS = 130;    // 位移动画时长，需与 wxss 中 .tile 的 transition 保持一致
const TILE_COLOR = {
  2: ['#F2EFE9', '#776E65'], 4: ['#EDE5D8', '#776E65'], 8: ['#F2B179', '#FFFFFF'],
  16: ['#F59563', '#FFFFFF'], 32: ['#F67C5F', '#FFFFFF'], 64: ['#F65E3B', '#FFFFFF'],
  128: ['#EDCF72', '#FFFFFF'], 256: ['#EDCC61', '#FFFFFF'], 512: ['#EDC850', '#FFFFFF'],
  1024: ['#B5C94E', '#FFFFFF'], 2048: ['#BACB4B', '#FFFFFF']
};
function colorOf(v) { return TILE_COLOR[v] || ['#B5C94E', '#FFFFFF']; }
function fmtDate() { const d = new Date(); return (d.getMonth() + 1) + '月' + d.getDate() + '日'; }
// rpx → px：按 750 设计稿换算，用于从实测高度里扣除 margin/提示行等固定开销
function uniToPx(rpx) {
  let ww = 375;
  try { ww = (wx.getWindowInfo() || wx.getSystemInfoSync()).windowWidth || 375; } catch (e) {}
  return ww * rpx / 750;
}

Page({
  data: {
    isFavorite: false,
    tiles: [],           // 渲染模型 [{id,v,x,y,w,bg,fg,fs,fx}]，wx:key=id 保证位移动画在原有元素上播
    bg: [],              // 16 个空格底位（坐标同 tiles）
    boardH: 0,           // 棋盘高度（px，测宽后保持正方形）
    score: 0, best: 0, newRecord: false,
    started: false,      // 未开局时棋盘中央显示「开始游戏」浮层
    over: false,         // 死局结算弹窗
    dead: false,         // 死局已结算：弹窗关掉后棋盘中央仍显示「再来一局」浮层
    nudge: false,        // 该方向滑不动时棋盘轻微抖动反馈
    screen: 'play',      // play 棋盘 / rank 排行榜
    ranks: []            // [{s,d,me}]
  },

  onLoad() {
    this.refreshFavorite();
    const c = storage.getToolCache(TOOL_ID);
    this.setData({ best: c && c.best ? c.best : 0 });
    // 棋子身份：自增序号 + 网格模型（data 只放渲染快照，逻辑数据挂实例减小 setData 负担）
    this._grid = [[null, null, null, null], [null, null, null, null], [null, null, null, null], [null, null, null, null]];
    this._seq = 0;
    this._lock = false;
    this._ready = false;
  },
  onShow() { this.refreshFavorite(); },
  onReady() { this.measure(); },
  onHide() { this._lock = false; },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  /* ---------- 几何测量：所有坐标用 px，保证位移动画与背景格严丝合缝 ---------- */

  // 棋盘高 = min(页宽, 舞台剩余高)：页面固定单屏，棋盘吃掉 header/分数条/提示行之外的全部空间；
  // 可用高 = 舞台高 - 分数条下方偏移 - 提示行实高 - 上下 margin，全部锚点不依赖棋盘当前高度
  measure() {
    const q = wx.createSelectorQuery();
    q.select('.board').boundingClientRect();
    q.select('.bar').boundingClientRect();
    q.select('.play-tip').boundingClientRect();
    q.select('.play-stage').boundingClientRect();
    q.exec((res) => {
      const rect = res[0], bar = res[1], tip = res[2], stage = res[3];
      if (!rect || !rect.width) return;
      let w = Math.floor(rect.width);
      if (stage && stage.height && bar) {
        const tipH = tip ? tip.height : uniToPx(64);
        const avail = stage.height - (bar.top + bar.height - stage.top) - tipH - uniToPx(48);
        w = Math.min(w, Math.max(240, Math.floor(avail)));
      }
      const cell = (w - PAD * 2 - GAP * (N - 1)) / N;
      this._cell = cell;
      this._ready = true;
      const bg = [];
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        bg.push({ x: PAD + c * (cell + GAP), y: PAD + r * (cell + GAP), w: cell });
      }
      this.setData({ boardH: w, bg });
      this.paint();
    });
  },

  /* ---------- 开局 / 重开 ---------- */

  startGame() {
    if (!this._ready) { this.measure(); return; }
    this._grid = [[null, null, null, null], [null, null, null, null], [null, null, null, null], [null, null, null, null]];
    this._lock = false;
    this._reached = false;
    this._startBest = this.data.best;
    this.addTile(); this.addTile();
    this.setData({ score: 0, started: true, over: false, dead: false, newRecord: false, screen: 'play', nudge: false });
    this.paint();
  },

  addTile() {
    const empties = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!this._grid[r][c]) empties.push([r, c]);
    if (!empties.length) return null;
    const [r, c] = empties[Math.floor(Math.random() * empties.length)];
    const t = { id: 't' + (++this._seq), v: Math.random() < 0.9 ? 2 : 4, r, c, fx: 'tile-new' };
    this._grid[r][c] = t;
    return t;
  },

  /* ---------- 滑动：先算终点让原棋子位移，动画后再落定合并与新棋子 ---------- */

  // dir: 0 上 1 右 2 下 3 左（与旧版口径一致）
  move(dir) {
    if (this._lock || !this.data.started || this.data.over || this.data.dead || !this._ready) return;
    const g = this._grid;
    const isRow = dir === 1 || dir === 3;        // 左右沿行、上下沿列处理
    // 收集与落位都必须从「移动目标边」开始：向右/向下从下标大端往回扫，
    // 向左/向上从下标小端往顺扫；否则靠边的棋子会被后来的子顶掉位置，出现「交换式跳动」
    const fromMax = dir === 1 || dir === 2;      // 是否朝下标增大方向（右/下）
    let changed = false, gain = 0;
    const pending = [];                          // 待落定的合并格 [{r,c,v}]
    const ng = [[null, null, null, null], [null, null, null, null], [null, null, null, null], [null, null, null, null]];
    for (let li = 0; li < N; li++) {
      const line = [];
      for (let k = 0; k < N; k++) {
        const r = isRow ? li : (fromMax ? N - 1 - k : k);
        const c = isRow ? (fromMax ? N - 1 - k : k) : li;
        if (g[r][c]) line.push(g[r][c]);
      }
      // 依序压实：与栈顶同值且栈顶未合并过 → 合并（每子每回合只合并一次，符合经典规则）
      const out = [];
      line.forEach((t) => {
        const top = out.length ? out[out.length - 1] : null;
        if (top && !top.merged && top.base.v === t.v) {
          top.merged = true; top.pair = [top.base, t];
          gain += t.v * 2; changed = true;
        } else out.push({ base: t, merged: false });
      });
      out.forEach((o, k) => {
        const r = isRow ? li : (fromMax ? N - 1 - k : k);
        const c = isRow ? (fromMax ? N - 1 - k : k) : li;
        if (o.merged) {
          const [a, b] = o.pair;
          a.r = r; a.c = c; b.r = r; b.c = c;    // 两颗原子都滑进目标格
          ng[r][c] = { merge: [a, b], id: 'm' + (++this._seq), r, c };
          pending.push({ r, c, v: a.v * 2 });
        } else {
          const t = o.base;
          if (t.r !== r || t.c !== c) changed = true;
          t.r = r; t.c = c;
          ng[r][c] = t;
        }
      });
    }
    if (!changed) { this.nudge(); return; }      // 该方向一颗都动不了：抖动反馈，不算失败也不算结束
    this._grid = ng;
    this.paint();                                // 第一帧：所有原棋子滑向终点（transform 过渡）
    this._lock = true;
    this._slideT = setTimeout(() => this.finalize(gain, pending), SLIDE_MS);
  },

  // 位移动画结束后：合并格换成新值棋子（pop），再随机生成新棋子（appear），最后判胜判死
  finalize(gain, pending) {
    pending.forEach((p) => {
      this._grid[p.r][p.c] = { id: 't' + (++this._seq), v: p.v, r: p.r, c: p.c, fx: 'tile-pop' };
    });
    const score = this.data.score + gain;
    this.setData({ score });
    // 合并成功给一发轻震动，大合并加重
    if (gain > 0) { try { wx.vibrateShort({ type: gain >= 128 ? 'heavy' : 'light' }); } catch (e) {} }
    this.saveBest(score);
    this.addTile();
    this.paint();
    this._lock = false;
    if (!this._reached && this.hasTile(2048)) {
      this._reached = true;
      wx.showToast({ title: '达成 2048！可以继续冲高', icon: 'none', duration: 2200 });
    }
    if (!this.canMove()) this.gameOver();
  },

  nudge() {
    this.setData({ nudge: true });
    if (this._nudgeT) clearTimeout(this._nudgeT);
    this._nudgeT = setTimeout(() => this.setData({ nudge: false }), 340);
  },

  hasTile(v) {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const e = this._grid[r][c];
      if (e && !e.merge && e.v === v) return true;
    }
    return false;
  },
  // 死局口径：还有任何空格（棋子还能滑动并出新数）就不算死；棋盘全满且无相邻对子才算死
  canMove() {
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const e = this._grid[r][c];
      if (!e) return true;
      const v = e.v;
      if (c + 1 < N) { const b = this._grid[r][c + 1]; if (b && b.v === v) return true; }
      if (r + 1 < N) { const b = this._grid[r + 1][c]; if (b && b.v === v) return true; }
    }
    return false;
  },

  /* ---------- 渲染快照：身份不变、坐标变化 → transition 播轨迹 ---------- */

  paint() {
    if (!this._ready) return;
    const cell = this._cell, tiles = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const e = this._grid[r][c];
      if (!e) continue;
      const list = e.merge || [e];
      list.forEach((t) => {
        tiles.push({
          id: t.id, v: t.v, w: cell,
          x: PAD + t.c * (cell + GAP), y: PAD + t.r * (cell + GAP),
          bg: colorOf(t.v)[0], fg: colorOf(t.v)[1],
          fs: t.v >= 1024 ? 's4' : (t.v >= 128 ? 's3' : ''),
          fx: t.fx || ''
        });
      });
    }
    this.setData({ tiles });
    // 出场类动画只播一次：快照发出后清掉棋子身上的 fx，后续重绘不再重复触发
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const e = this._grid[r][c];
      if (!e) continue;
      (e.merge || [e]).forEach((t) => { if (t.fx) t.fx = ''; });
    }
  },

  /* ---------- 终局与排行榜（本机 Top10） ---------- */

  gameOver() {
    const c = storage.getToolCache(TOOL_ID) || {};
    const list = Array.isArray(c.scores) ? c.scores.slice() : [];
    const rec = { s: this.data.score, d: fmtDate() };
    list.push(rec);
    list.sort((a, b) => b.s - a.s);
    const keep = list.slice(0, 10);
    c.scores = keep;
    storage.setToolCache(TOOL_ID, c);
    const rank = keep.indexOf(rec);
    this.setData({
      over: true, dead: true,
      newRecord: rank === 0 && this.data.score > 0 && this.data.score > (this._startBest || 0),
      ranks: keep.map((x, i) => ({ s: x.s, d: x.d, me: i === rank }))
    });
  },
  loadRanks() {
    const c = storage.getToolCache(TOOL_ID) || {};
    const list = Array.isArray(c.scores) ? c.scores : [];
    this.setData({ ranks: list.map((x) => ({ s: x.s, d: x.d, me: false })) });
  },
  // 结算弹窗点「查看排行榜」：关弹窗直接进榜单（榜单入场逐条上升）
  closeOverToRank() { this.setData({ over: false, screen: 'rank' }); },
  showRank() {
    if (!this.data.over) this.loadRanks();
    this.setData({ screen: 'rank' });
  },
  backToPlay() { this.setData({ screen: 'play' }); },

  saveBest(v) {
    const c = storage.getToolCache(TOOL_ID) || {};
    if (v > (c.best || 0)) { c.best = v; storage.setToolCache(TOOL_ID, c); this.setData({ best: v }); }
  },

  /* ---------- 手势：棋盘 catchtouchmove 阻断页面滚动，起止点判主位移轴 ---------- */

  onTouchStart(e) {
    const t = e.touches[0];
    this._sx = t.clientX; this._sy = t.clientY;
  },
  onTouchEnd(e) {
    if (this._sx === undefined) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - this._sx, dy = t.clientY - this._sy;
    this._sx = this._sy = undefined;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;   // 太短当作点击忽略
    if (Math.abs(dx) > Math.abs(dy)) this.move(dx > 0 ? 1 : 3);
    else this.move(dy > 0 ? 2 : 0);
  },

  noop() {}
});
