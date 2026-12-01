// 书签管理器：通过微信聊天文件导入 Chrome/Edge/Firefox 导出的书签 HTML（Netscape 格式），
// 解析引擎在 utils/bookmark-parser.js；书签保存到本机工具缓存，支持文件夹层级浏览、搜索与一键复制链接。
// 浏览说明：本工具只在本机浏览书签标题与归属文件夹，不展示网址原文；微信未开放小程序直接调起系统
// 浏览器，因此主操作是「复制链接」后到浏览器粘贴打开，界面已明示。
// 密码解锁：与「账号密码管理」同一套路，只存 SHA-256(主密码+盐) 摘要，不存原文；解锁仅在当前页面会话内有效，
// 退出页面即失效，下次进来需重新解锁（书签往往带内网地址等敏感信息，不能开了就不关）。
// 踩坑提示：wx.chooseMessageFile 不传 extension 过滤（部分机型过滤后列表为空），选完再校验扩展名。
const storage = require('../../../utils/storage');
const hash = require('../../../utils/crypto-hash');
const bp = require('../../../utils/bookmark-parser');
const bt = require('../../../utils/bookmark-tree');

const TOOL_ID = 'bookmark-manager';
const SALT = '::baoxia-bookmark-manager';
const MAX_FILE = 10 * 1024 * 1024; // 与既有文件类工具一致
const PAGE_SHOW = 400; // 单次 setData 展示上限，超出提示缩小范围，防长列表卡顿

function digest(pwd) { return hash.sha256(pwd + SALT); }

// 文件夹轮换配色（复用电话速查的徽章色板）
const TONES = ['tone-blue', 'tone-teal', 'tone-indigo', 'tone-amber', 'tone-violet', 'tone-cyan', 'tone-orange', 'tone-slate'];

// addDate（秒）→ YYYY-MM-DD，无值空串
function fmtDate(sec) {
  if (!sec) return '';
  const d = new Date(sec * 1000);
  const p = (n) => (n < 10 ? '0' + n : '' + n);
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

// 书签层级构建（树 / 摊平 / 前缀筛选 / 面包屑）统一走 utils/bookmark-tree.js，便于单测与两处复用
const folderOf = bt.folderOf;

Page({
  data: {
    isFavorite: false,
    locked: true,           // 主密码闸门：未解锁不渲染任何书签
    firstTime: false,       // 未设置主密码：锁屏上给「设置」文案
    pwdInput: '',
    pwdError: '',
    loaded: false,          // 是否已有书签数据
    categories: ['全部'],
    activeCategory: '全部',
    activePath: '',         // 当前浏览的书签层级（空串 = 全部）
    crumb: [],              // 层级面包屑（由 activePath 拆分）
    treeOpen: false,        // 目录层级抽屉
    treeRows: [],           // 按展开状态摊平后的树行
    keyword: '',
    cards: [],              // 展示卡片（已过滤+截断）
    shownCount: 0,
    matchedCount: 0,
    totalCount: 0,
    isSticky: false,
    showBackToTop: false,
    scrollTop: 0,
    errorMsg: '',
    copiedUrl: ''
  },

  onLoad() {
    this.refreshFavorite();
    const cache = storage.getToolCache(TOOL_ID) || {};
    this._items = Array.isArray(cache.items) ? cache.items.filter(function (x) { return x && x.url; }) : [];
    this._hash = typeof cache.pwdHash === 'string' ? cache.pwdHash : '';
    this.setData({ firstTime: !this._hash });
    this.rebuild();
  },
  onShow() { this.refreshFavorite(); },

  /* ---------- 主密码：设置 / 解锁 / 上锁 ---------- */

  onPwdInput(e) { this.setData({ pwdInput: e.detail.value, pwdError: '' }); },

  submitPwd() {
    const pwd = this.data.pwdInput || '';
    if (this.data.firstTime) {
      if (pwd.length < 4) { this.setData({ pwdError: '主密码至少 4 位' }); return; }
      this._hash = digest(pwd);
      this.persist();
      this.setData({ locked: false, pwdInput: '', pwdError: '' });
      wx.showToast({ title: '已设置主密码', icon: 'success' });
      return;
    }
    if (digest(pwd) !== this._hash) { this.setData({ pwdError: '主密码不正确' }); return; }
    this.setData({ locked: false, pwdInput: '', pwdError: '' });
  },

  // 手动上锁：看完立刻锁回去，不用退出页面
  lock() { this.setData({ locked: true, pwdInput: '', pwdError: '', treeOpen: false }); },

  // 忘记主密码：书签与主密码一起清空（没有摘要就无法找回，只能重来）
  resetVault() {
    const that = this;
    wx.showModal({
      title: '清空并重置',
      content: '将删除本机全部已导入书签与主密码，不可恢复。确定？',
      confirmColor: '#D84C65',
      success(res) {
        if (!res.confirm) return;
        that._items = [];
        that._hash = '';
        storage.clearToolCache(TOOL_ID);
        that.setData({ firstTime: true, locked: true });
        that.rebuild();
      }
    });
  },

  // 统一落盘：书签与主密码摘要同写一份，避免重新导入时把摘要洗掉
  persist() {
    storage.setToolCache(TOOL_ID, { items: this._items, pwdHash: this._hash });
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

  // 滚动：搜索栏吸顶状态 + 回顶按钮显隐（仅状态变化时 setData）
  onScrollView(e) {
    const scrollTop = e.detail.scrollTop; this._scrollTop = scrollTop;
    const isSticky = scrollTop > 180;
    const showBackToTop = scrollTop > 200;
    if (isSticky !== this.data.isSticky || showBackToTop !== this.data.showBackToTop) {
      this.setData({ isSticky, showBackToTop });
    }
  },
  scrollToTop() { this.setData({ scrollTop: this._scrollTop || 0 }, () => this.setData({ scrollTop: 0 })); },

  /* ---------- 导入 ---------- */

  importFile() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file', // 与 Excel 一致：文件列表横向单选（默认 all 会进相册九宫格）
      // 不传 extension：部分机型传了反而选不到文件，改为选完后校验
      success: (res) => {
        const file = res.tempFiles && res.tempFiles[0];
        if (!file) return;
        if (!/\.html?$/i.test(file.path)) {
          wx.showToast({ title: '请选择浏览器导出的 .html 书签文件', icon: 'none' });
          return;
        }
        if (file.size > MAX_FILE) { wx.showToast({ title: '文件超过 10MB', icon: 'none' }); return; }
        wx.showLoading({ title: '解析中…' });
        const that = this;
        wx.getFileSystemManager().readFile({
          filePath: file.path,
          encoding: 'utf-8',
          success(r) {
            try {
              const parsed = bp.parseBookmarksHtml(String(r.data || ''));
              const n = that.mergeItems(parsed.items);
              wx.hideLoading();
              that.rebuild();
              wx.showToast({ title: '导入新增 ' + n + ' 条', icon: 'success' });
            } catch (e) {
              wx.hideLoading();
              that.setData({ errorMsg: '解析失败：' + (e && e.message || '不是有效的书签文件') });
            }
          },
          fail: () => { wx.hideLoading(); wx.showToast({ title: '读取文件失败', icon: 'none' }); }
        });
      }
    });
  },

  // 与已有书签按 URL 去重合并（新导入的覆盖旧同名条目的元数据）
  mergeItems(incoming) {
    const map = {};
    this._items.forEach(function (x) { map[x.url] = x; });
    let added = 0;
    incoming.forEach(function (x) {
      if (!map[x.url]) { added++; }
      map[x.url] = { url: x.url, title: x.title, folder: x.folder, addDate: x.addDate, tags: x.tags };
    });
    this._items = Object.keys(map).map(function (k) { return map[k]; });
    this.persist();
    return added;
  },

  /* ---------- 视图构建与过滤 ---------- */

  rebuild() {
    const items = this._items || [];
    const folderSet = {};
    items.forEach(function (x) { folderSet[folderOf(x)] = true; });
    const folders = Object.keys(folderSet).sort();
    // 文件夹 → 固定色（按出现顺序轮换）
    const toneOf = {};
    folders.forEach(function (f, i) { toneOf[f] = TONES[i % TONES.length]; });
    this._toneOf = toneOf;
    // 层级树：每次数据变动重建，默认全部折叠（面包屑与筛选同步重置）
    this._tree = bt.buildTree(items);
    this.setData({
      loaded: items.length > 0,
      totalCount: items.length,
      categories: ['全部'].concat(folders),
      activeCategory: '全部',
      activePath: '',
      crumb: [],
      treeOpen: false,
      treeRows: bt.flattenTree(this._tree),
      keyword: '',
      errorMsg: ''
    });
    this.filterCards();
  },

  /* ---------- 目录层级抽屉 ---------- */

  openTree() {
    if (!this._tree) this._tree = bt.buildTree(this._items || []);
    // 已处于某个层级时，展开它的全部父层级，抽屉打开就能看到当前位置
    bt.expandAncestors(this._tree, this.data.activePath);
    this.setData({ treeOpen: true, treeRows: bt.flattenTree(this._tree) });
  },
  closeTree() { this.setData({ treeOpen: false }); },
  noop() { /* 抽屉本体拦截点击，避免误关 */ },

  // 展开/折叠某个层级：只重算可见行，不动列表数据
  toggleTreeNode(e) {
    const node = bt.findNode(this._tree, e.currentTarget.dataset.path);
    if (!node || !node.hasKids) return;
    node.open = !node.open;
    this.setData({ treeRows: bt.flattenTree(this._tree) });
  },

  // 点击层级名：进入该层级（含子层级），同时展开它便于继续下钻，并收起面板
  pickTreePath(e) {
    this.applyPath(e.currentTarget.dataset.path || '');
  },
  // 面包屑上的「全部」与中间层级回退
  resetPath() { this.applyPath(''); },
  pickCrumb(e) { this.applyPath(e.currentTarget.dataset.path || ''); },

  // 面包屑只高亮最后一级，其余作回退链接
  buildCrumb(path) {
    const list = bt.breadcrumb(path);
    return list.map(function (x, i) { return { name: x.name, path: x.path, last: i === list.length - 1 }; });
  },

  applyPath(path) {
    const patch = { activePath: path, crumb: this.buildCrumb(path), treeOpen: false };
    if (path && this._tree) {
      const node = bt.findNode(this._tree, path);
      if (node && node.hasKids) node.open = true;
      patch.treeRows = bt.flattenTree(this._tree);
      // 层级与扁平标签互斥：进层级就回到「全部」，不让两个条件叠加出一屏看不懂的空白
      if (this.data.activeCategory !== '全部') patch.activeCategory = '全部';
    }
    this.setData(patch, () => {
      this.filterCards();
      // 选完层级直接回到列表头部，免得停在长列表中间以为没生效
      if (path) this.scrollToTop();
    });
  },

  // 切分类标签 = 回到全量扁平视图：必须清空目录层级筛选
  selectCategory(e) {
    this.setData({ activeCategory: e.currentTarget.dataset.category, activePath: '', crumb: [] }, () => this.filterCards());
  },
  onSearchInput(e) { this.setData({ keyword: e.detail.value }, () => this.filterCards()); },
  clearSearch() { this.setData({ keyword: '' }, () => this.filterCards()); },

  filterCards() {
    const kw = (this.data.keyword || '').trim().toLowerCase();
    const cat = this.data.activeCategory;
    const path = this.data.activePath;
    let result = this._items || [];
    // 分类标签是扁平文件夹，层级抽屉是前缀匹配（含子层级），两者可叠加
    if (cat !== '全部') result = result.filter(function (x) { return folderOf(x) === cat; });
    if (path) result = result.filter(function (x) { return bt.inPath(x, path); });
    if (kw) {
      result = result.filter(function (x) {
        return (x.title + ' ' + folderOf(x) + ' ' + (x.tags || '')).toLowerCase().indexOf(kw) !== -1;
      });
    }
    const shown = result.slice(0, PAGE_SHOW).map((x, i) => this.buildCard(x, i));
    this.setData({ cards: shown, shownCount: shown.length, matchedCount: result.length, emptyAll: !result.length });
  },

  buildCard(item, index) {
    const fp = folderOf(item);
    const tone = this._toneOf[fp] || 'tone-indigo';
    return {
      // URL 已去重，直接作 wx:key，避免索引拼接在筛选后重复
      id: item.url,
      initial: (item.title || '?').charAt(0).toUpperCase(),
      tone: tone,
      title: item.title,
      url: item.url,       // 仅供「复制链接」取值，页面不再展示网址
      folder: fp,
      dateText: fmtDate(item.addDate)
    };
  },

  /* ---------- 条目操作 ---------- */

  copyUrl(e) {
    const url = e.currentTarget.dataset.url || '';
    if (!url) return;
    storage.copyAndFlash(url, this, 'copiedUrl', 1200, url);
  },

  removeItem(e) {
    const url = e.currentTarget.dataset.url;
    const that = this;
    wx.showModal({
      title: '删除该书签？',
      content: '仅从本地缓存中删除，不影响浏览器原书签',
      confirmColor: '#D84C65',
      success(res) {
        if (!res.confirm) return;
        that._items = that._items.filter(function (x) { return x.url !== url; });
        that.persist();
        that.rebuild();
      }
    });
  },

  clearAll() {
    const that = this;
    wx.showModal({
      title: '清空全部书签？',
      content: '将删除本机缓存的所有已导入书签，不可恢复',
      confirmColor: '#D84C65',
      success(res) {
        if (!res.confirm) return;
        that._items = [];
        that.persist();   // 只清书签，保留主密码（不然下次进来又变首次设置）
        that.rebuild();
      }
    });
  },

  back() { wx.navigateBack(); }
});
