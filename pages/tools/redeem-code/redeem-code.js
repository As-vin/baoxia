// 兑换码提取：把攻略帖、群公告里复制来的一整段文本，拆成一条条能直接粘进游戏的兑换码。
// 立项依据（开发设计规范 1.1 五问）：多源混排文本的精准抽取是确定性算法的活 —— 大模型会漏行、
// 会把 mvp666 写成 MVP666、会把「钻石/资源类码」这种小标题当码名，而漏一个码就是少领一份奖励；
// 同时它能吃聊天文件、能出 TXT 与纯名单、名单可沉淀本机，属 A 档。
// 判定规则全部收在同目录 redeem-spec.js（纯函数、node 可断言），页面只管输入、分档渲染和出口。
const storage = require('../../../utils/storage');
const spec = require('./redeem-spec');

const TOOL_ID = 'redeem-code';
const PAGE = 60;             // 一屏先渲染 60 条，其余走「继续显示」（贴几百条也不会卡）
const CAP = 20000;           // 输入字符上限，防误粘整篇长文把渲染层拖死
// 示例与首次默认输入：只给一句引导文案，不塞真实码样（避免用户误以为是待提取内容）
const EXAMPLE = '快来粘贴提取词吧';
const CACHE_VER = 2;         // 缓存版本号——示例内容变了就得升，旧缓存的 input 直接作废

// 分档标签页：确定 / 疑似 / 剔除（口径与批量核验的三档一致，用户不用重新学）
const TABS = [{ k: 'a', name: '确定是码' }, { k: 'b', name: '疑似待核' }, { k: 'c', name: '已剔除' }];
// 整份复制的分隔方式：WXML 里写不出换行转义，取值与选中态都在 js 侧拼好再渲染
const SEPS = [{ v: '\n', name: '每行一个' }, { v: ',', name: '逗号分隔' }, { v: '、', name: '顿号分隔' }, { v: ' ', name: '空格分隔' }];

Page({
  data: {
    isFavorite: false,
    input: EXAMPLE,
    split: 'auto',            // auto = 行内再按分隔符切；line = 严格一行一条
    loose: false,             // 宽松：疑似也并入结果名单
    dedupe: true,             // 去重：mvp666 与 MVP666 并成一条
    tab: 'a',
    tabs: TABS,
    q: '',                    // 关键词过滤（只看含某字的那几条）
    rows: [], moreCount: 0, shown: PAGE, shownCap: PAGE,
    st: { a: 0, b: 0, c: 0, raw: 0, dup: 0 },
    sep: '\n',
    seps: SEPS,
    err: '', busy: false,
    copiedCode: '',
    copiedAll: false,
    copiedNumbered: false
  },

  onLoad() {
    this.refreshFavorite();
    const cache = storage.getToolCache(TOOL_ID) || {};
    this.picked = Array.isArray(cache.picked) ? cache.picked : [];
    this.dropped = Array.isArray(cache.dropped) ? cache.dropped : [];
    // 缓存版本号对不上（示例换过），input 回退到 EXAMPLE，不让旧样本继续占着
    const cachedInput = cache.ver === CACHE_VER && typeof cache.input === 'string' && cache.input
      ? cache.input.slice(0, CAP) : EXAMPLE;
    this.setData({
      input: cachedInput,
      split: cache.split || 'auto', loose: !!cache.loose, dedupe: cache.dedupe !== false, tab: cache.tab || 'a'
    }, () => this.run());
  },
  onShow() { this.run(); },
  onUnload() { this.saveNow(); },
  onReachBottom() { this.more(); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find((item) => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  // 草稿与人工判定一起落本机：兑换码不敏感，回来接着挑比重新粘一次省事
  saveNow() {
    try {
      storage.setToolCache(TOOL_ID, {
        ver: CACHE_VER, input: (this.data.input || '').slice(0, CAP), split: this.data.split,
        loose: this.data.loose, dedupe: this.data.dedupe, tab: this.data.tab,
        picked: this.picked || [], dropped: this.dropped || []
      });
    } catch (e) { /* 存不下不影响本次提取 */ }
  },

  /* ---------- 输入与选项 ---------- */
  onInput(e) {
    const v = e.detail.value;
    this.setData({ input: v });
    clearTimeout(this._t);                    // 逐字输入时别每键重算一遍
    this._t = setTimeout(() => this.run(), 160);
  },
  setSplit(e) { this.setData({ split: e.currentTarget.dataset.v }, () => { this.saveNow(); this.run(); }); },
  setTab(e) { this.setData({ tab: e.currentTarget.dataset.k, shown: PAGE }, () => { this.saveNow(); this.render(); }); },
  toggleLoose() { this.setData({ loose: !this.data.loose }, () => { this.saveNow(); this.run(); }); },
  toggleDedupe() { this.setData({ dedupe: !this.data.dedupe }, () => { this.saveNow(); this.run(); }); },
  onQ(e) { this.setData({ q: e.detail.value, shown: PAGE }, () => this.render()); },
  setSep(e) { this.setData({ sep: e.currentTarget.dataset.v }); },

  /* ---------- 提取与渲染 ---------- */
  run() {
    const r = spec.extract(this.data.input, {
      split: this.data.split, loose: this.data.loose, dedupe: this.data.dedupe,
      picked: this.picked || [], dropped: this.dropped || []
    });
    this._res = r;
    this.setData({ st: r.stats }, () => this.render());
    this.saveNow();
  },
  // 当前档 + 关键词过滤 → 视图行（选中态与拼接都在 js 侧算好，WXML 里不能调方法）
  render() {
    const r = this._res || { list: [], codes: [], maybe: [], noise: [] };
    const src = this.data.tab === 'b' ? r.maybe : this.data.tab === 'c' ? r.noise : r.list;
    const q = (this.data.q || '').trim();
    const all = src.filter((x) => !q || x.code.indexOf(q) >= 0).map((x, i) => ({
      i, seq: i + 1, code: x.code, tag: x.tag, why: x.why, note: x.note,
      also: x.also && x.also.length ? x.also.join(' / ') : '', n: x.n, level: x.level, line: x.line
    }));
    this._all = all;
    const shown = Math.min(this.data.shown || PAGE, all.length);
    this.setData({ rows: all.slice(0, shown), moreCount: Math.max(0, all.length - shown) });
  },
  more() {
    if (!this.data.moreCount) return;
    this.setData({ shown: Math.min(this.data.shown + PAGE, (this._all || []).length) }, () => this.render());
  },

  /* ---------- 人工改判：规则误杀的码一键捞回，混进来的说明一键踢掉 ---------- */
  markPick(e) { this.move(e, true); },
  markDrop(e) { this.move(e, false); },
  // 改判记的是 normKey（大小写与空白归一），所以同一码的几种写法会一起改判，不会只翻其中一条
  move(e, toA) {
    const i = Number(e.currentTarget.dataset.i);
    const code = (this._all || []).filter((x) => x.i === i)[0];
    if (!code) return;
    const key = spec.normKey(code.code);
    const arr = toA ? 'picked' : 'dropped';
    const other = toA ? 'dropped' : 'picked';
    if (this[arr].indexOf(key) < 0) this[arr] = this[arr].concat([key]);
    this[other] = this[other].filter((k) => k !== key);
    this.setData({ err: '' });
    this.run();
    wx.showToast({ title: toA ? '已收进结果' : '已剔出结果', icon: 'none' });
  },
  resetMarks() {
    if (!(this.picked || []).length && !(this.dropped || []).length) { wx.showToast({ title: '没有人工改判过', icon: 'none' }); return; }
    const self = this;
    wx.showModal({
      title: '清空人工改判',
      content: '你手动收下 / 剔除过的条目会退回规则判定结果',
      success: (r) => {
        if (!r.confirm) return;
        self.picked = []; self.dropped = [];
        self.run();
      }
    });
  },

  /* ---------- 出口：逐条复制 / 整份复制 / 导出 TXT / 导回输入 ---------- */
  copyOne(e) {
    const code = e.currentTarget.dataset.code || '';
    if (!code) return;
    storage.copyAndFlash(code, this, 'copiedCode', 1200, code);
  },
  copyAll() {
    const list = (this._res && this._res.list) || [];
    if (!list.length) { wx.showToast({ title: '还没有提取到码', icon: 'none' }); return; }
    const txt = spec.toText(list, this.data.sep);
    storage.copyAndFlash(txt, this, 'copiedAll');
  },
  copyNumbered() {
    const list = (this._res && this._res.list) || [];
    if (!list.length) { wx.showToast({ title: '还没有提取到码', icon: 'none' }); return; }
    const txt = spec.toNumbered(list);
    storage.copyAndFlash(txt, this, 'copiedNumbered');
  },
  // 结果当输入：只把确认的码丢回输入区，方便接着做去重/排序等二次处理
  toInput() {
    const list = (this._res && this._res.list) || [];
    if (!list.length) { wx.showToast({ title: '还没有提取到码', icon: 'none' }); return; }
    this.setData({ input: spec.toText(list, '\n'), tab: 'a', shown: PAGE }, () => this.run());
    wx.showToast({ title: '已把 ' + list.length + ' 个码转成输入', icon: 'none' });
  },

  // 导出 TXT：写本机临时文件再发到会话，任一步失败都退回剪贴板（规范 5.6，不让用户白忙）
  exportTxt() {
    const list = (this._res && this._res.list) || [];
    if (!list.length) { wx.showToast({ title: '还没有提取到码', icon: 'none' }); return; }
    if (this._busy) return;
    this._busy = true;
    this.setData({ busy: true });
    wx.showLoading({ title: '生成 TXT', mask: true });
    const self = this;
    const txt = spec.toTxt('兑换码', this._res);
    const name = '兑换码-' + Date.now() + '.txt';
    const path = wx.env.USER_DATA_PATH + '/' + name;
    if (!wx.shareFileMessage) { this.degrade(txt, 'nosupport'); return; }
    wx.getFileSystemManager().writeFile({
      filePath: path, data: txt, encoding: 'utf8',
      success: () => {
        wx.shareFileMessage({
          filePath: path, fileName: name,
          success: () => { self.unbusy(); wx.showToast({ title: '已发到会话', icon: 'none' }); },
          fail: (e) => self.degrade(txt, e && e.errMsg)
        });
      },
      fail: (e) => self.degrade(txt, e && e.errMsg)
    });
  },
  degrade(txt, errMsg) {
    const s = String(errMsg || '');
    this.unbusy();
    const t = /nosupport/.test(s) ? '当前微信不支持发送文件' : '导出文件失败';
    wx.setClipboardData({
      data: txt,
      complete: () => wx.showModal({
        title: t, content: '已把这份名单复制到剪贴板，可粘贴到备忘录或聊天里存成 .txt。' + (s && s.length <= 90 ? '（原因：' + s + '）' : ''),
        showCancel: false, confirmText: '知道了'
      })
    });
  },
  unbusy() { this._busy = false; this.setData({ busy: false }); try { wx.hideLoading(); } catch (e) {} },

  /* ---------- 从聊天文件读一段进来（攻略帖存成 txt/md 的情况） ---------- */
  importFile() {
    const self = this;
    wx.chooseMessageFile({
      count: 1, type: 'file',
      success: (r) => {
        const f = r.tempFiles[0];
        if (f.size > 2 * 1024 * 1024) { self.setData({ err: '文件超过 2MB，先用记事本拆小再导入' }); return; }
        wx.getFileSystemManager().readFile({
          filePath: f.path, encoding: 'utf8',
          success: (res) => {
            const txt = String(res.data || '').slice(0, CAP);
            if (!txt.trim()) { self.setData({ err: '文件里没读到文本内容（只支持 TXT / MD / CSV 这类文本文件）' }); return; }
            self.setData({ input: txt, err: '', shown: PAGE }, () => self.run());
            wx.showToast({ title: '已读入 ' + txt.length + ' 字', icon: 'none' });
          },
          fail: () => self.setData({ err: '读取失败：只支持文本类文件（加密表格读不出内容）' })
        });
      },
      fail: (e) => { const s = String((e && e.errMsg) || ''); if (!/cancel/i.test(s)) self.setData({ err: s || '没选中文件' }); }
    });
  },

  loadExample() { this.picked = []; this.dropped = []; this.setData({ input: EXAMPLE, shown: PAGE }, () => this.run()); },
  clearAll() {
    this.picked = []; this.dropped = [];
    this.setData({ input: '', q: '', shown: PAGE, err: '' }, () => this.run());
  }
});
