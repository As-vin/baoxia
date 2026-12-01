// 记忆翻牌：卡牌背面朝上，翻开两张若图案相同则配对成功保留，不同则扣回。
// 三套图案主题（水果/动物/工具）四选一档（最多 16 对大师档）；开局 2 秒预览记忆再扣回；
// 连续命中显示 combo 角标；结算按步数+用时评 1~3 星，与本机最佳对比。
const storage = require('../../../utils/storage');

const TOOL_ID = 'memory-flip';
const THEMES = [
  { key: 'fruit', name: '水果', faces: ['🍎', '🍌', '🍇', '🍉', '🍓', '🍒', '🥝', '🍑', '🍍', '🥥', '🍋', '🍊', '🥭', '🍐', '🫐', '🍈'] },
  { key: 'animal', name: '动物', faces: ['🐶', '🐱', '🐭', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐔', '🦉'] },
  { key: 'tools', name: '工具', faces: ['🔧', '🔨', '⚙️', '🔩', '🧲', '⛏️', '🔒', '🗝️', '🧰', '🪚', '🔗', '🧯', '⚖️', '🧪', '🔭', '🧷'] }
];
const LEVELS = [
  { key: 'easy', name: '简单', pairs: 6 },    // 12 张 4×3
  { key: 'normal', name: '普通', pairs: 8 },  // 16 张 4×4
  { key: 'hard', name: '困难', pairs: 12 },   // 24 张 6×4
  { key: 'master', name: '大师', pairs: 16 }  // 32 张 8×4
];
const PREVIEW_MS = 2000;

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}
function fmtTime(s) { const m = Math.floor(s / 60); return (m < 10 ? '0' + m : m) + ':' + (s % 60 < 10 ? '0' + (s % 60) : s % 60); }
// 评级：步数贴近理论最少（=对数）且用时不过长给 3 星，依次放宽
function starsOf(pairs, moves, seconds) {
  if (moves <= Math.ceil(pairs * 1.5) && seconds <= pairs * 10) return 3;
  if (moves <= Math.ceil(pairs * 2.1) && seconds <= pairs * 16) return 2;
  return 1;
}

Page({
  data: {
    isFavorite: false,
    themes: THEMES, theme: 'fruit',
    levels: LEVELS,
    level: 'normal',
    cols: 4, rows: 3,
    boardH: 0,           // 牌阵高度（px）：测到顶部位置后撑满剩余屏高，卡片拉伸铺满
    cards: [],
    matched: 0, pairs: 8, moves: 0,
    seconds: 0, timeText: '00:00',
    running: false, won: false,
    preview: false, previewText: '',
    combo: 0, comboShow: false,
    bestText: '—',
    stars: 0, bestTip: ''
  },

  onLoad() { this.refreshFavorite(); this.newGame('normal'); },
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

  later(fn, ms) { (this._timers = this._timers || []).push(setTimeout(fn, ms)); },
  clearTimers() { (this._timers || []).forEach((t) => clearTimeout(t)); this._timers = []; },

  bestKey() { return 'best_' + this.data.level; },
  refreshBest() {
    const c = storage.getToolCache(TOOL_ID) || {};
    const b = c[this.bestKey()];
    this.setData({ bestText: b ? (b.moves + ' 步 · ' + fmtTime(b.seconds)) : '—' });
  },

  setLevel(e) { this.newGame(e.currentTarget.dataset.level); },
  setTheme(e) { this.setData({ theme: e.currentTarget.dataset.theme }); this.buildDeck(); },

  newGame(level) {
    this.stopTimer(); this.clearTimers();
    this.setData({ level, won: false, stars: 0, bestTip: '' });
    this.buildDeck();
    this.refreshBest();
  },

  // 组牌 + 开局 2 秒「预览记忆」：全部正面朝上，倒计时后统一扣回
  buildDeck() {
    this.stopTimer(); this.clearTimers();
    const cfg = LEVELS.filter((l) => l.key === this.data.level)[0];
    const theme = THEMES.filter((t) => t.key === this.data.theme)[0];
    const faces = shuffle(theme.faces.slice()).slice(0, cfg.pairs);
    const deck = shuffle(faces.concat(faces)).map((face, i) => ({ id: i, face, up: true, done: false, fx: '' }));
    const cols = cfg.pairs <= 6 ? 4 : (cfg.pairs <= 8 ? 4 : (cfg.pairs <= 12 ? 6 : 8));
    this._open = [];
    this._lock = false;
    this.setData({
      cols, rows: Math.ceil(deck.length / cols), cards: deck, matched: 0, pairs: cfg.pairs, moves: 0,
      seconds: 0, timeText: '00:00', running: false, won: false,
      preview: true, previewText: '记忆预览 2s', combo: 0, comboShow: false
    }, () => this.layoutBoard());
    let left = 2;
    this._pvInt = setInterval(() => {
      left--;
      if (left > 0) this.setData({ previewText: '记忆预览 ' + left + 's' });
      else { clearInterval(this._pvInt); this._pvInt = null; this.setData({ previewText: '记忆预览…' }); }
    }, 900);
    this.later(() => {
      if (this._pvInt) { clearInterval(this._pvInt); this._pvInt = null; }
      const cards = this.data.cards.map((c) => ({ id: c.id, face: c.face, up: false, done: false, fx: '' }));
      this.setData({ cards, preview: false, previewText: '' });
    }, PREVIEW_MS);
  },

  // 牌阵铺满：量到牌阵顶部后，把「屏高 - 顶部 - 底部按钮区预留」全部给网格，
  // 行用 1fr 拉伸，卡片不再固定正方形，多少档都能占满一整屏
  layoutBoard() {
    wx.createSelectorQuery().select('.board').boundingClientRect((rect) => {
      if (!rect) return;
      let winH = 640;
      try { winH = (wx.getWindowInfo() || wx.getSystemInfoSync()).windowHeight || 640; } catch (e) {}
      const h = winH - rect.top - 96;   // 预留重新开始按钮行与安全区
      this.setData({ boardH: Math.max(360, Math.round(h)) });
    }).exec();
  },

  // 翻牌主逻辑：预览期与扣回锁定期不响应；先扣回的两张锁住输入，避免连点错乱
  flip(e) {
    if (this._lock || this.data.preview || this.data.won) return;
    const idx = e.currentTarget.dataset.index;
    const cards = this.data.cards;
    const c = cards[idx];
    if (!c || c.up || c.done) return;
    if (!this.data.running) this.startTimer();
    this._open.push(idx);
    this.setData({ ['cards[' + idx + '].up']: true });

    if (this._open.length < 2) return;
    const [a, b] = this._open; this._open = [];
    const moves = this.data.moves + 1;
    this.setData({ moves });
    if (cards[a].face === cards[b].face) {
      const combo = this.data.combo + 1;
      const patch = {};
      patch['cards[' + a + '].done'] = true; patch['cards[' + b + '].done'] = true;
      patch['cards[' + a + '].fx'] = 'pop'; patch['cards[' + b + '].fx'] = 'pop';
      patch.matched = this.data.matched + 1;
      patch.combo = combo;
      // 连续命中第 2 次起亮 combo 角标
      if (combo >= 2) {
        patch.comboShow = true;
        patch.comboText = '连击 ×' + combo;
      }
      this.setData(patch);
      try { wx.vibrateShort({ type: 'light' }); } catch (err) {}
      if (this.data.matched >= this.data.pairs) this.win();
    } else {
      this._lock = true;
      this.setData({ ['cards[' + a + '].fx']: 'shake', ['cards[' + b + '].fx']: 'shake', combo: 0, comboShow: false });
      setTimeout(() => {
        this.setData({ ['cards[' + a + '].up']: false, ['cards[' + b + '].up']: false, ['cards[' + a + '].fx']: '', ['cards[' + b + '].fx']: '' });
        this._lock = false;
      }, 760);
    }
  },

  win() {
    this.stopTimer();
    const { level, moves, seconds, pairs } = this.data;
    const stars = starsOf(pairs, moves, seconds);
    const cache = storage.getToolCache(TOOL_ID) || {};
    const key = 'best_' + level;
    const prev = cache[key];
    let bestTip = '';
    if (!prev || moves < prev.moves || (moves === prev.moves && seconds < prev.seconds)) {
      cache[key] = { moves, seconds };
      storage.setToolCache(TOOL_ID, cache);
      bestTip = '新纪录！超越本机历史最佳';
    } else {
      bestTip = '历史最佳 ' + prev.moves + ' 步 · ' + fmtTime(prev.seconds) + '，差一点就超越';
    }
    this.setData({ won: true, running: false, stars, bestTip });
    this.refreshBest();
    try { wx.vibrateShort({ type: 'heavy' }); } catch (e) {}
  },

  startTimer() {
    this._timer = setInterval(() => {
      const s = this.data.seconds + 1;
      this.setData({ seconds: s, timeText: fmtTime(s) });
    }, 1000);
    this.setData({ running: true });
  },
  stopTimer() { if (this._timer) { clearInterval(this._timer); this._timer = null; } }
});
