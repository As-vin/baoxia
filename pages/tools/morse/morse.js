// 摩尔斯电码：电键拍发 / 码表对照 / 编解码 / 密码本 / 训练。
// 拍发按真实发报节奏设计：轻触发点、按住发划，且按下就起音（常鸣）、松手收尾，不再等松手才补一声；每按一次就停在当前进度上，
// 在「停顿窗口」内继续点按则在当前字符后续写，超过窗口才自动成字（窗口长短由速度档决定）。
const tools = require('../../../data/tools');
const storage = require('../../../utils/storage');
const codec = require('./morse-codec');
const audio = require('./keyer-audio');

const TOOL_ID = 'morse';
const CODE_MAX = 6;        // 国际码最长 6 个符号（标点）

// 速度档：unit = 一个「点」的信号时长（划为 3 单位），dash = 判成「划」的按压阈值，
// gap = 两次点按之间允许停顿的时长（档越低停顿越宽裕，极易档 3 秒内接着按都不丢进度）。
const SPEEDS = [
  { id: 'xeasy', name: '极易', unit: 200, dash: 520, gap: 3000 },
  { id: 'easy', name: '简单', unit: 150, dash: 400, gap: 2000 },
  { id: 'norm', name: '正常', unit: 110, dash: 300, gap: 1000 },
  { id: 'fast', name: '快速', unit: 80, dash: 220, gap: 600 }
];

function speedOf(id) {
  for (let i = 0; i < SPEEDS.length; i++) { if (SPEEDS[i].id === id) return SPEEDS[i]; }
  return SPEEDS[2];
}

// 符号串 → 图形序列（· / —），用于把电码画成点划块而不是纯文本
function pillsOf(code) {
  const out = [];
  const s = String(code || '');
  for (let i = 0; i < s.length; i++) out.push(s.charAt(i) === '-' ? '—' : '·');
  return out;
}

/* ---------- 码表（字母 / 数字 / 标点） ---------- */
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const DIGITS = '0123456789'.split('');
const PUNCTS = ['.', ',', '?', '!', "'", '/', '(', ')', '&', ':', ';', '=', '+', '-', '_', '"', '@'];
function rowsOf(chars) {
  return chars.map((ch) => {
    const code = codec.MORSE[ch] || '';
    return { ch: ch, code: code, pills: pillsOf(code) };
  });
}
const TABLE = [
  { name: '字母', items: rowsOf(LETTERS) },
  { name: '数字', items: rowsOf(DIGITS) },
  { name: '标点', items: rowsOf(PUNCTS) }
];

// 结构速记：都是可直接验证的规律，帮助用户按形状而不是死记
const RULES = [
  { t: '点越多越靠前', d: 'E · → I ·· → S ··· → H ···· → 5 ·····，纯点的字符只有这 5 个。' },
  { t: '数字都是 5 位', d: '1→5 前面点数递增（.---- ..--- ...-- ....- .....），6→0 前面划数递增（-.... --... ---.. ----. -----）。' },
  { t: '倒过来是另一个字符', d: 'E(.)/T(-)、I(..)/M(--)、S(...)/O(---)、A(.-)/N(-.)、L(.-..)/F(..-.) 互为反读。' },
  { t: '符号数上限 6', d: '字母最多 4 个符号、数字固定 5 个、标点 5–6 个；拍发时超过 6 个一定是错的。' }
];

// 训练范围字符集
const SCOPES = {
  letters: LETTERS,
  alnum: LETTERS.concat(DIGITS),
  punct: LETTERS.concat(DIGITS, PUNCTS)
};
const SCOPE_LABELS = [
  { id: 'letters', name: '字母' },
  { id: 'alnum', name: '字母+数字' },
  { id: 'punct', name: '含标点' }
];

// 随机取 n 个不重复字符（含必选字符），供「听音识字」候选项
function pickOptions(scope, target) {
  const pool = SCOPES[scope] || SCOPES.letters;
  const out = [target];
  const rest = pool.filter((c) => c !== target);
  while (out.length < 6 && rest.length) {
    const i = Math.floor(Math.random() * rest.length);
    out.push(rest.splice(i, 1)[0]);
  }
  // 打乱顺序，避免正确项总在最前
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = out[i]; out[i] = out[j]; out[j] = t;
  }
  return out;
}

Page({
  data: {
    isFavorite: false,
    tab: 'key',                 // key=电键拍发 table=码表 codec=编解码 book=密码本 train=训练
    // ---- 电键与拍发进度 ----
    speeds: SPEEDS,
    speedId: 'norm', speedName: '正常',
    unit: 110, dashMs: 300, gapMs: 1000, gapSec: 1,
    keyCode: '',                // 当前字符已拍出的符号串（. -）
    keyPills: [],               // 当前符号串的图形化展示
    keyPreview: '',             // 符号串已能对应上的字符
    keyTip: '',                 // 组合非法时的提示
    drainCls: 'drain-a',        // 停顿倒计时条（交替类名，让动画每次重新起播）
    lamp: '',                   // 灯反馈：dot / dash / ''
    pressOn: false,             // 电键按压中
    codeLine: '',               // 电码串（字母间空格、词间斜杠）
    keyText: '',                // 已解出的明文
    // ---- 码表 ----
    table: TABLE,
    tblGroup: '字母',
    rules: RULES,
    tblCur: '', tblIdx: 0,      // 正在逐符号播放的行与已亮符号数
    // ---- 偏好 ----
    soundOn: true,
    audioOff: true,             // 音效不可用时展示「灯光 + 振动」提示
    // ---- 编解码 ----
    mText: '', mCode: '', mDecodeIn: '', mDecodeOut: '', mDecodeNote: '',
    romanAsNumber: true,
    // ---- 密码本 ----
    codebook: [],
    playState: 'idle',          // idle / playing / paused
    playChar: '', playPills: [], playLit: 0, playIndex: 0, playTotal: 0, playName: '',
    // ---- 训练 ----
    trainMode: 'listen',        // listen=听音识字 send=看字拍发
    trainScope: 'letters',
    scopeLabels: SCOPE_LABELS,
    trainTarget: '', trainOptions: [], trainPills: [],
    trainHint: '', trainFeedback: '', trainRight: false,
    stat: { right: 0, total: 0, streak: 0 },
    copiedField: ''
  },

  onLoad() {
    this._timers = [];
    // 拍发累积状态：明文按词分组，电码串按词分段（均不入 data，避免每键整包重设）
    this._words = [];
    this._curWord = '';
    this._doneLines = [];
    this._curCodes = [];
    this._down = null;
    this._trainDown = null;
    this._idleTimer = null;
    this._trainIdle = null;
    this._playTokens = [];
    this._playIdx = 0;
    this._trainCodes = '';
    this.refreshFavorite();
    this.loadPrefs();
    this.applySpeed(this.data.speedId);
    this.prepareAudio();
  },

  onShow() { this.refreshFavorite(); },

  onUnload() {
    // 统一清理定时器与音频实例，不在 unload 中 setData
    this._timers.forEach((id) => clearTimeout(id));
    this._timers = [];
    if (this._idleTimer) clearTimeout(this._idleTimer);
    if (this._trainIdle) clearTimeout(this._trainIdle);
    this.endTone(0);            // 万一还常鸣着，离场立刻静音
    audio.destroy();
  },

  /* ---------- 收藏与偏好缓存 ---------- */
  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = tools.find((i) => i.id === TOOL_ID);
    if (!tool) { wx.showToast({ title: '工具配置不存在', icon: 'none' }); return; }
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  loadPrefs() {
    const c = storage.getToolCache(TOOL_ID) || {};
    const patch = {};
    if (Array.isArray(c.codebook)) patch.codebook = c.codebook;
    if (c.speedId) { const s = speedOf(c.speedId); patch.speedId = s.id; patch.speedName = s.name; patch.unit = s.unit; patch.dashMs = s.dash; patch.gapMs = s.gap; patch.gapSec = s.gap / 1000; }
    if (typeof c.soundOn === 'boolean') patch.soundOn = c.soundOn;
    if (c.trainScope) patch.trainScope = c.trainScope;
    if (c.trainMode) patch.trainMode = c.trainMode;
    if (Object.keys(patch).length) this.setData(patch);
  },
  savePrefs() {
    try {
      storage.setToolCache(TOOL_ID, {
        codebook: this.data.codebook,
        speedId: this.data.speedId,
        soundOn: this.data.soundOn,
        trainScope: this.data.trainScope,
        trainMode: this.data.trainMode
      });
    } catch (e) {}
  },

  setTab(e) {
    const tab = e.currentTarget.dataset.tab;
    if (tab === this.data.tab) return;
    this.stopPlay();
    this.stopTbl();
    this.setData({ tab });
  },

  /* ---------- 音效与灯的反馈 ---------- */
  prepareAudio() {
    if (!this.data.soundOn) { this.setData({ audioOff: audio.isOff() }); return; }
    audio.prepare(this.data.unit, (ok) => {
      this.setData({ audioOff: !ok });
      if (!ok) wx.showToast({ title: '音效不可用，改用灯光与振动', icon: 'none' });
    });
  },
  toggleSound() {
    const on = !this.data.soundOn;
    this.setData({ soundOn: on });
    this.savePrefs();
    if (on) this.prepareAudio();
  },
  // 切换速度档：同时决定信号时长、划的判定阈值与停顿窗口
  setSpeed(e) {
    this.applySpeed(e.currentTarget.dataset.id);
    this.savePrefs();
  },
  applySpeed(id) {
    const s = speedOf(id);
    const prev = this.data.unit;
    this.setData({ speedId: s.id, speedName: s.name, unit: s.unit, dashMs: s.dash, gapMs: s.gap, gapSec: s.gap / 1000 });
    if (this.data.soundOn && s.unit !== prev) this.prepareAudio();
  },
  // 定时器登记，页面卸载或停止发报时统一清理
  tick(fn, ms) {
    const id = setTimeout(() => {
      const i = this._timers.indexOf(id);
      if (i >= 0) this._timers.splice(i, 1);
      fn();
    }, ms);
    this._timers.push(id);
    return id;
  },
  // 单符号反馈：音效优先，不可用则振动；灯亮保持信号时长后熄灭
  // sounded=true 表示按住期间已经常鸣过，不再补放标准音（否则一个符号响两遍）
  feedback(kind, sounded) {
    const dur = kind === 'dash' ? this.data.unit * 3 : this.data.unit;
    this.setData({ lamp: kind });
    if (this.data.soundOn) {
      const ok = sounded || audio.play(kind);
      if (!ok) { this.setData({ audioOff: true }); this.buzz(); }
    } else {
      this.buzz();
    }
    this.tick(() => { if (this.data.lamp) this.setData({ lamp: '' }); }, dur);
  },
  buzz() {
    try { wx.vibrateShort({ type: 'heavy', fail: () => { try { wx.vibrateShort({ fail: () => {} }); } catch (e) {} } }); }
    catch (e) {}
  },

  /* ---------- 电键（独立按键区，不再与任何图示重叠） ----------
     同一块电键在「拍发」与「训练-看字拍发」两处复用，模板里事件名不能按数据传入，
     故统一接到这组方法上，再按当前模式路由到对应通道。 */
  beginPress(store) {
    if (this[store]) return;
    this[store] = { at: Date.now() };
    this.setData({ pressOn: true });
    // 按下即起音（常鸣）：真实电键是一按就响，等松手再放音就会慢半拍
    this._side = this.data.soundOn ? audio.toneBegin() : false;
  },
  // 取本次按下结果：空按返回 null，否则按按压时长给 dot / dash
  endPress(store) {
    const p = this[store];
    this[store] = null;
    this.setData({ pressOn: false });
    if (!p || !p.at) { this.endTone(60); return null; }
    const kind = Date.now() - p.at >= this.data.dashMs ? 'dash' : 'dot';
    // 常鸣至少响满一个信号时长，轻碰一下也能听清是「点」
    this._sounded = this.endTone(kind === 'dash' ? this.data.unit * 3 : this.data.unit);
    return kind;
  },
  cancelPress(store) { this[store] = null; this.setData({ pressOn: false }); this.endTone(0); },
  // 结束常鸣并回报是否真的响过（走 WebAudio 才有常鸣，回退链路返回 false 由松手时补放标准音）
  endTone(minMs) {
    if (!this._side) return false;
    this._side = false;
    audio.toneEnd(minMs);
    return true;
  },

  onPadDown() {
    if (this.data.tab === 'key') this.beginPress('_down');
    else if (this.data.tab === 'train' && this.data.trainMode === 'send') this.beginPress('_trainDown');
  },
  onPadUp() {
    if (this.data.tab === 'key') {
      const kind = this.endPress('_down');
      if (kind) this.pushSymbol(kind, this._sounded);
    } else if (this.data.tab === 'train' && this.data.trainMode === 'send') {
      const kind = this.endPress('_trainDown');
      if (kind) this.trainPushSymbol(kind, this._sounded);
    }
  },
  onPadCancel() {
    if (this.data.tab === 'key') this.cancelPress('_down');
    else if (this.data.tab === 'train' && this.data.trainMode === 'send') this.cancelPress('_trainDown');
  },
  // 直给的「点 / 划」小键：不想掐按压时长也能拍发
  tapDot() { this.tapSide('dot'); },
  tapDash() { this.tapSide('dash'); },
  tapSide(kind) {
    if (this.data.tab === 'train' && this.data.trainMode === 'send') this.trainPushSymbol(kind);
    else this.pushSymbol(kind);
  },

  /* ---------- 拍发状态机 ----------
     每按一个符号：写入进度 → 亮灯发声 → 重启停顿窗口。
     窗口内再按 = 在当前字符后续写；窗口走完 = 自动成字并回到起始位置。 */
  pushSymbol(kind, sounded) {
    let code = this.data.keyCode;
    if (code.length >= CODE_MAX) { this.commitChar(); code = ''; }
    const next = code + (kind === 'dash' ? '-' : '.');
    this.feedback(kind, sounded);
    this.setData({
      keyCode: next,
      keyPills: pillsOf(next),
      keyPreview: codec.MORSE_REV[next] || '',
      keyTip: !codec.MORSE_REV[next] && next.length >= CODE_MAX ? '没有字符对应这个组合，可用「退格」改正' : '',
      codeLine: this.lineOf(next),
      drainCls: this.data.drainCls === 'drain-a' ? 'drain-b' : 'drain-a'
    });
    if (this._idleTimer) clearTimeout(this._idleTimer);
    this._idleTimer = this.tick(() => this.commitChar(), this.data.gapMs);
  },

  // 成字：按码表取字符，未成字则记 ?
  commitChar() {
    if (this._idleTimer) { clearTimeout(this._idleTimer); this._idleTimer = null; }
    const code = this.data.keyCode;
    if (!code) return;
    const ch = codec.MORSE_REV[code] || '?';
    this._curWord += ch;
    this._curCodes.push(code);
    this.setData({ keyCode: '', keyPills: [], keyPreview: '', keyTip: '', codeLine: this.lineOf(''), keyText: this.textOf(), drainCls: 'drain-a' });
  },

  // 空格：成字并把正在拍发的词收尾（词间以 / 分隔）
  pressSpace() {
    this.commitChar();
    if (this._curWord) {
      this._words.push(this._curWord);
      this._doneLines.push(this._curCodes.join(' '));
      this._curWord = '';
      this._curCodes = [];
    }
    this.setData({ codeLine: this.lineOf(''), keyText: this.textOf() });
  },

  // 退格：先退当前字符的最后一个符号，退无可退时删掉已提交的字母
  pressBackspace() {
    const code = this.data.keyCode;
    if (code.length) {
      const prev = code.slice(0, -1);
      this.setData({
        keyCode: prev,
        keyPills: pillsOf(prev),
        keyPreview: codec.MORSE_REV[prev] || '',
        keyTip: '',
        codeLine: this.lineOf(prev),
        drainCls: prev ? this.data.drainCls : 'drain-a'
      });
      if (this._idleTimer) clearTimeout(this._idleTimer);
      if (prev) this._idleTimer = this.tick(() => this.commitChar(), this.data.gapMs);
      return;
    }
    if (this._curWord.length) {
      this._curWord = this._curWord.slice(0, -1);
      this._curCodes.pop();
      this.setData({ codeLine: this.lineOf(''), keyText: this.textOf() });
    }
  },

  clearKey() {
    if (this._idleTimer) { clearTimeout(this._idleTimer); this._idleTimer = null; }
    this._words = []; this._curWord = ''; this._doneLines = []; this._curCodes = [];
    this.setData({ keyCode: '', keyPills: [], keyPreview: '', keyTip: '', codeLine: '', keyText: '', drainCls: 'drain-a', pressOn: false });
  },

  // 已提交词的电码段 + 当前词已提交字母 + 在拍字符 → 电码串（词间 /）
  lineOf(inProgress) {
    const parts = this._doneLines.slice();
    const cur = this._curCodes.slice();
    if (inProgress) cur.push(inProgress);
    if (cur.length) parts.push(cur.join(' '));
    return parts.filter((x) => x !== '').join(' / ');
  },
  // 已提交词 + 当前词 → 明文
  textOf() {
    const words = this._words.slice();
    if (this._curWord) words.push(this._curWord);
    return words.join(' ');
  },

  /* ---------- 码表对照 ---------- */
  setGroup(e) {
    this.setData({ tblGroup: e.currentTarget.dataset.g });
  },
  // 点任意一行：按标准时序逐符号亮块 + 发声
  playChar(e) {
    const ch = e.currentTarget.dataset.ch;
    const code = codec.MORSE[ch];
    if (!code) return;
    this.stopTbl();
    if (this.data.soundOn) audio.prepare(this.data.unit, () => this.setData({ audioOff: audio.isOff() }));
    const syms = code.split('');
    const unit = this.data.unit;
    let i = 0;
    this.setData({ tblCur: ch, tblIdx: 0, lamp: '' });
    const step = () => {
      if (i >= syms.length) {
        this.setData({ lamp: '' });
        this._tblSeq = this.tick(() => this.setData({ tblCur: '', tblIdx: 0 }), unit * 3);
        return;
      }
      const kind = syms[i] === '-' ? 'dash' : 'dot';
      i++;
      this.setData({ tblIdx: i, lamp: kind });
      if (this.data.soundOn) { if (!audio.play(kind)) this.setData({ audioOff: true }); }
      this._tblSeq = this.tick(step, (kind === 'dash' ? unit * 3 : unit) + unit);
    };
    step();
  },
  stopTbl() {
    if (this._tblSeq) { clearTimeout(this._tblSeq); this._tblSeq = null; }
    audio.kill();
    if (this.data.tblCur) this.setData({ tblCur: '', tblIdx: 0 });
  },

  /* ---------- 编解码 ---------- */
  onMText(e) {
    const v = e.detail.value;
    this.setData({ mText: v, mCode: codec.textToMorse(v) });
  },
  onMDecode(e) {
    const v = e.detail.value;
    const r = codec.morseToText(v);
    this.setData({ mDecodeIn: v, mDecodeOut: r.text, mDecodeNote: r.unknown.length ? ('未识别电码：' + r.unknown.join(' ')) : '' });
  },
  mSwap() {
    const code = this.data.mCode;
    if (!code) { wx.showToast({ title: '没有可交换内容', icon: 'none' }); return; }
    const r = codec.morseToText(code);
    this.setData({ mDecodeIn: code, mDecodeOut: r.text, mDecodeNote: '' });
  },
  // 常用信号：点一下即填入「文本 → 摩尔斯」，便于对照电码表记忆
  fillCodec(e) {
    const v = e.currentTarget.dataset.text || '';
    this.setData({ mText: v, mCode: codec.textToMorse(v) });
  },

  /* ---------- 密码本 ---------- */
  addEntry() {
    this.editEntry({ currentTarget: { dataset: { index: -1 } } });
  },
  // 新增/编辑：两次 showModal 分别取备注名与明文（小程序弹窗不支持多输入框）
  editEntry(e) {
    const idx = Number(e.currentTarget.dataset.index);
    const list = this.data.codebook.slice();
    const cur = idx >= 0 ? list[idx] : null;
    wx.showModal({
      title: idx >= 0 ? '编辑密码本' : '新增密码本条目',
      editable: true,
      placeholderText: '备注名，如：门牌密码',
      success: (r1) => {
        if (!r1.confirm) return;
        const name = (r1.content || '').trim();
        if (!name) { wx.showToast({ title: '备注名不能为空', icon: 'none' }); return; }
        wx.showModal({
          title: '明文（' + name + '）',
          editable: true,
          placeholderText: '支持英文、数字、标点与罗马数字',
          content: cur ? cur.text : '',
          success: (r2) => {
            if (!r2.confirm) return;
            const text = (r2.content || '').trim();
            if (!text) { wx.showToast({ title: '明文不能为空', icon: 'none' }); return; }
            if (idx >= 0) list[idx] = { name, text }; else list.push({ name, text });
            this.setData({ codebook: list });
            this.savePrefs();
          }
        });
      }
    });
  },
  delEntry(e) {
    const idx = Number(e.currentTarget.dataset.index);
    const list = this.data.codebook.slice();
    const cur = list[idx];
    if (!cur) return;
    wx.showModal({
      title: '删除条目',
      content: '确定删除「' + cur.name + '」？',
      success: (r) => {
        if (!r.confirm) return;
        if (this.data.playName === cur.name) this.stopPlay();
        list.splice(idx, 1);
        this.setData({ codebook: list });
        this.savePrefs();
      }
    });
  },
  copyEntry(e) {
    const text = e.currentTarget.dataset.text;
    if (!text) return;
    storage.copyAndFlash(text, this, 'copiedField', 1200, text);
  },
  // 罗马数字开关：开启后 IV / VIII 等按阿拉伯数值逐位发数字电码
  toggleRoman() {
    this.setData({ romanAsNumber: !this.data.romanAsNumber });
  },

  // 一键发报：按标准时序（点1/划3/符号间隔1/字母间隔3/词间隔7 单位）驱动灯光与音效
  startPlay(e) {
    const idx = Number(e.currentTarget.dataset.index);
    const entry = this.data.codebook[idx];
    if (!entry) return;
    if (this.data.playState === 'playing' && this.data.playName === entry.name) { this.pausePlay(); return; }
    this._playTokens = codec.codesOf(entry.text, { romanAsNumber: this.data.romanAsNumber });
    if (!this._playTokens.length) { wx.showToast({ title: '明文没有可发报字符', icon: 'none' }); return; }
    this._playIdx = 0;
    this.setData({ playState: 'playing', playName: entry.name, playTotal: this._playTokens.length, playIndex: 0 });
    if (this.data.soundOn) audio.prepare(this.data.unit, () => this.setData({ audioOff: audio.isOff() }));
    this.sendNextToken();
  },
  pausePlay() {
    if (this.data.playState !== 'playing') return;
    audio.kill();
    this.setData({ playState: 'paused', lamp: '' });
  },
  resumePlay() {
    if (this.data.playState !== 'paused') return;
    this.setData({ playState: 'playing' });
    this.sendNextToken();
  },
  stopPlay() {
    this._playIdx = 0;
    this.setData({ playState: 'idle', playChar: '', playPills: [], playLit: 0, lamp: '', playIndex: 0, playTotal: 0, playName: '' });
  },
  sendNextToken() {
    if (this.data.playState !== 'playing') return;
    const tokens = this._playTokens;
    const unit = this.data.unit;
    if (this._playIdx >= tokens.length) { this.stopPlay(); return; }
    const t = tokens[this._playIdx++];
    this.setData({
      playIndex: this._playIdx,
      playChar: t.ch === ' ' ? '␣' : t.ch,
      playPills: pillsOf(t.code),
      playLit: 0
    });
    // 词间停顿 7 单位（无符号，只留时间）
    if (t.ch === ' ' || !t.code) {
      this.tick(() => this.sendNextToken(), unit * 7);
      return;
    }
    this.sendSymbols(t.code.split(''), 0, () => this.tick(() => this.sendNextToken(), unit * 3));
  },
  // 逐符号发声/亮灯：符号之间留 1 单位
  sendSymbols(syms, i, done) {
    if (this.data.playState !== 'playing') return;
    if (i >= syms.length) { done(); return; }
    const kind = syms[i] === '-' ? 'dash' : 'dot';
    const unit = this.data.unit;
    this.setData({ playLit: i + 1, lamp: kind });
    if (this.data.soundOn) { if (!audio.play(kind)) this.setData({ audioOff: true }); }
    this.tick(() => this.sendSymbols(syms, i + 1, done), (kind === 'dash' ? unit * 3 : unit) + unit);
  },

  /* ---------- 训练 ---------- */
  setTrainMode(e) {
    const mode = e.currentTarget.dataset.mode;
    if (mode === this.data.trainMode) return;
    this._trainCodes = '';
    this.setData({ trainMode: mode, trainFeedback: '', trainPills: [] });
    this.savePrefs();
    this.newQuestion();
  },
  setTrainScope(e) {
    const id = e.currentTarget.dataset.id;
    this._trainCodes = '';
    this.setData({ trainScope: id, stat: { right: 0, total: 0, streak: 0 }, trainFeedback: '', trainPills: [] });
    this.savePrefs();
    this.newQuestion();
  },
  newQuestion() {
    const pool = SCOPES[this.data.trainScope] || SCOPES.letters;
    const ch = pool[Math.floor(Math.random() * pool.length)];
    const code = codec.MORSE[ch] || '';
    const listen = this.data.trainMode === 'listen';
    this.setData({
      trainTarget: ch,
      trainOptions: pickOptions(this.data.trainScope, ch),
      trainPills: [],
      trainHint: listen ? '正在播放一个字符的电码…' : '用下方电键拍出这个字符：' + ch,
      trainFeedback: '',
      trainRight: false
    });
    this._trainCodes = '';
    if (listen) this.playQuestionCode(code);
  },
  // 播放目标字符电码（听音识字）
  playQuestionCode(code) {
    const unit = this.data.unit;
    if (this.data.soundOn) {
      audio.prepare(unit, (ok) => {
        this.setData({ audioOff: !ok });
        this.replayQuestion(ok);
      });
    } else {
      this.replayQuestion(false);
    }
  },
  replayQuestion(withSound) {
    const code = codec.MORSE[this.data.trainTarget] || '';
    const unit = this.data.unit;
    const syms = code.split('');
    const step = (i) => {
      if (i >= syms.length) {
        this.setData({ trainHint: '从下面候选里选出听到的字符', lamp: '' });
        return;
      }
      const kind = syms[i] === '-' ? 'dash' : 'dot';
      this.setData({ lamp: kind });
      if (withSound) audio.play(kind); else this.buzz();
      this.tick(() => step(i + 1), (kind === 'dash' ? unit * 3 : unit) + unit);
    };
    this.setData({ trainHint: '正在播放：' + syms.length + ' 个符号' });
    step(0);
  },
  replayAudio() {
    this.setData({ trainHint: '正在播放，仔细听…' });
    this.playQuestionCode(codec.MORSE[this.data.trainTarget] || '');
  },
  // 听音识字：点候选作答
  answerOption(e) {
    const pick = e.currentTarget.dataset.ch;
    this.judge(pick === this.data.trainTarget, pick);
  },
  // 看字拍发：走同一块电键，但电码落在训练态（停顿窗口内可慢慢按）
  trainPushSymbol(kind, sounded) {
    if (this._trainCodes.length >= CODE_MAX) return;
    const next = this._trainCodes + (kind === 'dash' ? '-' : '.');
    this._trainCodes = next;
    this.feedback(kind, sounded);
    this.setData({ trainPills: pillsOf(next) });
    if (this._trainIdle) clearTimeout(this._trainIdle);
    // 停顿窗口走完即判定对错
    this._trainIdle = this.tick(() => {
      const target = codec.MORSE[this.data.trainTarget] || '';
      this.judge(this._trainCodes === target, this._trainCodes);
    }, this.data.gapMs);
  },
  // 统一判分：答对绿闪 + 轻振动，答错红闪 + 提示正确电码
  judge(right, given) {
    if (this._trainIdle) { clearTimeout(this._trainIdle); this._trainIdle = null; }
    const target = this.data.trainTarget;
    const code = codec.MORSE[target] || '';
    const stat = this.data.stat;
    const next = {
      right: stat.right + (right ? 1 : 0),
      total: stat.total + 1,
      streak: right ? stat.streak + 1 : 0
    };
    const shown = given === undefined ? '' : String(given);
    this.setData({
      stat: next,
      trainRight: right,
      trainFeedback: right
        ? '答对了：' + target + ' = ' + code
        : '答错了：' + (this.data.trainMode === 'send' ? '你拍了 ' + shown + '，' : '') + '正确答案 ' + target + ' = ' + code,
      trainPills: []
    });
    if (right) this.buzz(); else wx.showToast({ title: '再听一次，注意点划长度', icon: 'none' });
    this._trainCodes = '';
    this.tick(() => this.newQuestion(), 1200);
  },
  trainAgain() { this.newQuestion(); },

  /* ---------- 通用复制 / 清空 ---------- */
  copyField(e) {
    const text = e.currentTarget.dataset.text;
    if (!text) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copiedField', 1200, text);
  },
  clearCodec() {
    this.setData({ mText: '', mCode: '', mDecodeIn: '', mDecodeOut: '', mDecodeNote: '' });
  },
  noop() {}
});
