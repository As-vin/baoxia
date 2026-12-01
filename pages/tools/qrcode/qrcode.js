// 二维码生成工具：文本/链接生成 QR 码，或切换 Code128 条形码；支持尺寸与前景/背景配色调节。
// 绘制用 Canvas 2D（type="2d"），保存相册走 canvasToTempFilePath + saveImageToPhotosAlbum（含授权引导）。
// 二维码矩阵来自 utils/qr-encode.js，条形码编码来自 utils/barcode-code128.js，均本机计算。
const storage = require('../../../utils/storage');
const qr = require('../../../utils/qr-encode');
const bc = require('../../../utils/barcode-code128');
const canvasNode = require('../../../utils/canvas-node');

const TOOL_ID = 'qrcode';
// 二维码与条形码共用同一份示例（纯 ASCII，两种模式都能编）
const EXAMPLE_QR = 'Hello';
const EXAMPLE_BAR = 'Hello';
const QUIET = 2;              // QR 静区模块数
// 尺寸档位按「导出清晰度」划分：预览盒大小固定，只有位图分辨率随档位变化，保存到相册的图片尺寸才真实不同
const SIZE_PRESETS = [{ id: 's', name: '标清', px: 512 }, { id: 'm', name: '高清', px: 1024 }, { id: 'l', name: '超清', px: 2048 }];
// 前景色 8 色（深/中调为主，保证与浅背景对比度）；背景色 8 色（浅调为主）；搭配遵循深配浅
const FG_COLORS = ['#000000', '#172033', '#1E3A8A', '#0E7490', '#0F7A4A', '#B91C1C', '#7C3AED', '#4F46E5'];
const BG_COLORS = ['#FFFFFF', '#FDFBF7', '#F8F9FC', '#F5F7FF', '#FEF3C7', '#EAF7EF', '#E0F2FE', '#F1F5F9'];
const DEF_FG = '#172033';
const DEF_BG = '#FFFFFF';

// 旧缓存可能存着已收敛掉的色值/档位，不在新表内时回退默认，避免选中态丢失
function inList(list, value) { return list.indexOf(value) >= 0; }

// Code128 是一维码国际标准，只编 ASCII 32–126（数字/字母/常用符号），“不支持中文”不是实现缺陷。
// 报错时把非法字符举出来，用户才知道要改哪几个字。
function nonAscii(src) {
  const out = [];
  for (let i = 0; i < src.length && out.length < 4; i++) {
    const c = src.charCodeAt(i);
    if (c < 32 || c > 126) out.push(src.charAt(i));
  }
  return out.join('、');
}
// 扫码结果的码制字段各家版本写法不一（QR / qrCode 都可能），统一按“是不是二维码”判
function modeOfScan(scanType) {
  return /BAR|DATAMAT|PDF/i.test(String(scanType || '')) ? 'bar' : 'qr';
}
// 取当前码制能编得进去的示例
function exampleOf(mode) {
  return mode === 'bar' ? EXAMPLE_BAR : EXAMPLE_QR;
}

Page({
  data: {
    isFavorite: false,
    mode: 'qr',                 // qr / bar
    content: EXAMPLE_QR,
    example: EXAMPLE_QR,        // 跟随码制的示例文案（按钮文案与载入内容同源）
    sizeId: 'm',
    sizePx: 1024,
    fg: DEF_FG,
    bg: DEF_BG,
    fgColors: FG_COLORS,
    bgColors: BG_COLORS,
    sizePresets: SIZE_PRESETS,
    info: '',                   // 版本/规格说明
    error: '',
    barBlocked: false           // 内容含非 ASCII 时置真，给一个“改用二维码”的一键出路
  },

  onLoad() {
    this.refreshFavorite();
    const cache = storage.getToolCache(TOOL_ID) || {};
    if (cache.mode) this.setData({ mode: cache.mode, example: exampleOf(cache.mode) });
    if (typeof cache.sizeId === 'string') {
      const p = SIZE_PRESETS.find(x => x.id === cache.sizeId);
      if (p) this.setData({ sizeId: p.id, sizePx: p.px });
    }
    if (cache.fg && inList(FG_COLORS, cache.fg)) this.setData({ fg: cache.fg });
    if (cache.bg && inList(BG_COLORS, cache.bg)) this.setData({ bg: cache.bg });
  },
  onReady() { this.draw(); },   // 首次 canvas 就绪后绘制
  onShow() { this.refreshFavorite(); },
  onUnload() { this.data.content = ''; },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  onContent(e) { this.setData({ content: e.detail.value }); this.draw(); },
  setMode(e) { this.applyMode(e.currentTarget.dataset.mode); },
  // 切码制时一并换掉示例：条形码给的示例必须当场能编进去，否则用户点到的第一个按钮就是报错
  applyMode(mode) {
    const patch = { mode: mode, example: exampleOf(mode) };
    // 切到条形码时，如果当前内容含非 ASCII（如中文示例），自动换成条形码示例，否则编不出来直接报错
    if (mode === 'bar') {
      const cur = this.data.content || '';
      if (!cur || /[\u4e00-\u9fa5\u3000-\u303F\uFF00-\uFFEF]/.test(cur)) {
        patch.content = EXAMPLE_BAR;
      }
    }
    this.setData(patch); this.savePrefs(); this.draw();
  },
  // 中文等非 ASCII 内容编不进一维码，一键切回二维码（不用用户自己去找开关）
  switchToQR() { this.applyMode('qr'); },
  setSize(e) {
    const p = SIZE_PRESETS.find(x => x.id === e.currentTarget.dataset.id);
    this.setData({ sizeId: p.id, sizePx: p.px }); this.savePrefs(); this.draw();
  },
  setFg(e) { this.setData({ fg: e.currentTarget.dataset.color }); this.savePrefs(); this.draw(); },
  setBg(e) { this.setData({ bg: e.currentTarget.dataset.color }); this.savePrefs(); this.draw(); },

  savePrefs() {
    storage.setToolCache(TOOL_ID, { mode: this.data.mode, sizeId: this.data.sizeId, fg: this.data.fg, bg: this.data.bg });
  },

  // 取 canvas 2d 节点：预览盒尺寸由 wxss 固定为 400rpx，位图分辨率直接按导出档位设置，
  // 这样保存相册的图片大小随档位真实变化，预览也不会因盒子里放大分辨率而变小。
  getCtx(cb) {
    // 先重试几次再报错：首屏还没渲染完时真机偶发查不到节点，直接报「画布未就绪」是误报
    canvasNode.queryNode2d(this, '#qrCanvas', (canvas) => {
      if (!canvas) { this.setData({ error: '画布未就绪，请退出本页重进后再试' }); return; }
      const px = this.data.sizePx;
      canvas.width = px;
      canvas.height = px;
      const ctx = canvas.getContext('2d');
      this._canvas = canvas;
      cb(ctx, px);
    });
  },

  draw() {
    const content = this.data.content || '';
    if (!content) { this.setData({ info: '', error: '', barBlocked: false }); return; }
    this.setData({ error: '', barBlocked: false });
    this.getCtx((ctx, side) => {
      ctx.fillStyle = this.data.bg;
      ctx.fillRect(0, 0, side, side);
      ctx.fillStyle = this.data.fg;
      try {
        if (this.data.mode === 'qr') this.drawQR(ctx, side, content);
        else this.drawBar(ctx, side, content);
      } catch (e) {
        this.setData({ error: '内容过长或无法编码：' + (e && e.message ? e.message : '未知错误') });
      }
    });
  },

  drawQR(ctx, side, content) {
    const m = qr.generate(content);
    const n = m.size + QUIET * 2;
    const cell = Math.floor(side / n);
    const offset = Math.floor((side - cell * n) / 2);
    for (let r = 0; r < m.size; r++) {
      for (let c = 0; c < m.size; c++) {
        if (m.modules[r][c]) {
          ctx.fillRect(offset + (c + QUIET) * cell, offset + (r + QUIET) * cell, cell, cell);
        }
      }
    }
    this.setData({ info: 'QR 版本 ' + m.version + ' · ' + m.size + '×' + m.size + ' 模块 · 导出 ' + side + '×' + side });
  },

  drawBar(ctx, side, content) {
    const enc = bc.encode(content);
    if (enc.error) {
      const bad = nonAscii(content);
      this.setData({
        barBlocked: true,
        error: '条形码（Code128）国际标准只支持数字、字母和常用符号（ASCII 32–126），中文编不进去' +
          (bad ? '，当前内容里的“' + bad + '”就是编不了的字符。' : '。') + '二维码能装中文，点下面按钮直接切过去。'
      });
      return;
    }
    // 条码宽度用浮点而不是取整：取整后总宽会超出画布，长内容右端被裁掉，扫出来就是缺码
    const module = side / enc.total;
    if (module < 1) {
      this.setData({ info: 'Code128B · ' + enc.total + ' 模块宽 · 导出 ' + side + '×' + side });
      this.setData({ error: '内容偏长，当前档位下条纹会细到扫不出来，建议选超清 2048 或改用二维码。' });
    }
    const barWidth = module * enc.total;
    let x = Math.floor((side - barWidth) / 2);
    const top = Math.floor(side * 0.12);
    const barHeight = Math.floor(side * 0.76);
    for (let i = 0; i < enc.widths.length; i++) {
      const w = enc.widths[i] * module;
      if (i % 2 === 0) ctx.fillRect(x, top, w, barHeight); // 偶数索引=黑条
      x += w;
    }
    this.setData({ info: 'Code128B · ' + enc.total + ' 模块宽 · 导出 ' + side + '×' + side });
  },

  /* ---------- 保存到相册 ---------- */
  save() {
    if (!this._canvas) { wx.showToast({ title: '请先生成内容', icon: 'none' }); return; }
    const px = this.data.sizePx;
    wx.canvasToTempFilePath({
      canvas: this._canvas,
      x: 0, y: 0, width: px, height: px, destWidth: px, destHeight: px,
      success: (res) => this.doSaveAlbum(res.tempFilePath),
      fail: () => wx.showToast({ title: '生成图片失败', icon: 'none' })
    });
  },

  doSaveAlbum(filePath) {
    wx.saveImageToPhotosAlbum({
      filePath,
      success: () => {
        try { wx.vibrateShort({ type: 'medium' }); } catch (e) { wx.vibrateShort(); } // 保存成功触感确认
        wx.showToast({ title: '已保存到相册', icon: 'success' });
      },
      fail: (err) => {
        // 授权被拒时引导用户到设置页开启「保存到相册」权限
        if (err && err.errMsg && err.errMsg.indexOf('auth') >= 0) {
          wx.showModal({
            title: '需要相册权限',
            content: '保存图片需要「保存到相册」权限，是否前往设置开启？',
            confirmText: '去设置',
            success: (r) => { if (r.confirm) wx.openSetting(); }
          });
        } else {
          wx.showToast({ title: '保存失败', icon: 'none' });
        }
      }
    });
  },

  loadExample() { this.setData({ content: this.data.example }); this.draw(); },

  // 扫码读取：可调起相机或从相册选图，结果回填内容区并按对应码制重绘
  scanRead() {
    wx.scanCode({
      scanType: ['qrCode', 'barCode'],
      onlyFromCamera: false,
      success: (res) => {
        const v = (res && res.result) || '';
        if (!v) { wx.showToast({ title: '未识别到内容', icon: 'none' }); return; }
        const mode = modeOfScan(res.scanType);
        this.setData({ content: v, mode: mode, example: exampleOf(mode) });
        this.savePrefs();
        this.draw();
        wx.showToast({ title: '已读取', icon: 'success' });
      },
      // 开发者工具里扫不了码，这里必须把“为什么没反馈”说出来，否则用户只会觉得“扫不上”
      fail: () => wx.showToast({ title: '未识别到码（模拟器不能扫码，请真机试）', icon: 'none', duration: 2500 })
    });
  }
});
