// 笑话大全：内置笑话库分类浏览（从《这些年,微信流传的微笑话.epub》精选 80 条）+ 卡片/列表双视图 + 用户自定义笑话
// （手写/编辑/删除、从微信聊天 txt 导入），本地缓存持久化；内置条目支持收藏、复制与转发给好友。
// 踩坑提示：wx.chooseMessageFile 不传 extension 过滤（部分机型过滤后列表为空），选完再校验扩展名。
const storage = require('../../../utils/storage');
const data = require('./jokes-data');

const TOOL_ID = 'jokes';
const MAX_CUSTOM = 500; // 自定义上限，超出提示先清理，避免撑爆本地缓存
const BATCH = 20;       // 列表视图分批渲染，避免一次铺完整库

// 内置 + 自定义合并为浏览列表；分类过滤在内存完成，80 条量级无需索引。
// 自定义笑话统一 cat:'mine'，只在「全部/我的」中出现，不混入内置分类。
function buildList(cat, custom) {
  if (cat === 'mine') return custom.slice().reverse(); // 新添加的在前
  if (cat === 'all') return data.jokes.concat(custom);
  return data.jokes.filter(function (j) { return j.cat === cat; });
}

// 分类页签带条数；数据里没货的分类不上页签，避免点进去只有一个空态
function buildChips(custom) {
  const count = function (id) {
    if (id === 'all') return data.jokes.length + custom.length;
    return data.jokes.filter(function (j) { return j.cat === id; }).length;
  };
  const cats = data.categories.filter(function (c) { return count(c.id) > 0; });
  return [{ id: 'all', name: '全部', n: count('all') }]
    .concat(cats.map(function (c) { return { id: c.id, name: c.name, n: count(c.id) }; }))
    .concat([{ id: 'fav', name: '♥ 收藏', n: 0 }, { id: 'mine', name: '我的', n: custom.length }]);
}

// 随机起始条：连续两次落在同一条时再抽一次，避免切分类看着像没动
function pickStart(list, lastId) {
  if (!list.length) return 0;
  let i = Math.floor(Math.random() * list.length);
  if (list.length > 1 && lastId && list[i].id === lastId) {
    i = (i + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
  }
  return i;
}

Page({
  data: {
    isFavorite: false,
    chips: buildChips([]),
    cat: 'all',
    view: 'card',       // card 单条浏览 | list 全量列表（搜索 + 分批追加）
    keyword: '',
    listShown: [],      // 列表视图当前批（含 catName）
    listTotal: 0,       // 列表视图命中总数
    cur: null,          // 当前笑话 {id, cat, text, mine}
    flip: 'ja',         // 翻牌动画类交替（ja/jb），同名 animation 不重播故需两类轮换
    pos: 0,             // 1 基位置
    total: 0,
    mineList: [],       // 「我的」面板列表（含编辑/删除按钮）
    showAdd: false,
    addText: '',
    editId: '',         // 非空表示编辑已有自定义笑话
    favCount: 0,
    errorMsg: '',
    copied: false
  },

  onLoad(query) {
    this.refreshFavorite();
    this.loadStore();
    const q = query || {};
    // 从好友转发的卡片链接进来：定位到那一条
    if (q.j) {
      const all = data.jokes.concat(this._custom);
      const idx = all.findIndex(function (j) { return j.id === q.j; });
      if (idx >= 0) {
        this._list = all;
        this.setData({ cat: 'all', chips: buildChips(this._custom) });
        this.showAt(idx);
        return;
      }
    }
    this.gotoCat('all');
    if (q.r) this.random();
  },
  onShow() { this.refreshFavorite(); },

  // 转发给好友：卡片态带上当前这条的直达链接，其余入口进页随机一条
  onShareAppMessage() {
    const cur = this.data.cur;
    if (cur && cur.id.charAt(0) === 'j') {
      const head = cur.text.split(String.fromCharCode(10))[0].slice(0, 18);
      return { title: head + '……后面更好笑', path: '/pkg-ref-life/pages/jokes/jokes?j=' + cur.id };
    }
    return { title: '攒了一兜子笑话，点开乐一下', path: '/pkg-ref-life/pages/jokes/jokes?r=1' };
  },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  /* ---------- 本地缓存：自定义笑话与喜欢 ---------- */

  loadStore() {
    const cache = storage.getToolCache(TOOL_ID) || {};
    this._custom = Array.isArray(cache.custom) ? cache.custom.filter(function (j) { return j && j.id && j.text; }) : [];
    const rawFav = Array.isArray(cache.fav) ? cache.fav : [];
    // 收藏的 id 先洗一遍：内置笑话库换血后，旧 id 可能已不存在，不能计进收藏数
    this._fav = rawFav.filter(function (id) {
      return data.jokes.some(function (j) { return j.id === id; }) ||
        this._custom.some(function (j) { return j.id === id; });
    }, this);
    this._favJokes = this._fav.map(function (id) {
      return data.jokes.filter(function (j) { return j.id === id; })[0] ||
        this._custom.filter(function (j) { return j.id === id; })[0];
    }, this).filter(Boolean);
    this.setData({
      favCount: this._fav.length,
      mineList: this.wrapMine(),
      chips: buildChips(this._custom)
    });
    if (this._fav.length !== rawFav.length) this.saveStore();
  },
  saveStore() {
    storage.setToolCache(TOOL_ID, { custom: this._custom, fav: this._fav });
  },
  wrapMine() {
    return this._custom.slice().reverse().map(function (j) { return { id: j.id, text: j.text }; });
  },

  /* ---------- 分类切换与浏览 ---------- */

  setCat(e) { this.gotoCat(e.currentTarget.dataset.cat); },

  gotoCat(cat) {
    this._list = cat === 'fav' ? this._favJokes.slice() : buildList(cat, this._custom);
    this.setData({ cat: cat, view: 'card', errorMsg: this._list.length ? '' : (cat === 'fav' ? '还没有喜欢的笑话，点卡片右下角 ♡ 收集' : '这个分类暂时没有笑话'), pos: 0, total: this._list.length });
    if (cat === 'mine' || !this._list.length) { this.setData({ cur: null }); return; }   // 空列表必须清掉卡片，否则上个分类那条会留着误导人
    // 起始条随机：进页、切分类都像重新抽一张，不再永远停在第一条
    this.showAt(pickStart(this._list, this.data.cur && this.data.cur.id));
  },

  /* ---------- 列表视图：吸顶搜索全量内置+自定义 ---------- */

  switchView() {
    const view = this.data.view === 'card' ? 'list' : 'card';
    this.setData({ view });
    if (view === 'list') this.buildShown();
  },
  onKey(e) { this.setData({ keyword: e.detail.value }); this.buildShown(); },
  clearKey() { this.setData({ keyword: '' }); this.buildShown(); },
  buildShown() {
    const kw = (this.data.keyword || '').trim();
    const all = data.jokes.concat(this._custom.map((j) => ({ id: j.id, cat: 'mine', text: j.text })));
    const list = kw ? all.filter((j) => j.text.indexOf(kw) >= 0) : all;
    this._allList = list.map((j) => ({ id: j.id, catName: this.catName(j.cat), text: j.text, mine: j.id.charAt(0) === 'u' }));
    this._renderCount = Math.min(BATCH, this._allList.length);
    this.setData({ listShown: this._allList.slice(0, this._renderCount), listTotal: this._allList.length });
  },
  // 上滑到底再追加一批，与全站速查页的分批渲染一致
  onReachBottom() {
    if (this.data.view !== 'list' || !this._allList) return;
    if (this._renderCount >= this._allList.length) return;
    this._renderCount = Math.min(this._renderCount + BATCH, this._allList.length);
    this.setData({ listShown: this._allList.slice(0, this._renderCount) });
  },
  // 点列表项：内置/自定义都跳回卡片态并定位；自定义项长按可进编辑（mine 面板里也有编辑按钮）
  openListItem(e) {
    const id = e.currentTarget.dataset.id;
    const all = data.jokes.concat(this._custom);
    const idx = all.findIndex((j) => j.id === id);
    if (idx < 0) return;
    if (id.charAt(0) === 'u') { this.editMine({ currentTarget: { dataset: { id } } }); return; }
    this._list = all;
    this.setData({ cat: 'all', view: 'card' });
    this.showAt(idx);
  },

  showAt(i) {
    const list = this._list || [];
    if (!list.length) return;
    const idx = ((i % list.length) + list.length) % list.length;
    const j = list[idx];
    this.setData({
      cur: { id: j.id, text: j.text, catName: this.catName(j.cat), mine: j.id.charAt(0) === 'u' },
      flip: this.data.flip === 'ja' ? 'jb' : 'ja',
      pos: idx + 1,
      total: list.length,
      curFaved: this._fav.indexOf(j.id) >= 0
    });
  },
  catName(catId) {
    const c = data.categories.filter(function (x) { return x.id === catId; })[0];
    return c ? c.name : '自定义';
  },

  prev() { this.showAt(this.data.pos - 2); },
  next() { this.showAt(this.data.pos); },
  random() { this.showAt(Math.floor(Math.random() * (this._list || []).length)); },

  // 左右滑动翻条：阈值 60px 且只看水平位移，不与选词、点按钮抢操作
  onTouchStart(e) { const t = e.changedTouches && e.changedTouches[0]; this._tx = t ? t.clientX : 0; },
  onTouchEnd(e) {
    const t = e.changedTouches && e.changedTouches[0];
    if (!t || !this._tx) return;
    const dx = t.clientX - this._tx;
    this._tx = 0;
    if (Math.abs(dx) < 60) return;
    if (dx < 0) this.next(); else this.prev();
  },

  copyCur() {
    if (!this.data.cur) return;
    storage.copyAndFlash(this.data.cur.text, this, 'copied');
  },

  toggleFav() {
    const id = this.data.cur && this.data.cur.id;
    if (!id) return;
    const i = this._fav.indexOf(id);
    if (i >= 0) this._fav.splice(i, 1); else this._fav.push(id);
    this.setData({ curFaved: i < 0, favCount: this._fav.length });
    this.saveStore();
  },

  /* ---------- 添加 / 编辑 / 删除自定义笑话 ---------- */

  openAdd() { this.setData({ showAdd: true, addText: '', editId: '' }); },
  closeAdd() { this.setData({ showAdd: false }); },
  onAddInput(e) { this.setData({ addText: e.detail.value }); },

  saveAdd() {
    const text = (this.data.addText || '').trim();
    if (!text) { wx.showToast({ title: '请先输入笑话内容', icon: 'none' }); return; }
    if (this.data.editId) {
      // 编辑回填：替换原文本
      this._custom = this._custom.map(function (j) { return j.id === this.data.editId ? Object.assign({}, j, { text }) : j; }, this);
      this.saveStore();
      this.setData({ showAdd: false, addText: '', editId: '', mineList: this.wrapMine(), chips: buildChips(this._custom) });
      wx.showToast({ title: '已更新', icon: 'success' });
      return;
    }
    if (this._custom.length >= MAX_CUSTOM) { wx.showToast({ title: '已达 500 条上限，请先清理', icon: 'none' }); return; }
    this._custom.push({ id: 'u' + Date.now(), cat: 'mine', text: text });
    this.saveStore();
    // 自建条数变了，页签上的「全部/我的」计数得跟着重算，不然会停在旧数字
    this.setData({ showAdd: false, addText: '', mineList: this.wrapMine(), chips: buildChips(this._custom) });
    wx.showToast({ title: '已保存', icon: 'success' });
  },

  editMine(e) {
    const id = e.currentTarget.dataset.id;
    const j = this._custom.filter(function (x) { return x.id === id; })[0];
    if (!j) return;
    this.setData({ showAdd: true, addText: j.text, editId: j.id });
  },

  removeMine(e) {
    const id = e.currentTarget.dataset.id;
    const that = this;
    wx.showModal({
      title: '删除这条笑话？',
      success(res) {
        if (!res.confirm) return;
        that._custom = that._custom.filter(function (j) { return j.id !== id; });
        that._fav = that._fav.filter(function (f) { return f !== id; });
        that.saveStore();
        that.setData({ mineList: that.wrapMine(), favCount: that._fav.length, chips: buildChips(that._custom) });
      }
    });
  },

  /* ---------- 从微信聊天 txt 导入 ---------- */

  importTxt() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file', // 与 Excel 一致：文件列表横向单选（默认 all 会进相册九宫格）
      // 不传 extension：部分机型传了反而选不到文件，改为选完后校验
      success: (res) => {
        const file = res.tempFiles && res.tempFiles[0];
        if (!file) return;
        if (!/\.txt$/i.test(file.path)) { wx.showToast({ title: '请选择 .txt 文本文件', icon: 'none' }); return; }
        if (file.size > 2 * 1024 * 1024) { wx.showToast({ title: '文件超过 2MB', icon: 'none' }); return; }
        const that = this;
        wx.getFileSystemManager().readFile({
          filePath: file.path,
          encoding: 'utf-8',
          success(r) {
            // 段落切分：空行为分隔；无空行则按行切。单条限 500 字，过滤超长碎块
            let paras = String(r.data || '').split(/\r?\n\s*\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
            if (paras.length <= 1) paras = String(r.data || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
            const added = [];
            paras.forEach(function (p) {
              // 段内换行保留（页上靠 pre-wrap 分行显示对白），只扫掉行首行尾与多余空格
              const text = p.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean)
                .join(String.fromCharCode(10)).replace(/ {2,}/g, ' ');
              if (text.length >= 5 && text.length <= 500 && that._custom.length + added.length < MAX_CUSTOM) {
                added.push({ id: 'u' + Date.now() + '_' + added.length, cat: 'mine', text: text });
              }
            });
            if (!added.length) { that.setData({ errorMsg: '未从文件中解析出可用笑话段落' }); return; }
            that._custom = that._custom.concat(added);
            that.saveStore();
            that.setData({ mineList: that.wrapMine(), chips: buildChips(that._custom) });
            wx.showToast({ title: '导入 ' + added.length + ' 条', icon: 'success' });
          },
          fail: () => wx.showToast({ title: '读取文件失败', icon: 'none' })
        });
      }
    });
  },

  back() { wx.navigateBack(); }
});
