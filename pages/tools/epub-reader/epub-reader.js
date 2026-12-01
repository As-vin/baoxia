// EPUB 阅读器：从微信会话选择 .epub 文件，本机解析为章节目录并沉浸式阅读。
// 解析逻辑全部在 utils/epub-parser.js；本页 custom 导航全屏阅读：
//   封面页 → 沉浸阅读（左右 25% 热区翻章、中央 50% 热区呼出工具条）；
//   四套阅读主题（纸白/护眼绿/米黄/夜间，缓存记忆）、底部细进度条、目录抽屉、续读记忆、分段选取复制。
// 踩坑提示：wx.chooseMessageFile 不传 extension 过滤（部分机型过滤后列表为空），选完再校验扩展名。
const storage = require('../../../utils/storage');
const epub = require('../../../utils/epub-parser');

const TOOL_ID = 'epub-reader';
const MAX_SIZE = 20 * 1024 * 1024; // EPUB 多为纯文本压缩，20MB 足够；再大读取易超时
const FONT_MIN = 26, FONT_MAX = 44, FONT_STEP = 2, FONT_DEFAULT = 30;

// 四套阅读主题：cls 对应 wxss 主题类，name 用于切换提示
const THEMES = [
  { key: 'paper', cls: 't-paper', name: '纸白' },
  { key: 'green', cls: 't-green', name: '护眼绿' },
  { key: 'cream', cls: 't-cream', name: '米黄' },
  { key: 'night', cls: 't-night', name: '夜间' }
];

// readFile 返回形态归一化：ArrayBuffer 直接用；latin1 字符串（每字符=1字节）逐字符重建字节
function toArrayBuffer(data) {
  if (data instanceof ArrayBuffer) return data;
  if (typeof data === 'string') {
    const u8 = new Uint8Array(data.length);
    for (let i = 0; i < data.length; i++) u8[i] = data.charCodeAt(i) & 0xFF;
    return u8.buffer;
  }
  if (data && data.byteLength) return data; // Uint8Array 等带字节长度的对象
  throw new Error('无法识别的文件数据格式');
}

Page({
  data: {
    isFavorite: false,
    statusBarH: 20,        // custom 导航下未打开书时的状态栏占位
    fileName: '',
    title: '',
    author: '',
    chapters: [],          // 目录抽屉用轻量标签 [{id, label}]；完整章节数据在实例 _chapters
    chapterIndex: 0,
    curLabel: '',
    paras: [],             // 当前章段落 [{text, level}]（分段可选复制）
    total: 0,
    errorMsg: '',
    cover: false,          // 封面页（书已解析、尚未进入阅读）
    reading: false,        // 沉浸阅读态
    chrome: false,         // 阅读态顶/底工具条是否呼出（默认隐藏）
    tocOpen: false,
    fontSize: FONT_DEFAULT,
    themeIdx: 2,           // 默认米黄
    themeCls: 't-cream',
    themeName: '米黄',
    withinPct: 0,          // 当前章内滚动百分比
    progressPct: 0,        // 全书进度百分比
    contentScrollTop: 0,
    hideSwipeHint: false,    // 首次阅读展示滑动/自动续章提示，点击或翻页后隐藏
    anim: '',              // 章节切换滑入动画类（na/nb 从左翻入、pa/pb 从右翻入，同类名不重播故两两轮换）
    copied: false
  },

  onLoad() {
    this.refreshFavorite();
    try {
      const si = wx.getSystemInfoSync();
      this.setData({ statusBarH: si.statusBarHeight || 20 });
      this._viewH = si.windowHeight || 640;
    } catch (e) { this._viewH = 640; }
    const cache = storage.getToolCache(TOOL_ID) || {};
    if (cache.fontSize >= FONT_MIN && cache.fontSize <= FONT_MAX) this.setData({ fontSize: cache.fontSize });
    if (typeof cache.themeIdx === 'number' && THEMES[cache.themeIdx]) this.applyTheme(cache.themeIdx, true);
    this._reads = cache.reads || {};
  },
  onShow() { this.refreshFavorite(); },
  onUnload() {
    if (this._hintTimer) clearTimeout(this._hintTimer);
    if (this._chromeTimer) clearTimeout(this._chromeTimer);
    /* 书籍数据仅存于内存，离开页面自然释放 */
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

  /* ---------- 选择并解析文件 → 进入封面页 ---------- */

  chooseFile() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file', // 与 Excel 一致：文件列表横向单选（默认 all 会进相册九宫格）
      // 不传 extension：部分机型传了反而选不到文件，改为选完后校验
      success: (res) => {
        const file = res.tempFiles && res.tempFiles[0];
        if (!file) return;
        if (!/\.epub$/i.test(file.path)) {
          wx.showToast({ title: '请选择 .epub 文件', icon: 'none' });
          return;
        }
        if (file.size > MAX_SIZE) {
          wx.showToast({ title: '文件超过 20MB', icon: 'none' });
          return;
        }
        wx.showLoading({ title: '解析中…' });
        const manager = wx.getFileSystemManager();
        manager.readFile({
          filePath: file.path,
          // 不传 encoding：基础库新版返回 ArrayBuffer；旧版本可能返回 latin1 字符串，按类型归一化两种都能处理
          success: (r) => {
            try {
              const buf = toArrayBuffer(r.data);
              const book = epub.parseEpub(buf);
              wx.hideLoading();
              this._chapters = book.chapters; // 大数据挂实例，data 只放当前章，减小 setData 负担
              this._bookKey = (file.name || 'book.epub') + '|' + file.size;
              this.setData({
                fileName: file.name || 'book.epub',
                title: book.title,
                author: book.author,
                total: book.chapters.length,
                chapters: book.chapters.map(function (c, i) { return { id: i, label: c.label }; }),
                errorMsg: '',
                cover: true,
                reading: false
              });
            } catch (e) {
              wx.hideLoading();
              this.setData({ errorMsg: '解析失败：' + (e && e.message || '文件损坏或不受支持') });
            }
          },
          fail: () => {
            wx.hideLoading();
            this.setData({ errorMsg: '读取文件失败，请确认文件仍在会话中且未过期' });
          }
        });
      }
    });
  },

  // 封面页 → 开始阅读：命中续读记忆则跳回上次的章并提示
  startReading() {
    const saved = this._reads && this._reads[this._bookKey];
    let idx = 0;
    if (typeof saved === 'number' && saved > 0 && saved < this.data.total) idx = saved;
    this.setData({ cover: false, reading: true, chrome: false, hideSwipeHint: false });
    this.showChapter(idx, idx > 0 ? 'next' : 'n');
    if (idx > 0) wx.showToast({ title: '上次阅读到第 ' + (idx + 1) + ' 章', icon: 'none', duration: 2000 });
    // 滑动提示展示 6 秒后自动收起
    this._hintTimer = setTimeout(() => this.setData({ hideSwipeHint: true }), 6000);
  },
  // 封面页返回选书
  backToSelect() {
    this._chapters = null; this._bookKey = '';
    this.setData({ cover: false, reading: false, fileName: '', title: '', author: '', total: 0, chapters: [], paras: [], curLabel: '', chapterIndex: 0 });
  },

  /* ---------- 章节翻页、进度与续读 ---------- */

  showChapter(idx, dir) {
    const chapters = this._chapters || [];
    if (!chapters.length) return;
    const i = Math.max(0, Math.min(chapters.length - 1, idx));
    if (i === this.data.chapterIndex && this.data.paras.length) { return; }
    const c = chapters[i];
    // 方向感知的翻页动画：向后翻从右侧推进来，向前翻反之
    this._flip = (this._flip || 0) + 1;
    const base = dir === 'prev' ? 'p' : 'n';
    this.setData({
      chapterIndex: i,
      curLabel: c.label,
      paras: c.paras || [],
      anim: base + (this._flip % 2 === 0 ? 'b' : 'a'),
      withinPct: 0,
      progressPct: this.data.total ? Math.round(i / this.data.total * 100) : 0,
      contentScrollTop: this.data.contentScrollTop === 0 ? 1 : 0  // 触发回顶（相同值不生效，交替 0/1）
    });
    this.saveRead(i);
  },

  saveRead(i) {
    if (!this._bookKey) return;
    this._reads = this._reads || {};
    this._reads[this._bookKey] = i;
    storage.setToolCache(TOOL_ID, { reads: this._reads });
  },

  prevChapter() {
    if (this.data.chapterIndex > 0) this.showChapter(this.data.chapterIndex - 1, 'prev');
    else wx.showToast({ title: '已经是第一章了', icon: 'none' });
  },
  nextChapter() {
    if (this.data.chapterIndex < this.data.total - 1) this.showChapter(this.data.chapterIndex + 1, 'next');
    else wx.showToast({ title: '已经读到最后了', icon: 'none' });
  },

  // 章内滚动 → 计算本章百分比与全书进度
  onContentScroll(e) {
    const d = e.detail || {};
    const viewH = this._viewH || 640;
    const denom = (d.scrollHeight || 0) - viewH;
    let within = denom > 0 ? (d.scrollTop || 0) / denom : 1;
    within = Math.max(0, Math.min(1, within));
    const overall = this.data.total ? ((this.data.chapterIndex + within) / this.data.total) : 0;
    this.setData({ withinPct: Math.round(within * 100), progressPct: Math.round(overall * 100) });
  },

  /* ---------- 左右滑动翻页（与纵向滚动共存） ---------- */

  onTouchStart(e) {
    const t = (e.touches && e.touches[0]) || null;
    this._tx = t ? t.clientX : 0;
    this._ty = t ? t.clientY : 0;
    this._swiping = false;
  },
  onTouchEnd(e) {
    if (!this.data.reading || this.data.tocOpen) return;
    const t = (e.changedTouches && e.changedTouches[0]) || null;
    if (!t) return;
    const dx = t.clientX - this._tx;
    const dy = t.clientY - this._ty;
    // 横向位移超 60px 且明显大于纵向位移才判定为翻页，避免干扰正常上下滚动
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 2) return;
    this._swiping = true;
    if (!this.data.hideSwipeHint) this.setData({ hideSwipeHint: true });
    setTimeout(() => { this._swiping = false; }, 350); // 滑动后短时间内不再响应热区点击
    if (dx < 0) this.nextChapter(); else this.prevChapter();
  },

  // 滚到章尾自动续下一章（无需再点“下一章”）；仅提示一次操作方式
  onReachBottom() {
    if (this._swiping || !this.data.reading) return;
    if (this.data.chapterIndex >= this.data.total - 1) {
      if (!this._endHinted) { this._endHinted = true; wx.showToast({ title: '已读到全书末尾', icon: 'none' }); }
      return;
    }
    this.showChapter(this.data.chapterIndex + 1, 'next');
    if (!this._autoHinted) {
      this._autoHinted = true;
      wx.showToast({ title: '读完自动接续下一章，也可左右滑动翻页', icon: 'none', duration: 2200 });
    }
  },

  /* ---------- 沉浸热区：左右 25% 翻章、中央 50% 呼出工具条 ---------- */

  tapLeftZone() { if (!this._swiping) this.prevChapter(); },
  tapRightZone() { if (!this._swiping) this.nextChapter(); },
  tapCenterZone() {
    if (this._swiping) return;
    if (!this.data.hideSwipeHint) this.setData({ hideSwipeHint: true });
    this.toggleChrome();
  },
  toggleChrome() {
    const next = !this.data.chrome;
    this.setData({ chrome: next });
    if (this._chromeTimer) clearTimeout(this._chromeTimer);
    if (next) this._chromeTimer = setTimeout(() => this.setData({ chrome: false }), 5000);
  },

  hideHint() { this.setData({ hideSwipeHint: true }); },

  openToc() { this.setData({ tocOpen: true }); },
  closeToc() { this.setData({ tocOpen: false }); },
  jumpChapter(e) {
    const i = Number(e.currentTarget.dataset.index);
    const dir = i > this.data.chapterIndex ? 'next' : 'prev';
    this.showChapter(i, dir);
    this.setData({ tocOpen: false });
  },

  /* ---------- 字号与主题（缓存记忆） ---------- */

  fontMinus() {
    const v = Math.max(FONT_MIN, this.data.fontSize - FONT_STEP);
    this.setData({ fontSize: v });
    storage.setToolCache(TOOL_ID, { fontSize: v });
  },
  fontPlus() {
    const v = Math.min(FONT_MAX, this.data.fontSize + FONT_STEP);
    this.setData({ fontSize: v });
    storage.setToolCache(TOOL_ID, { fontSize: v });
  },

  cycleTheme() {
    const next = (this.data.themeIdx + 1) % THEMES.length;
    this.applyTheme(next);
    storage.setToolCache(TOOL_ID, { themeIdx: next });
    wx.showToast({ title: '主题：' + THEMES[next].name, icon: 'none' });
  },
  applyTheme(i, silent) {
    const t = THEMES[i];
    this.setData({ themeIdx: i, themeCls: t.cls, themeName: t.name });
    if (!silent) storage.setToolCache(TOOL_ID, { themeIdx: i });
  },

  /* ---------- 复制当前章文本 ---------- */

  copyChapter() {
    const c = (this._chapters || [])[this.data.chapterIndex];
    if (!c || !c.plain) { wx.showToast({ title: '本章没有可复制文本', icon: 'none' }); return; }
    storage.copyAndFlash(c.plain, this, 'copied');
  },

  // 退出阅读/封面：回到选页态（关书），阅读态所有入口操作都会先回到这里
  closeBook() {
    if (this._chromeTimer) clearTimeout(this._chromeTimer);
    this._chapters = null; this._bookKey = '';
    this.setData({ fileName: '', title: '', author: '', total: 0, paras: [], chapters: [], curLabel: '', chapterIndex: 0, errorMsg: '', cover: false, reading: false, chrome: false, tocOpen: false, anim: '', hideSwipeHint: false, withinPct: 0, progressPct: 0 });
  },

  noop() {},
  back() { wx.navigateBack(); }
});
