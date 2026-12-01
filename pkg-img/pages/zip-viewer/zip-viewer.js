// ZIP 内容查看器：从微信聊天里选一个 .zip，本机解析中央目录，展示目录树、文件数、
// 压缩前后体积与压缩率；点文本类文件可就地预览内容，图片/二进制只报基本信息。
// 引擎复用主包 utils/zip-reader.js 的惰性目录（不全量解压），全程本机、不上传。
const storage = require('../../../utils/storage');
const zip = require('../../../utils/zip-reader');

const TOOL_ID = 'zip-viewer';
const MAX_FILE = 10 * 1024 * 1024;   // 与项目其它文件工具一致，微信侧上限 10MB
const PREVIEW_MAX = 200 * 1024;      // 文本预览最多读 200KB，够看且不至于卡顿
const TEXT_EXT = ['txt', 'md', 'markdown', 'json', 'js', 'ts', 'css', 'scss', 'less', 'html', 'htm', 'xml', 'csv', 'log', 'yaml', 'yml', 'ini', 'conf', 'sh', 'bat', 'py', 'java', 'c', 'cpp', 'h', 'go', 'rs', 'vue', 'sql', 'properties'];
const IMG_EXT = ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp', 'ico'];

function extOf(name) { const m = /\.([a-z0-9]+)$/i.exec(name); return m ? m[1].toLowerCase() : ''; }
function fmtSize(n) {
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  return (n / 1024 / 1024).toFixed(2) + ' MB';
}

Page({
  data: {
    isFavorite: false,
    loaded: false,
    fileName: '',
    fileCount: 0, dirCount: 0,
    totalRaw: '0', totalZip: '0', ratio: '—',
    rows: [], allRows: [],
    keyword: '',
    preview: null,   // { name, text } | { name, note }
    bodyH: 0,        // 预览正文 scroll-view 实测高度（px）：scroll-view 需确定高度才能内滚
    busy: false
  },

  onLoad() { this.refreshFavorite(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this._zip = null; },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  pick() {
    const self = this;
    wx.chooseMessageFile({
      count: 1, type: 'file',
      success(res) {
        const file = res.tempFiles && res.tempFiles[0];
        if (!file) return;
        if (!/\.zip$/i.test(file.path) && !/\.zip$/i.test(file.name || '')) {
          wx.showToast({ title: '请选择 .zip 压缩包', icon: 'none' }); return;
        }
        if (file.size > MAX_FILE) { wx.showToast({ title: '压缩包超过 10MB', icon: 'none' }); return; }
        wx.showLoading({ title: '解析中…', mask: true });
        wx.getFileSystemManager().readFile({
          filePath: file.path,
          success(r) {
            try { self.parse(r.data, file.name || file.path); wx.hideLoading(); }
            catch (e) { wx.hideLoading(); wx.showToast({ title: '解析失败：可能不是有效 ZIP', icon: 'none' }); }
          },
          fail() { wx.hideLoading(); wx.showToast({ title: '读取文件失败', icon: 'none' }); }
        });
      }
    });
  },

  parse(buffer, name) {
    const z = zip.openZipLazy(buffer);
    this._zip = z;
    const rows = [];
    let files = 0, dirs = 0, totalRaw = 0, totalZip = 0;
    z.entries.forEach((e, i) => {
      if (e.dir) { dirs++; return; }
      files++;
      totalRaw += e.usize; totalZip += e.csize;
      const ext = extOf(e.name);
      rows.push({
        i, name: e.name.split('/').pop(), path: e.name,
        size: fmtSize(e.usize), raw: e.usize, csize: e.csize,
        kind: TEXT_EXT.indexOf(ext) >= 0 ? 'text' : (IMG_EXT.indexOf(ext) >= 0 ? 'img' : 'bin'),
        indent: (e.name.match(/\//g) || []).length
      });
    });
    rows.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : -1);
    this.setData({
      loaded: true, fileName: name, fileCount: files, dirCount: dirs,
      totalRaw: fmtSize(totalRaw), totalZip: fmtSize(totalZip),
      ratio: totalRaw ? (totalZip / totalRaw * 100).toFixed(0) + '%' : '—',
      allRows: rows, rows, keyword: '', preview: null
    });
  },

  onSearch(e) {
    const kw = e.detail.value.trim().toLowerCase();
    this.setData({
      keyword: e.detail.value,
      rows: kw ? this.data.allRows.filter((r) => r.path.toLowerCase().indexOf(kw) >= 0) : this.data.allRows
    });
  },

  open(e) {
    const idx = e.currentTarget.dataset.i;
    const row = this.data.allRows.filter((r) => r.i === idx)[0];
    if (!row) return;
    const entry = this._zip.entries[row.i];
    this.setData({ bodyH: 0 });   // 每次换文件重新测高
    if (row.kind === 'text') {
      const text = this._zip.readText(entry);
      if (text == null) { this.setData({ preview: { name: row.name, note: '无法解压该条目（不支持的压缩方式或已损坏）' } }); return; }
      const cut = text.length > PREVIEW_MAX;
      this.setData({ preview: { name: row.name, text: cut ? text.slice(0, PREVIEW_MAX) : text, note: cut ? '文件较大，仅预览前 200KB' : '' } }, () => this.measureBody());
    } else if (row.kind === 'img') {
      this.setData({ preview: { name: row.name, note: '图片文件：' + row.size + '，出于体积与安全考虑不在包内直接渲染。' } });
    } else {
      this.setData({ preview: { name: row.name, note: '二进制文件：' + row.size + '，无法以文本预览。' } });
    }
  },

  // 抽屉展开后实测：正文高 = sheet 实高 - 头部高（sheet 撑到 max-height 78vh 才有稳定值）
  measureBody() {
    const q = wx.createSelectorQuery();
    q.select('.sheet').boundingClientRect();
    q.select('.sheet-head').boundingClientRect();
    q.exec((res) => {
      const sheet = res[0], head = res[1];
      if (!sheet || !head || !sheet.height) return;
      this.setData({ bodyH: Math.max(200, Math.floor(sheet.height - head.height)) });
    });
  },

  // 一键复制预览全文（含 200KB 截断后的可见部分）
  copyText() {
    const p = this.data.preview;
    if (!p || !p.text) return;
    wx.setClipboardData({ data: p.text });
  },

  closePreview() { this.setData({ preview: null, bodyH: 0 }); },
  noop() {},
  reset() { this._zip = null; this.setData({ loaded: false, rows: [], allRows: [], preview: null, keyword: '', fileName: '', fileCount: 0 }); }
});
