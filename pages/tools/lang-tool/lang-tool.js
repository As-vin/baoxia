// 语言练习工具（A 型多 Tab）：五十音限时练（选项判定 + 错题回炉）、韩语数字读法、假名→罗马音、英语规则变形、英文大小写/标题格式。
// 数据与词表来自 lang-tool-data.js；掌握进度用本地缓存 storage.getToolCache/setToolCache({mastered:[]}) 保存。
const tools = require('../../../data/tools');
const storage = require('../../../utils/storage');
const kanaData = require('./lang-tool-data');

const TOOL_ID = 'lang-tool';

// 假名 → 罗马音 映射（按键长降序，优先匹配两字拗音）
const KANA_MAP = {};
kanaData.kana.forEach((k) => { KANA_MAP[k.hi] = k.ro; KANA_MAP[k.ka] = k.ro; });
const KANA_KEYS = Object.keys(KANA_MAP).sort((a, b) => b.length - a.length);

// 练习分组：按假名本身判清音/浊音/拗音，不依赖数据顺序（拗音的 hi 是两字，如 'きゃ'）
const VOICED = 'がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ';
const SCOPES = [
  { name: '清音', test: (k) => k.hi.length === 1 && VOICED.indexOf(k.hi) < 0 },
  { name: '浊音·半浊音', test: (k) => k.hi.length === 1 && VOICED.indexOf(k.hi) >= 0 },
  { name: '拗音', test: (k) => k.hi.length > 1 },
  { name: '全部', test: () => true }
];
const SCOPE_NAMES = SCOPES.map((s) => s.name);
const TIME_LIMIT = 15;  // 每题 15 秒：够看完四个选项再想，又不致于让人翻书
const RETRY_MAX = 3;    // 同一个假名连错 3 次就跳过并归入错题本，不死卡

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}

// 常见不规则动词 / 名词（命中则给出真实变形，否则按规则并标注）
const IRREGULAR_VERB = {
  be: ['was/were', 'been'], go: ['went', 'gone'], do: ['did', 'done'], have: ['had', 'had'],
  say: ['said', 'said'], get: ['got', 'gotten/got'], make: ['made', 'made'], know: ['knew', 'known'],
  take: ['took', 'taken'], see: ['saw', 'seen'], come: ['came', 'come'], write: ['wrote', 'written'],
  read: ['read', 'read'], eat: ['ate', 'eaten'], give: ['gave', 'given'], find: ['found', 'found'],
  tell: ['told', 'told'], feel: ['felt', 'felt'], leave: ['left', 'left'], bring: ['brought', 'brought']
};
const IRREGULAR_NOUN = {
  man: 'men', woman: 'women', child: 'children', foot: 'feet', tooth: 'teeth', person: 'people',
  mouse: 'mice', goose: 'geese', ox: 'oxen', leaf: 'leaves', life: 'lives', knife: 'knives', wife: 'wives'
};
const VOWELS = 'aeiou';

Page({
  data: {
    isFavorite: false,
    tab: 'kana',
    // 五十音练习：设置区 + 本轮状态
    scopeNames: SCOPE_NAMES, scope: '清音', script: 'hi', dir: 'ro', roundSize: 10, onlyUnmastered: true,
    poolTotal: 0, masteredCount: 0,
    quizOn: false, done: false, cur: null, qText: '', qAsk: '', qDir: 'ro', opts: [],
    answered: false, chosen: -1, lastRight: false, left: TIME_LIMIT, timePct: 100,
    total: 0, remain: 0, answeredCount: 0, rightFirst: 0, streak: 0, bestStreak: 0,
    wrongList: [], elapsed: 0, acc: 0,
    // 韩语数字
    koInput: '', koNative: '', koSino: '', koNote: '', koCopy: '',
    // 假名转罗马音
    jaInput: '', roOut: '',
    // 英语变形
    noun: '', nounOut: '', verb: '', verbOut: '', verbNote: '',
    // 大小写
    enText: '', cLower: '', cUpper: '', cTitle: '',
    copiedField: ''
  },

  onLoad() {
    const cache = storage.getToolCache(TOOL_ID) || {};
    this.mastered = Array.isArray(cache.mastered) ? cache.mastered : [];
    this.refreshFavorite();
    this.setData({ poolTotal: kanaData.kana.length, masteredCount: this.mastered.length });
  },
  onShow() { this.refreshFavorite(); },
  onUnload() { this.stopTimer(); this.clearLater(); },
  onHide() { this.stopTimer(); this.clearLater(); },
  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = tools.find((i) => i.id === TOOL_ID);
    if (!tool) { wx.showToast({ title: '工具配置不存在', icon: 'none' }); return; }
    try { const r = storage.toggleFavorite(tool); this.setData({ isFavorite: r.added }); wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' }); }
    catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  setTab(e) { this.setData({ tab: e.currentTarget.dataset.tab }); },

  /* ---------- 五十音限时练：四选一判定 + 错题回炉，答对才从队列划掉 ---------- */
  setScope(e) { if (this.data.quizOn) return; this.setData({ scope: e.currentTarget.dataset.scope }); },
  setScript(e) { if (this.data.quizOn) return; this.setData({ script: e.currentTarget.dataset.script }); },
  setDir(e) { if (this.data.quizOn) return; this.setData({ dir: e.currentTarget.dataset.dir }); },
  setRound(e) { if (this.data.quizOn) return; this.setData({ roundSize: Number(e.currentTarget.dataset.n) }); },
  toggleOnly() { if (this.data.quizOn) return; this.setData({ onlyUnmastered: !this.data.onlyUnmastered }); },

  keyOf(k) { return k.hi + '/' + k.ka; },
  isMastered(k) { return this.mastered.indexOf(this.keyOf(k)) !== -1; },
  saveMastered() {
    storage.setToolCache(TOOL_ID, { mastered: this.mastered });
    this.setData({ masteredCount: this.mastered.length });
  },
  // 干扰项从整个范围里抽，队列可以只有几个（比如只练上一轮的错题）
  scopePool() {
    const sc = SCOPES.filter((s) => s.name === this.data.scope)[0] || SCOPES[SCOPES.length - 1];
    return kanaData.kana.filter((k) => sc.test(k));
  },
  queuePool() {
    const list = this.scopePool();
    if (!this.data.onlyUnmastered) return list;
    const rest = list.filter((k) => !this.isMastered(k));
    return rest.length ? rest : list;
  },

  startRound() { this.runWith(this.queuePool()); },
  // 结算页「只练这轮错的」：把错题本直接当队列
  practiceWrong() {
    const list = this.data.wrongList.map((w) => kanaData.kana.filter((k) => k.hi === w.hi && k.ro === w.ro)[0]).filter((k) => !!k);
    if (!list.length) { wx.showToast({ title: '这轮没有错题', icon: 'none' }); return; }
    this.runWith(list);
  },
  runWith(list) {
    if (this.scopePool().length < 4) { wx.showToast({ title: '该范围不足 4 个假名，换一个范围', icon: 'none' }); return; }
    if (!list.length) { wx.showToast({ title: '没有可练的假名，可先重置进度', icon: 'none' }); return; }
    const queue = shuffle(list.slice()).slice(0, Math.min(this.data.roundSize, list.length));
    this._pool = this.scopePool();
    this._pending = queue.slice();
    this._miss = {};
    this._wrong = [];
    this._firstRight = 0;
    this._count = 0;
    this._startTs = Date.now();
    this.setData({ quizOn: true, done: false, total: queue.length, remain: queue.length, answeredCount: 0, rightFirst: 0, streak: 0, bestStreak: 0, wrongList: [] });
    this.ask();
  },
  ask() {
    const item = this._pending[0];
    if (!item) return this.finish();
    this._dir = this.data.dir === 'mix' ? (Math.random() < 0.5 ? 'ro' : 'kana') : this.data.dir;
    const wantKana = this._dir === 'kana';
    this.setData({
      cur: item, qDir: this._dir, qAsk: wantKana ? '选出这个读音对应的假名' : '这个假名怎么读？',
      qText: wantKana ? item.ro : item[this.data.script], opts: this.options(item, wantKana),
      answered: false, chosen: -1, lastRight: false, left: TIME_LIMIT, timePct: 100, remain: this._pending.length
    });
    this.startTimer();
  },
  options(item, wantKana) {
    const script = this.data.script;
    const textOf = (k) => (wantKana ? k[script] : k.ro);
    const right = textOf(item);
    const seen = {}; seen[right] = 1;
    const out = [{ text: right, right: true }];
    const cand = shuffle(this._pool.filter((k) => k !== item));
    for (let i = 0; i < cand.length && out.length < 4; i++) {
      const t = textOf(cand[i]);
      if (seen[t]) continue;
      seen[t] = 1; out.push({ text: t, right: false });
    }
    return shuffle(out);
  },
  startTimer() {
    this.stopTimer();
    this._timer = setInterval(() => {
      const left = this.data.left - 1;
      if (left <= 0) { this.setData({ left: 0, timePct: 0 }); this.stopTimer(); this.judge(-1); return; }
      this.setData({ left, timePct: Math.round((left / TIME_LIMIT) * 100) });
    }, 1000);
  },
  stopTimer() { if (this._timer) { clearInterval(this._timer); this._timer = null; } },
  clearLater() { if (this._next) { clearTimeout(this._next); this._next = null; } },
  later(fn, ms) {
    this.clearLater();
    this._next = setTimeout(() => { this._next = null; if (this.data.quizOn) fn(); }, ms);
  },

  pick(e) { if (this.data.answered || !this.data.quizOn) return; this.stopTimer(); this.judge(Number(e.currentTarget.dataset.i)); },
  judge(i) {
    const item = this._pending[0];
    if (!item) return;
    const opts = this.data.opts;
    const hit = i >= 0 && !!opts[i] && !!opts[i].right;
    const key = this.keyOf(item);
    this._count++;
    const patch = { answered: true, chosen: i, lastRight: hit, answeredCount: this._count };
    if (hit) {
      if (!this._miss[key]) this._firstRight++;
      if (this.mastered.indexOf(key) === -1) this.mastered.push(key);
      const streak = this.data.streak + 1;
      patch.streak = streak;
      patch.bestStreak = Math.max(this.data.bestStreak, streak);
      patch.rightFirst = this._firstRight;
      this.setData(patch);
      this.saveMastered();
      this.later(() => { this._pending.shift(); this.ask(); }, 500);
    } else {
      this._miss[key] = (this._miss[key] || 0) + 1;
      if (!this._wrong.some((w) => w.hi === item.hi)) this._wrong.push({ hi: item.hi, ka: item.ka, ro: item.ro });
      const mi = this.mastered.indexOf(key);
      if (mi !== -1) this.mastered.splice(mi, 1);   // 错过的字当场退回未掌握，进度不虚高
      this._pending.shift();
      // 连错三次就跳过去，别在同一个字上耗完整局
      if (this._miss[key] < RETRY_MAX) this._pending.push(item);
      patch.streak = 0;
      patch.wrongList = this._wrong.slice();
      this.setData(patch);
      this.saveMastered();
      this.later(() => this.ask(), 1400);   // 答错多留一会儿，让人看清正确答案
    }
  },
  finish() {
    this.stopTimer(); this.clearLater();
    const total = this.data.total;
    const sec = Math.max(1, Math.round((Date.now() - this._startTs) / 1000));
    this.setData({
      quizOn: false, done: true, acc: total ? Math.round((this._firstRight / total) * 100) : 0,
      rightFirst: this._firstRight, elapsed: sec, wrongList: this._wrong.slice(), remain: 0,
      masteredCount: this.mastered.length
    });
  },
  quitRound() { this.stopTimer(); this.clearLater(); this.setData({ quizOn: false, done: false, cur: null, opts: [], answered: false }); },
  resetProgress() {
    this.mastered = [];
    storage.setToolCache(TOOL_ID, { mastered: [] });
    this.stopTimer(); this.clearLater();
    this.setData({ masteredCount: 0, quizOn: false, done: false, cur: null, opts: [], answered: false, wrongList: [] });
    wx.showToast({ title: '进度已清空', icon: 'none' });
  },

  /* ---------- 通用输入处理 ---------- */
  onField(e) {
    const key = e.currentTarget.dataset.key;
    const val = e.detail.value;
    const patch = {};
    patch[key] = val;
    if (key === 'koInput') { const r = this.calcKorean(val); patch.koNative = r.koNative; patch.koSino = r.koSino; patch.koNote = r.koNote; patch.koCopy = r.koCopy; }
    if (key === 'jaInput') { patch.roOut = this.toRomaji(val); }
    if (key === 'noun') { const r = this.plural(val); patch.nounOut = r.out; }
    if (key === 'verb') { const r = this.verbForms(val); patch.verbOut = r.out; patch.verbNote = r.note; }
    if (key === 'enText') { patch.cLower = val.toLowerCase(); patch.cUpper = val.toUpperCase(); patch.cTitle = this.titleCase(val); }
    this.setData(patch);
  },

  copyField(e) {
    const text = e.currentTarget.dataset.text;
    if (!text) return;
    storage.copyAndFlash(text, this, 'copiedField', 1200, text);
  },

  /* ---------- 韩语数字 ---------- */
  calcKorean(raw) {
    const s = String(raw || '').trim().replace(/[,\s]/g, '');
    if (s === '') return { koNative: '', koSino: '', koNote: '', koCopy: '' };
    if (!/^\d+$/.test(s)) return { koNative: '', koSino: '', koNote: '请输入纯数字（非负整数）', koCopy: '' };
    const n = parseInt(s, 10);
    if (s.length > 13) return { koNative: '', koSino: '', koNote: '数字过大，最多支持到兆位', koCopy: '' };
    const sino = this.sinoKorean(n);
    let native = ''; let note = '';
    if (n >= 1 && n <= 99) native = this.nativeKorean(n);
    else if (n === 100) native = '백';
    else note = '固有数词通常只用于 1~99（计数/年龄/时间），100 以上用汉字数词';
    const copyLines = ['汉字数词：' + sino];
    if (native) copyLines.push('固有数词：' + native);
    return { koNative: native, koSino: sino, koNote: note, koCopy: copyLines.join('\n') };
  },
  nativeKorean(n) {
    if (n <= 10) return kanaData.korNative[n];
    const tens = Math.floor(n / 10), ones = n % 10;
    return kanaData.korNativeTens[tens] + (ones ? kanaData.korNative[ones] : '');
  },
  sinoKorean(n) {
    if (n === 0) return kanaData.korSinoDigit[0];
    const D = kanaData.korSinoDigit, U = kanaData.korSinoSmallUnit, G = kanaData.korSinoGroupUnit;
    const block = (b) => { // 4 位以内
      const th = Math.floor(b / 1000), h = Math.floor(b / 100) % 10, t = Math.floor(b / 10) % 10, o = b % 10;
      let r = '';
      if (th) r += D[th] + U[3];
      if (h) r += D[h] + U[2];
      if (t) r += D[t] + U[1];
      if (o) r += D[o];
      return r;
    };
    const groups = [];
    let x = n, gi = 0;
    while (x > 0 && gi < 4) { groups[gi] = x % 10000; x = Math.floor(x / 10000); gi++; }
    let out = '';
    for (let i = groups.length - 1; i >= 0; i--) {
      if (groups[i] === 0) continue;
      out += block(groups[i]) + G[i];
    }
    return out;
  },

  /* ---------- 假名 → 罗马音 ---------- */
  toRomaji(input) {
    const src = String(input || '');
    let out = '';
    for (let i = 0; i < src.length;) {
      const two = src.substr(i, 2), one = src.charAt(i);
      if (KANA_MAP[two] !== undefined) { out += KANA_MAP[two]; i += 2; }
      else if (KANA_MAP[one] !== undefined) { out += KANA_MAP[one]; i += 1; }
      else { out += one; i += 1; }
    }
    return out;
  },

  /* ---------- 英语规则变形 ---------- */
  plural(word) {
    const w = String(word || '').trim().toLowerCase();
    if (!w) return { out: '' };
    if (IRREGULAR_NOUN[w]) return { out: IRREGULAR_NOUN[w] + '（不规则）' };
    const last = w.slice(-1), last2 = w.slice(-2);
    let p;
    if (/[^aeiou]y$/.test(w)) p = w.slice(0, -1) + 'ies';
    else if (/(s|x|z|ch|sh)$/.test(w)) p = w + 'es';
    else if (last === 'f') p = w.slice(0, -1) + 'ves';
    else if (last2 === 'fe') p = w.slice(0, -2) + 'ves';
    else p = w + 's';
    return { out: p };
  },
  verbForms(word) {
    const w = String(word || '').trim().toLowerCase();
    if (!w) return { out: '', note: '' };
    if (IRREGULAR_VERB[w]) { const f = IRREGULAR_VERB[w]; return { out: '过去式 ' + f[0] + ' · 过去分词 ' + f[1], note: '不规则动词，已按常用表给出' }; }
    const isCVC = (s) => s.length >= 3 && VOWELS.indexOf(s[s.length - 2]) !== -1 && VOWELS.indexOf(s[s.length - 1]) === -1 && !/[wxy]$/.test(s);
    let past, ing;
    if (w.slice(-1) === 'e') { past = w + 'd'; ing = w.slice(0, -1) + 'ing'; }
    else if (/[^aeiou]y$/.test(w)) { past = w.slice(0, -1) + 'ied'; ing = w + 'ing'; }
    else if (isCVC(w)) { past = w + w.slice(-1) + 'ed'; ing = w + w.slice(-1) + 'ing'; }
    else { past = w + 'ed'; ing = w + 'ing'; }
    return { out: '过去式/过去分词 ' + past + ' · 现在分词 ' + ing, note: '按规则变形生成，不规则动词请查词典确认' };
  },

  /* ---------- 英文标题格式 ---------- */
  titleCase(text) {
    const small = { a: 1, an: 1, and: 1, as: 1, at: 1, but: 1, by: 1, for: 1, if: 1, in: 1, nor: 1, of: 1, on: 1, or: 1, the: 1, to: 1, up: 1, with: 1 };
    return String(text || '').toLowerCase().split(/\s+/).filter(Boolean).map((word, i, arr) => {
      const cap = word.charAt(0).toUpperCase() + word.slice(1);
      if (i !== 0 && i !== arr.length - 1 && small[word]) return word;
      return cap;
    }).join(' ');
  }
});
