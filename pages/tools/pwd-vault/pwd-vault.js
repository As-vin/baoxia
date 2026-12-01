// 账号密码管理：账号条目存本机缓存（utils/storage 工具缓存 key: pwd-vault），全程不联网不上报。
// 主密码作为进入门槛：仅保存 SHA-256(主密码+盐) 摘要，不保存原文；解锁只在当前页面会话内有效。
// 导入支持 Chrome/Edge 导出的密码 CSV（RFC4180 引号转义），表头关键字映射列，退回头= 值顺序。
// 安全提示需向用户明示：数据本机明文缓存，主密码只防顺手翻看，不等于强加密。
// 踩坑提示：wx.chooseMessageFile 不传 extension 过滤（部分机型过滤后列表为空），选完再校验扩展名。
const storage = require('../../../utils/storage');
const hash = require('../../../utils/crypto-hash');
const csv = require('../../../utils/csv-parser');

const TOOL_ID = 'pwd-vault';
const SALT = '::baoxia-pwd-vault';
const MAX_ITEMS = 500;

function digest(pwd) { return hash.sha256(pwd + SALT); }

Page({
  data: {
    isFavorite: false,
    locked: true,
    showImportGuide: false,   // CSV 选择引导弹层
    firstTime: false,       // 未设置主密码：显示「设置」界面
    pwdInput: '',
    pwdError: '',
    keyword: '',
    list: [],               // 展示用（密码默认掩码）
    showId: '',             // 单条临时明文展示
    formVisible: false,
    form: { id: '', title: '', url: '', username: '', password: '', note: '' },
    showFormPwd: false,
    count: 0,
    copied: false
  },

  onLoad() {
    this.refreshFavorite();
    const cache = storage.getToolCache(TOOL_ID) || {};
    this._items = Array.isArray(cache.items) ? cache.items.filter(function (x) { return x && x.id; }) : [];
    this._hash = typeof cache.pwdHash === 'string' ? cache.pwdHash : '';
    this.setData({ firstTime: !this._hash, count: this._items.length });
  },
  onShow() { this.refreshFavorite(); },
  onHide() { this.setData({ locked: !this._hash ? true : this.data.locked }); },
  onUnload() { /* 解锁状态仅存内存，退出页面即失效，下次进入需重新解锁 */ },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  /* ---------- 主密码：设置 / 解锁 ---------- */

  onPwdInput(e) { this.setData({ pwdInput: e.detail.value, pwdError: '' }); },

  submitPwd() {
    const pwd = this.data.pwdInput || '';
    if (this.data.firstTime) {
      if (pwd.length < 4) { this.setData({ pwdError: '主密码至少 4 位' }); return; }
      this._hash = digest(pwd);
      this.persist();
      this.setData({ locked: false, pwdInput: '', pwdError: '' });
      this.renderList('');
      wx.showToast({ title: '已设置主密码', icon: 'success' });
      return;
    }
    if (digest(pwd) !== this._hash) { this.setData({ pwdError: '主密码不正确' }); return; }
    this.setData({ locked: false, pwdInput: '', pwdError: '' });
    this.renderList(this.data.keyword);
  },

  resetVault() {
    const that = this;
    wx.showModal({
      title: '清空并重置',
      content: '将删除全部已存账号与主密码，不可恢复。确定？',
      confirmColor: '#D84C65',
      success(res) {
        if (!res.confirm) return;
        that._items = [];
        that._hash = '';
        storage.clearToolCache(TOOL_ID);
        that.setData({ firstTime: true, locked: true, count: 0, list: [] });
      }
    });
  },

  /* ---------- 列表与搜索 ---------- */

  persist() {
    storage.setToolCache(TOOL_ID, { items: this._items, pwdHash: this._hash });
  },

  onSearch(e) { this.setData({ keyword: e.detail.value }); this.renderList(e.detail.value); },
  onSearchInput(e) { this.setData({ keyword: e.detail.value }); this.renderList(e.detail.value); },

  renderList(kw) {
    const k = String(kw || '').trim().toLowerCase();
    const list = this._items.filter(function (x) {
      if (!k) return true;
      return [x.title, x.url, x.username, x.note].some(function (v) { return String(v || '').toLowerCase().indexOf(k) >= 0; });
    }).slice().reverse().map(function (x) {
      return { id: x.id, title: x.title || x.url || '(未命名)', url: x.url, username: x.username, password: '••••••••', note: x.note };
    });
    this.setData({ list: list, count: this._items.length, showId: '' });
  },

  toggleShow(e) {
    const id = e.currentTarget.dataset.id;
    if (this.data.showId === id) { this.setData({ showId: '' }); return; }
    const item = this._items.filter(function (x) { return x.id === id; })[0];
    if (!item) return;
    this.setData({ showId: id, showPwd: item.password || '(空)' });
  },

  copyField(e) {
    const d = e.currentTarget.dataset;
    // 密码列：列表 data 里是掩码，真实值按 id 从内存条目取
    let v = d.text || '';
    if (d.field === 'password') {
      const item = this._items.filter(function (x) { return x.id === d.id; })[0];
      v = item ? item.password || '' : '';
    }
    if (!v) { wx.showToast({ title: '内容为空', icon: 'none' }); return; }
    storage.copyAndFlash(v, this, 'copied');
  },

  /* ---------- 新增 / 编辑 / 删除 ---------- */

  openAdd() {
    this.setData({ formVisible: true, showFormPwd: false, form: { id: '', title: '', url: '', username: '', password: '', note: '' } });
  },
  openEdit(e) {
    const id = e.currentTarget.dataset.id;
    const item = this._items.filter(function (x) { return x.id === id; })[0];
    if (!item) return;
    this.setData({ formVisible: true, showFormPwd: false, form: { id: item.id, title: item.title, url: item.url, username: item.username, password: item.password, note: item.note } });
  },
  closeForm() { this.setData({ formVisible: false }); },
  onFormInput(e) {
    const key = e.currentTarget.dataset.key;
    const form = this.data.form;
    form[key] = e.detail.value;
    this.setData({ form: form });
  },
  toggleFormPwd() { this.setData({ showFormPwd: !this.data.showFormPwd }); },

  saveForm() {
    const f = this.data.form;
    if (!f.title && !f.url) { wx.showToast({ title: '名称和网址至少填一项', icon: 'none' }); return; }
    if (f.id) {
      const item = this._items.filter(function (x) { return x.id === f.id; })[0];
      if (item) { item.title = f.title; item.url = f.url; item.username = f.username; item.password = f.password; item.note = f.note; item.updatedAt = Date.now(); }
    } else {
      if (this._items.length >= MAX_ITEMS) { wx.showToast({ title: '已达 500 条上限', icon: 'none' }); return; }
      this._items.push({ id: 'p' + Date.now(), title: f.title, url: f.url, username: f.username, password: f.password, note: f.note, updatedAt: Date.now() });
    }
    this.persist();
    this.setData({ formVisible: false });
    this.renderList(this.data.keyword);
    wx.showToast({ title: '已保存', icon: 'success' });
  },

  removeItem(e) {
    const id = e.currentTarget.dataset.id;
    const that = this;
    wx.showModal({
      title: '删除该账号？',
      content: '删除后不可恢复',
      confirmColor: '#D84C65',
      success(res) {
        if (!res.confirm) return;
        that._items = that._items.filter(function (x) { return x.id !== id; });
        that.persist();
        that.renderList(that.data.keyword);
      }
    });
  },

  /* ---------- 导入 Chrome/Edge CSV ---------- */

  // 先弹选择引导（与 Excel 解析器同形态），确认后再进入系统文件选择
  openImportGuide() { this.setData({ showImportGuide: true }); },
  closeImportGuide() { this.setData({ showImportGuide: false }); },
  guidePickFile() { this.setData({ showImportGuide: false }); this.importCsv(); },

  importCsv() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file', // 与 Excel 一致：文件列表横向单选（默认 all 会进相册九宫格）
      // 不传 extension：部分机型传了反而选不到文件，改为选完后校验
      success: (res) => {
        const file = res.tempFiles && res.tempFiles[0];
        if (!file) return;
        if (!/\.csv$/i.test(file.path)) { wx.showToast({ title: '请选择 Chrome 导出的 .csv 文件', icon: 'none' }); return; }
        if (file.size > 5 * 1024 * 1024) { wx.showToast({ title: '文件超过 5MB', icon: 'none' }); return; }
        const that = this;
        wx.getFileSystemManager().readFile({
          filePath: file.path,
          encoding: 'utf-8',
          success(r) {
            try {
              const n = that.mergeCsv(String(r.data || ''));
              wx.showToast({ title: '导入 ' + n + ' 条', icon: 'success' });
            } catch (e) {
              wx.showToast({ title: e && e.message || 'CSV 解析失败', icon: 'none' });
            }
          },
          fail: () => wx.showToast({ title: '读取文件失败', icon: 'none' })
        });
      }
    });
  },

  mergeCsv(text) {
    const rows = csv.parseCsv(text);
    if (!rows.length) throw new Error('文件内容为空');
    const first = rows[0].map(function (v) { return String(v).toLowerCase(); });
    const hasHeader = first.some(function (v) { return /url|origin|password|username|name|网站|密码|账号/.test(v); });
    const idx = hasHeader ? csv.mapColumns(rows[0]) : { title: 0, url: 1, username: 2, password: 3, note: 4 };
    const body = hasHeader ? rows.slice(1) : rows;
    const exists = {};
    this._items.forEach(function (x) { exists[(x.url || '') + '|' + (x.username || '')] = true; });
    let added = 0;
    const that = this;
    body.forEach(function (r) {
      const url = String(r[idx.url] || '').trim();
      const username = String(r[idx.username] || '').trim();
      const password = idx.password >= 0 ? String(r[idx.password] || '').trim() : '';
      const title = String(r[idx.title] || '').trim();
      const note = idx.note >= 0 ? String(r[idx.note] || '').trim() : '';
      if (!url && !username) return;
      const key = url + '|' + username;
      if (exists[key] || that._items.length >= MAX_ITEMS) return;
      exists[key] = true;
      that._items.push({ id: 'p' + Date.now() + '_' + added, title: title, url: url, username: username, password: password, note: note, updatedAt: Date.now() });
      added++;
    });
    if (!added) throw new Error('未解析到新账号（可能全部重复）');
    this.persist();
    this.renderList(this.data.keyword);
    return added;
  },

  back() { wx.navigateBack(); }
});
