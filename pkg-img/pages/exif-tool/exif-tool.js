// 图片 EXIF 查看 / 抹除：选一张手机里的照片，本机解析 JPEG 的 APP1(Exif) 段，
// 列出相机、参数、时间、GPS 等元数据；「抹除」按分段结构重建 JPEG、丢弃元数据段，
// 像素与画质完全无损（不重压缩），可保存到相册用于分享前去隐私。全程本机、不上传。
const storage = require('../../../utils/storage');
const exif = require('./exif-lib');

const TOOL_ID = 'exif-tool';
const MAX_BYTES = 12 * 1024 * 1024; // 微信侧读取上限保护

function fmtSize(n) {
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
  return (n / 1024 / 1024).toFixed(2) + ' MB';
}

Page({
  data: {
    isFavorite: false,
    loaded: false,
    src: '',            // 预览图路径
    sizeText: '0',
    hasExif: false,
    fields: [],         // [{label,value}]
    stripped: false,    // 是否已生成抹除图
    strippedSrc: '',
    afterText: '',
    savedFree: '',
    saved: false
  },

  onLoad() { this.refreshFavorite(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this._bytes = null; },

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
    wx.chooseImage({
      count: 1, sizeType: ['original'],
      success(res) {
        const path = res.tempFilePaths && res.tempFilePaths[0];
        if (!path) return;
        const info = (res.tempFiles && res.tempFiles[0]) || {};
        if (info.size && info.size > MAX_BYTES) { wx.showToast({ title: '图片过大，请换一张', icon: 'none' }); return; }
        self.readAndParse(path);
      }
    });
  },

  readAndParse(path) {
    const self = this;
    wx.showLoading({ title: '解析中…', mask: true });
    wx.getFileSystemManager().readFile({
      filePath: path,
      success(r) {
        try {
          const bytes = new Uint8Array(r.data);
          const size = bytes.byteLength;
          if (bytes[0] !== 0xFF || bytes[1] !== 0xD8) {
            wx.hideLoading();
            self.setData({ loaded: true, src: path, sizeText: fmtSize(size), hasExif: false, fields: [], stripped: false, strippedSrc: '', saved: false });
            wx.showToast({ title: '非 JPEG，可能不含 EXIF', icon: 'none' });
            return;
          }
          self._bytes = bytes;
          const p = exif.parseExif(bytes);
          self.setData({
            loaded: true, src: path, sizeText: fmtSize(size),
            hasExif: p.hasExif, fields: p.fields,
            stripped: false, strippedSrc: '', saved: false
          });
          wx.hideLoading();
        } catch (e) { wx.hideLoading(); wx.showToast({ title: '解析失败', icon: 'none' }); }
      },
      fail() { wx.hideLoading(); wx.showToast({ title: '读取图片失败', icon: 'none' }); }
    });
  },

  strip() {
    if (!this._bytes) return;
    const self = this;
    wx.showLoading({ title: '抹除中…', mask: true });
    try {
      const out = exif.stripExif(this._bytes);
      const before = this._bytes.byteLength, after = out.byteLength;
      const dest = wx.env.USER_DATA_PATH + '/noexif_' + Date.now() + '.jpg';
      wx.getFileSystemManager().writeFile({
        filePath: dest, data: out.buffer,
        success() {
          wx.hideLoading();
          self._outPath = dest;
          self.setData({ stripped: true, strippedSrc: dest, saved: false, afterText: fmtSize(after), savedFree: fmtSize(Math.max(0, before - after)) });
        },
        fail() { wx.hideLoading(); wx.showToast({ title: '写入临时文件失败', icon: 'none' }); }
      });
    } catch (e) { wx.hideLoading(); wx.showToast({ title: '抹除失败', icon: 'none' }); }
  },

  saveAlbum() {
    if (!this._outPath) return;
    const self = this;
    wx.saveImageToPhotosAlbum({
      filePath: this._outPath,
      success() { self.setData({ saved: true }); wx.showToast({ title: '已保存到相册', icon: 'success' }); },
      fail(e) {
        if (e && /auth|deny/i.test(e.errMsg || '')) wx.showToast({ title: '未获相册权限', icon: 'none' });
        else wx.showToast({ title: '保存失败', icon: 'none' });
      }
    });
  },

  reset() {
    this._bytes = null; this._outPath = '';
    this.setData({ loaded: false, src: '', fields: [], hasExif: false, stripped: false, strippedSrc: '', saved: false });
  }
});
