// 谁是卧底工具页：只做本游戏自己的发词与揭示逻辑，不把业务塞进首页。
// 联机模型（无后端 / 种子确定性发牌）：
//   先选模式（卧底 / 白鹅）→ 创建或加入房间。房主设定人数与特殊数后生成「完整房间码」；
//   该码把「模式 + 人数 + 特殊数 + 随机种子」打包成一串，加入方只需粘贴这一个码即可完整还原，
//   无需也不能再手动改人数/卧底数——各端凭同一个完整码本地推导出完全一致的牌组与身份。
//   两套模式的房间码互不通用（模式已编码进码内），白鹅码只能在白鹅局用，反之亦然。
//   身份/词语由房间码全局决定；「谁坐哪个座位、叫什么昵称」是本机与线下信息（无后端不做全局同步）。
const tools = require('../../../data/tools');
const storage = require('../../../utils/storage');
const deck = require('../../../utils/deck-engine');
const pairs = require('./undercover-data').pairs;

// 人数下限 3（至少 1 特殊 + 2 平民才有意义），上限受座位池 MAX_SEATS 约束。
const MIN_PLAYERS = 3;
const MAX_PLAYERS = deck.MAX_SEATS;

// 揭示需要长按满 3 秒，防误触提前亮出答案。
const REVEAL_HOLD_MS = 3000;

// 随机昵称兜底：微信昵称获取失败/为空时使用，避免房间出现空位。
const RANDOM_PREFIX = ['吃瓜', '路人', '神探', '戏精', '小透明', '气氛组', '福尔摩斯', '卧底克星', '侦探', '吃面'];

// 把任意输入安全转成 [min,max] 之间的整数，非法/越界回落到 fallback。
function clampInt(value, min, max, fallback) {
  const n = parseInt(value, 10);
  if (isNaN(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

// 统一校正人数与特殊人数：人数 3-12、特殊（卧底/白鹅）≥1、且 ≤ 人数-2（至少留 2 名平民）。
// 仅用于「创建房间」的步进器；加入方参数完全来自房间码解析，不走这里。
function normalizeCounts(playerCount, specialCount) {
  const p = clampInt(playerCount, MIN_PLAYERS, MAX_PLAYERS, 6);
  const s = clampInt(specialCount, 1, p - 2, 1);
  return { p, s };
}

// 找一个昵称最小的空座位（0 起）。无后端下本机一般只占一座，新建时即落 0 号最小位。
function firstEmptySeat(members) {
  for (let i = 0; i < members.length; i++) {
    if (!members[i]) return i;
  }
  return members.length - 1;
}

Page({
  data: {
    stage: 'mode',        // mode 模式选择 | home 首页 | room 房间 | card 我的牌 | reveal 揭示
    gameMode: '',         // 'spy' 卧底模式 | 'blank' 白鹅模式
    specialName: '',      // 特殊角色名：卧底 / 白鹅（随模式变化，供文案复用）
    homeMode: 'create',   // create 创建 | join 加入
    isFavorite: false,

    // 创建表单（只有房主能设人数/特殊数）
    playerCount: 6,
    specialCount: 1,

    // 加入表单（仅需一个房间码，人数/特殊数由码内解析得到）
    joinCode: '',

    // 房间上下文
    room: null,           // { code, playerCount, specialCount }
    fingerprint: '',
    themeName: '',
    members: [],          // 座位昵称数组，下标即座位号；无后端下一般只有本机座位有昵称
    mySeat: 0,
    myName: '',

    // 我的牌
    revealed: false,
    currentRole: '',
    currentWord: '',

    // 揭示
    result: null,
    revealHolding: false,  // 长按揭示进度条是否正在填充
    copied: false
  },

  onLoad(query) {
    this.refreshFavorite();
    // 分享卡片进入：query 携带完整房间码，解析后预选模式并进入「加入」表单（人数/特殊数取自码内）。
    if (query && query.roomCode) {
      const parsed = deck.parseRoomCode(query.roomCode);
      if (parsed.ok) {
        this.setData({
          gameMode: parsed.mode,
          specialName: parsed.mode === 'blank' ? '白鹅' : '卧底',
          homeMode: 'join',
          stage: 'home',
          joinCode: parsed.code
        });
        return;
      }
    }
    // 普通进入：若有进行中的会话（如 App 被系统回收后重进）则恢复到对应模式与房间；否则从模式选择开始。
    const session = storage.getGameSession();
    if (session && session.code) {
      const gameMode = session.mode === 'blank' ? 'blank' : 'spy';
      this.setData({ gameMode, specialName: gameMode === 'blank' ? '白鹅' : '卧底' });
      this.enterRoom(session.code, session.playerCount, session.specialCount, gameMode,
        { mySeat: session.mySeat || 0, myName: session.myName || '' });
    }
  },

  onShow() {
    this.refreshFavorite();
  },

  onUnload() {
    // 手势/系统返回只是暂时离开：只清长按计时器，保留会话，下次进入自动恢复到原阶段（相当于返回上一层）。
    // 真正退出并清理由页面内「结束本局 / 退出」按钮 quitGame 显式触发。
    this.clearRevealTimer();
  },

  refreshFavorite() {
    this.setData({ isFavorite: storage.isFavorite('undercover') });
  },

  toggleFavorite() {
    const tool = tools.find(item => item.id === 'undercover');
    try {
      const result = storage.toggleFavorite(tool);
      this.setData({ isFavorite: result.added });
      wx.showToast({ title: result.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) {
      wx.showToast({ title: '收藏保存失败', icon: 'none' });
    }
  },

  /* ---------- 模式选择（第一步） ---------- */

  // 需求：进入工具先选「卧底模式 / 白鹅模式」，再去创建/加入。切换模式会重置表单。
  selectMode(e) {
    const gameMode = e.currentTarget.dataset.mode === 'blank' ? 'blank' : 'spy';
    this.setData({
      gameMode,
      specialName: gameMode === 'blank' ? '白鹅' : '卧底',
      stage: 'home',
      homeMode: 'create',
      playerCount: 6,
      specialCount: 1,
      joinCode: ''
    });
  },

  // 返回模式选择（仅切换视图，不动房间数据）。
  backToMode() {
    this.setData({ stage: 'mode' });
  },

  /* ---------- 首页：创建 / 加入 切换与人数校正 ---------- */

  setHomeMode(e) {
    this.setData({ homeMode: e.currentTarget.dataset.mode });
  },

  stepPlayers(e) {
    const c = normalizeCounts(this.data.playerCount + Number(e.currentTarget.dataset.delta), this.data.specialCount);
    this.setData({ playerCount: c.p, specialCount: c.s });
  },

  stepSpecial(e) {
    const c = normalizeCounts(this.data.playerCount, this.data.specialCount + Number(e.currentTarget.dataset.delta));
    this.setData({ playerCount: c.p, specialCount: c.s });
  },

  onJoinCodeInput(e) {
    // 房间码统一大写、去空格，所见即所存，避免大小写/空格导致解析或种子不一致。
    this.setData({ joinCode: e.detail.value.toUpperCase().replace(/\s/g, '') });
  },

  createRoom() {
    const { playerCount, specialCount, gameMode } = this.data;
    if (playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS || specialCount > playerCount - 2) {
      wx.showToast({ title: '需至少 2 名平民', icon: 'none' });
      return;
    }
    // 房主生成「完整房间码」：模式 + 人数 + 特殊数 + 随机种子都编码进去，分享即所求。
    const code = deck.generateRoomCode({ mode: gameMode, playerCount, specialCount });
    this.resolveName(name => {
      const members = new Array(playerCount).fill('');
      const mySeat = firstEmptySeat(members);
      this.persistRoom(code, playerCount, specialCount, mySeat, name, gameMode);
      this.enterRoom(code, playerCount, specialCount, gameMode, { mySeat, myName: name });
    });
  },

  // 加入方：只需一个房间码。解析成功即拿到模式/人数/特殊数，据此建房；无需再手动设置。
  joinRoom() {
    const parsed = deck.parseRoomCode(this.data.joinCode);
    if (!parsed.ok) {
      wx.showToast({ title: '房间码无效', icon: 'none' });
      return;
    }
    // 房间码已含模式：以码内模式为准（白鹅码进白鹅局），避免与预选模式不一致。
    const { mode, playerCount, specialCount, code } = parsed;
    const specialName = mode === 'blank' ? '白鹅' : '卧底';
    this.setData({ gameMode: mode, specialName });
    this.resolveName(name => {
      const members = new Array(playerCount).fill('');
      const mySeat = firstEmptySeat(members);
      this.persistRoom(code, playerCount, specialCount, mySeat, name, mode);
      this.enterRoom(code, playerCount, specialCount, mode, { mySeat, myName: name });
    });
  },

  /* ---------- 房间上下文构建（核心一致性所在） ---------- */

  enterRoom(code, playerCount, specialCount, gameMode, opts) {
    const assignment = deck.buildAssignment(code, pairs, gameMode);
    // 卧底模式：特殊位作卧底；白鹅模式：特殊位作白鹅。二者互斥，另一类为 0。
    const roles = gameMode === 'blank'
      ? deck.assignRoles(assignment.seatPermutation, playerCount, 0, specialCount)
      : deck.assignRoles(assignment.seatPermutation, playerCount, specialCount, 0);
    this._assignment = assignment;
    this._spySeats = roles.spySeats;
    this._blankSeats = roles.blankSeats;

    const mySeat = clampInt(opts.mySeat, 0, playerCount - 1, 0);
    const myName = opts.myName || this.randomName();
    const members = new Array(playerCount).fill('');
    members[mySeat] = myName;

    this.setData({
      stage: 'room',
      gameMode,
      specialName: gameMode === 'blank' ? '白鹅' : '卧底',
      room: { code: assignment.code, playerCount, specialCount },
      fingerprint: deck.fingerprint(assignment),
      themeName: assignment.theme,
      members,
      mySeat,
      myName,
      revealed: false,
      revealHolding: false,
      result: null
    });
  },

  persistRoom(code, playerCount, specialCount, mySeat, myName, mode) {
    try {
      storage.saveGameSession({ code, playerCount, specialCount, mode: mode || this.data.gameMode, mySeat, myName });
    } catch (e) {
      wx.showToast({ title: '保存房间失败', icon: 'none' });
    }
  },

  syncSession() {
    const room = this.data.room;
    if (!room) return;
    this.persistRoom(room.code, room.playerCount, room.specialCount, this.data.mySeat, this.data.myName, this.data.gameMode);
  },

  // 某座位的角色与所见词语：卧底看卧底词、白鹅无词、平民看平民词。
  roleForSeat(seat) {
    if (deck.hasSeat(this._spySeats, seat)) return { roleLabel: '卧底', word: this._assignment.spy, isSpy: true, isBlank: false };
    if (deck.hasSeat(this._blankSeats, seat)) return { roleLabel: '白鹅', word: '', isSpy: false, isBlank: true };
    return { roleLabel: '平民', word: this._assignment.common, isSpy: false, isBlank: false };
  },

  /* ---------- 房间页：复制 / 分享 / 座位 / 昵称 ---------- */

  copyCode() {
    if (!this.data.room) return;
    storage.copyAndFlash(this.data.room.code, this, 'copied');
  },

  // 点击空位把我落座到该位置；点自己当前座位不响应。切换时带走昵称、清空原座位。
  onPickSeat(e) {
    const idx = Number(e.currentTarget.dataset.index);
    if (idx === this.data.mySeat) return;
    const members = this.data.members.slice();
    members[this.data.mySeat] = '';
    members[idx] = this.data.myName;
    this.setData({ mySeat: idx, members });
    this.syncSession();
  },

  // 昵称输入框（type=nickname，可一键带入微信昵称）；改动即时写回当前座位。
  onMyNameInput(e) {
    const value = e.detail.value;
    const members = this.data.members.slice();
    members[this.data.mySeat] = value;
    this.setData({ myName: value, members });
    this.syncSession();
  },

  randomizeName() {
    const name = this.randomName();
    const members = this.data.members.slice();
    members[this.data.mySeat] = name;
    this.setData({ myName: name, members });
    this.syncSession();
  },

  randomName() {
    return RANDOM_PREFIX[Math.floor(Math.random() * RANDOM_PREFIX.length)] + (Math.floor(Math.random() * 90) + 10);
  },

  // 优先取微信昵称；getUserProfile 需用户手势触发，失败/为空/无 API 时回退随机昵称。
  resolveName(cb) {
    const fallback = this.randomName();
    if (typeof wx.getUserProfile !== 'function') { cb(fallback); return; }
    wx.getUserProfile({
      desc: '用于在房间内展示你的昵称',
      success: res => {
        const n = res && res.userInfo && res.userInfo.nickName;
        cb(n && n.trim() ? n.trim() : fallback);
      },
      fail: () => cb(fallback)
    });
  },

  viewMyCard() {
    const info = this.roleForSeat(this.data.mySeat);
    this.setData({ stage: 'card', revealed: false, currentRole: info.roleLabel, currentWord: info.word });
  },

  revealCard() {
    if (this.data.revealed) return;
    this.setData({ revealed: true });
  },

  backToRoom() {
    this.setData({ stage: 'room' });
  },

  /* ---------- 揭示：长按 3 秒防误触 ---------- */

  clearRevealTimer() {
    if (this._revealTimer) { clearTimeout(this._revealTimer); this._revealTimer = null; }
  },

  // 手指按下开始长按计时并启动进度条动画；满 3 秒才真正揭示。
  startRevealHold() {
    if (this.data.stage !== 'room') return;
    this.clearRevealTimer();
    this.setData({ revealHolding: true });
    this._revealTimer = setTimeout(() => {
      this._revealTimer = null;
      this.setData({ revealHolding: false });
      this.doRevealAll();
    }, REVEAL_HOLD_MS);
  },

  // 提前松手则取消：进度条回退，并提示需长按满 3 秒。
  cancelRevealHold() {
    if (this._revealTimer) {
      this.clearRevealTimer();
      if (this.data.revealHolding) {
        this.setData({ revealHolding: false });
        wx.showToast({ title: '需长按 3 秒才能揭示', icon: 'none' });
      }
    }
  },

  doRevealAll() {
    this.buildResult();
    this.setData({ stage: 'reveal' });
  },

  // 结束本局 / 退出：清除会话与房间码、昵称等信息，回到模式选择重新开始。
  quitGame() {
    this.clearRevealTimer();
    storage.clearGameSession();
    this._assignment = null;
    this._spySeats = null;
    this._blankSeats = null;
    this.setData({
      stage: 'mode', gameMode: '', specialName: '', homeMode: 'create', room: null, members: [],
      mySeat: 0, myName: '', fingerprint: '', themeName: '', revealed: false, revealHolding: false,
      currentRole: '', currentWord: '', result: null,
      playerCount: 6, specialCount: 1, joinCode: ''
    });
  },

  /* ---------- 揭示页：亮出词对与全员身份 ---------- */

  buildResult() {
    const a = this._assignment;
    const rows = [];
    for (let seat = 0; seat < this.data.room.playerCount; seat++) {
      const info = this.roleForSeat(seat);
      rows.push({
        seat,
        name: this.data.members[seat] || '—',
        roleLabel: info.roleLabel,
        word: info.word || '（白鹅·无词）',
        isSpy: info.isSpy,
        isBlank: info.isBlank
      });
    }
    this.setData({ result: { common: a.common, spy: a.spy, rows } });
  },

  // 开下一局：同一批人换一副牌——沿用模式/人数/特殊数生成新的完整房间码，保留我的座位、昵称。
  nextRound() {
    const { playerCount, specialCount } = this.data.room;
    const code = deck.generateRoomCode({ mode: this.data.gameMode, playerCount, specialCount });
    this.persistRoom(code, playerCount, specialCount, this.data.mySeat, this.data.myName, this.data.gameMode);
    this.enterRoom(code, playerCount, specialCount, this.data.gameMode, { mySeat: this.data.mySeat, myName: this.data.myName });
    wx.showToast({ title: '新的一局已就绪', icon: 'none' });
  },

  /* ---------- 分享：完整房间码自带全部参数 ---------- */

  onShareAppMessage() {
    const room = this.data.room;
    if (room) {
      return {
        title: (this.data.gameMode === 'blank' ? '谁是白鹅' : '谁是卧底') + '！房间码 ' + room.code + '（' + room.playerCount + ' 人局）',
        path: '/pages/tools/undercover/undercover?roomCode=' + room.code
      };
    }
    return { title: '藏宝侠 · 谁是卧底 / 谁是白鹅，同一个房间码就是同一副牌', path: '/pages/tools/undercover/undercover' };
  }
});
