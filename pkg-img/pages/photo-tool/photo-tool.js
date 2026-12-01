// 图片处理工具（分包 pkg-img）：证件照改尺寸 / 压缩到指定 KB / 复印件水印，成品存相册。
// 立项依据（开发设计规范 1.1 五问）：直接吃本机相册照片、产出可交件的成品文件、尺寸是确定性换算、
// 现场（报名窗口/打印店）要马上用 —— 四条都站在 AI 射程外，所以值得做。
// 画布走两条路：canvas 2d（可裁切、能按像素做复印件增强）；查不到 2d 节点的机型退 canvas-id 旧接口
// （旧接口 drawImage 不支持源区裁切 → 只能留白输出，且没有像素读取 → 黑白增强跳过，页面会说明）。
// 全程本机处理，不上传、不走网络。
const storage = require('../../../utils/storage');
const spec = require('./photo-spec');

const TOOL_ID = 'photo-tool';
const MAX_SIDE = 1600;      // 输出长边上限：网报与打印都够，真机 canvas 内存也吃得住
const TARGETS = [20, 50, 100, 200, 500];
const A4 = [930, 1317];     // A4 @150dpi 竖版（复印件打印够用；300dpi 会顶到画布上限）

function pad2(n) { return n < 10 ? '0' + n : '' + n; }
function today() { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function why(e) {
  const s = e && (e.errMsg || e.message) ? String(e.errMsg || e.message) : '';
  if (/privacy|declared/i.test(s)) return '小程序未声明相关隐私接口，请作者在后台「用户隐私保护指引」勾选「相册（写入）/相册（读取）」';
  if (/cancel/i.test(s)) return '';
  return s || '未知错误';
}

// canvas 2d：可直接控制 backing store 像素尺寸，输出的就是目标像素数（证件照要求精确到 px）
function twoDApi(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    kind: '2d',
    load(src, done) {
      let img = null;
      try { img = canvas.createImage(); } catch (e) { return done('当前机型不支持图片解码'); }
      img.onload = () => done(null, img);
      img.onerror = () => done('图片读取失败，换一张试试');
      img.src = src;
    },
    size(w, h) { canvas.width = w; canvas.height = h; ctx.setTransform(1, 0, 0, 1, 0, 0); },
    fill(c) { ctx.fillStyle = c; },
    rect(x, y, w, h) { ctx.fillRect(x, y, w, h); },
    alpha(a) { ctx.globalAlpha = a; },
    font(px) { ctx.font = px + 'px sans-serif'; },
    center() { ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; },
    save() { ctx.save(); },
    restore() { ctx.restore(); },
    move(x, y) { ctx.translate(x, y); },
    turn(r) { ctx.rotate(r); },
    text(t, x, y) { ctx.fillText(t, x, y); },
    img(img, g) { ctx.drawImage(img, g.sx, g.sy, g.sw, g.sh, g.dx, g.dy, g.dw, g.dh); },
    // 复印件增强：压掉彩底、拉开明暗，让彩色扫描件打印出来接近黑白复印件
    gray() {
      try {
        const d = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const p = d.data;
        for (let i = 0; i < p.length; i += 4) {
          const y = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
          const v = y < 90 ? y * 0.7 : y > 200 ? 255 : Math.min(255, (y - 90) * 1.35 + 70);
          p[i] = p[i + 1] = p[i + 2] = v;
        }
        ctx.putImageData(d, 0, 0);
        return true;
      } catch (e) { return false; }
    },
    flush(cb) { cb(); },
    out(w, h, q, cb) {
      wx.canvasToTempFilePath({
        canvas, fileType: 'jpg', quality: q, destWidth: w, destHeight: h,
        success: (r) => cb(null, r.tempFilePath),
        fail: (e) => cb(why(e) || '生成图片失败')
      });
    }
  };
}
// 旧接口兜底：按 CSS 尺寸绘制，清晰度靠 destWidth/destHeight 拉回目标像素
function legacyApi(ctx, page) {
  return {
    kind: 'legacy', src: '',
    load(src, done) { this.src = src; done(null, src); },
    size() {},
    fill(c) { if (ctx.setFillStyle) ctx.setFillStyle(c); else ctx.fillStyle = c; },
    rect(x, y, w, h) { ctx.fillRect(x, y, w, h); },
    alpha(a) { if (ctx.setGlobalAlpha) ctx.setGlobalAlpha(a); else ctx.globalAlpha = a; },
    font(px) { if (ctx.setFontSize) ctx.setFontSize(px); },
    center() { if (ctx.setTextAlign) ctx.setTextAlign('center'); if (ctx.setTextBaseline) ctx.setTextBaseline('middle'); },
    save() { if (ctx.save) ctx.save(); },
    restore() { if (ctx.restore) ctx.restore(); },
    move(x, y) { if (ctx.translate) ctx.translate(x, y); },
    turn(r) { if (ctx.rotate) ctx.rotate(r); },
    text(t, x, y) { ctx.fillText(t, x, y); },
    img(_, g) { ctx.drawImage(this.src, g.dx, g.dy, g.dw, g.dh); },   // 不支持源区裁切
    gray() { return false; },
    flush(cb) { ctx.draw(false, cb); },
    out(w, h, q, cb) {
      wx.canvasToTempFilePath({
        canvasId: 'pcLegacy', x: 0, y: 0, width: w, height: h, destWidth: w, destHeight: h,
        fileType: 'jpg', quality: q,
        success: (r) => cb(null, r.tempFilePath),
        fail: (e) => cb(why(e) || '生成图片失败')
      }, page);
    }
  };
}

Page({
  data: {
    tab: 'id',
    specs: spec.SPECS, specId: 'one', mode: 'cover', bg: 'white', customW: '', customH: '',
    targets: TARGETS, targetKB: 100,
    purpose: '', withDate: true, density: 'normal', gray: true, paper: 'a4',
    src: null, srcText: '', out: null, note: '', err: '',
    busy: false, cvW: 300, cvH: 400, isFavorite: false, todayText: today()
  },

  onLoad() {
    const cache = storage.getToolCache(TOOL_ID) || {};
    this.setData({
      tab: cache.tab || 'id', specId: cache.specId || 'one', mode: cache.mode || 'cover',
      bg: cache.bg || 'white', targetKB: cache.targetKB || 100, purpose: cache.purpose || '',
      withDate: cache.withDate !== false, density: cache.density || 'normal',
      gray: cache.gray !== false, paper: cache.paper || 'a4'
    });
    this.refreshFavorite();
  },
  onShow() { this.refreshFavorite(); },
  onUnload() { this._dead = true; },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find((item) => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },
  save() {
    const d = this.data;
    try {
      storage.setToolCache(TOOL_ID, {
        tab: d.tab, specId: d.specId, mode: d.mode, bg: d.bg, targetKB: d.targetKB,
        purpose: d.purpose, withDate: d.withDate, density: d.density, gray: d.gray, paper: d.paper
      });
    } catch (e) { /* 设置项存不下不影响出图 */ }
  },

  setTab(e) {
    const tab = e.currentTarget.dataset.tab;
    if (tab === this.data.tab) return;
    this.setData({ tab, out: null, err: '' });
    this.save();
    if (this.src) this.run();
  },

  /* ---------- 选图：相册或拍一张，尺寸与体积都记下来 ---------- */
  pick() {
    const self = this;
    const got = (path, size) => {
      wx.getImageInfo({
        src: path,
        success: (info) => {
          self.src = { path: info.path || path, w: info.width, h: info.height, size: size || 0 };
          self.setData({
            src: { path: self.src.path, w: info.width, h: info.height },
            srcText: info.width + '×' + info.height + (size ? ' · ' + spec.fmtKB(size) : ''),
            out: null, err: ''
          });
          self.run();
        },
        fail: (e) => self.bad('读图失败：' + (why(e) || '格式不支持'))
      });
    };
    if (wx.chooseMedia) {
      wx.chooseMedia({
        count: 1, mediaType: ['image'], sourceType: ['album', 'camera'], sizeType: ['original'],
        success: (r) => { const f = r.tempFiles[0]; got(f.tempFilePath, f.size); },
        fail: (e) => self.chooseFail(e)
      });
      return;
    }
    wx.chooseImage({
      count: 1, sizeType: ['original'], sourceType: ['album', 'camera'],
      success: (r) => got(r.tempFilePaths[0], (r.tempFiles && r.tempFiles[0] && r.tempFiles[0].size) || 0),
      fail: (e) => self.chooseFail(e)
    });
  },
  chooseFail(e) {
    const s = why(e);
    if (!s) return;                                    // 取消不提示
    this.bad(s);
  },
  reset() {
    this.src = null;
    this.setData({ src: null, srcText: '', out: null, err: '' });
  },

  /* ---------- 参数：改一处就重出一版（结果只留最近一版，避免堆内存） ---------- */
  setSpec(e) { this.setData({ specId: e.currentTarget.dataset.id }, () => { this.save(); this.run(); }); },
  setMode(e) { this.setData({ mode: e.currentTarget.dataset.m }, () => { this.save(); this.run(); }); },
  setBg(e) { this.setData({ bg: e.currentTarget.dataset.bg }, () => { this.save(); this.run(); }); },
  onCustom(e) {
    const k = e.currentTarget.dataset.k;
    const patch = {};
    patch[k] = e.detail.value;
    this.setData(patch, () => { if (this.src) this.run(); });
  },
  useTarget(e) { this.setData({ targetKB: Number(e.currentTarget.dataset.kb) }, () => { this.save(); this.run(); }); },
  onTargetInput(e) {
    const v = Number(e.detail.value);
    this.setData({ targetKB: v > 0 && v <= 5000 ? v : this.data.targetKB }, () => this.save());
  },
  runTarget() { this.save(); this.run(); },
  setPurpose(e) { this.setData({ purpose: e.detail.value }); },
  savePurpose() { this.save(); this.run(); },
  toggleDate() { this.setData({ withDate: !this.data.withDate }, () => { this.save(); this.run(); }); },
  setDensity(e) { this.setData({ density: e.currentTarget.dataset.d }, () => { this.save(); this.run(); }); },
  toggleGray() { this.setData({ gray: !this.data.gray }, () => { this.save(); this.run(); }); },
  setPaper(e) { this.setData({ paper: e.currentTarget.dataset.p }, () => { this.save(); this.run(); }); },

  run() {
    if (!this.src) return;
    if (this._exporting) { wx.showToast({ title: '正在处理上一张', icon: 'none' }); return; }
    if (this.data.tab === 'id') this.makeId();
    else if (this.data.tab === 'zip') this.makeZip();
    else this.makeMark();
  },

  // 拿一个「能画」的句柄：先试 canvas 2d，节点为空 / 回调不回来 / 取不到上下文时退旧接口
  withCanvas(done) {
    const self = this;
    let tries = 0, settled = false, answered = false;
    function toLegacy() {
      if (settled) return;
      settled = true;
      try {
        const ctx = wx.createCanvasContext && wx.createCanvasContext('pcLegacy', self);
        if (ctx) { done(null, legacyApi(ctx, self)); return; }
      } catch (e) { /* 旧接口也不给，只能报错 */ }
      done('当前微信版本不支持图片处理，请升级微信后重试');
    }
    (function attempt() {
      if (settled || self._dead) return;
      answered = false;
      const dog = setTimeout(() => { if (!answered) toLegacy(); }, 1300);   // 有的机型 exec 回调根本不回来
      let q = null;
      try { q = wx.createSelectorQuery().in(self).select('#pcCanvas').fields({ node: true, size: true }); }
      catch (e) { clearTimeout(dog); return toLegacy(); }
      if (!q) { clearTimeout(dog); return toLegacy(); }
      q.exec((res) => {
        clearTimeout(dog);
        if (settled) return;
        answered = true;
        const node = res && res[0] && res[0].node;
        if (node) {
          try { settled = true; done(null, twoDApi(node)); return; }
          catch (e) { return toLegacy(); }
        }
        if (++tries < 3) setTimeout(attempt, 90);
        else toLegacy();
      });
    })();
  },

  // 统一出图入口：取画布 → 解码图片 → 回调里画
  prepare(W, H, cb) {
    const self = this;
    this._exporting = true;
    this.setData({ cvW: W, cvH: H }, () => {
      setTimeout(() => {
        self.withCanvas((err, api) => {
          if (err) { self.stop(); return cb(err); }
          api.size(W, H);
          api.load(self.src.path, (e2, img) => {
            if (e2) { self.stop(); return cb(e2); }
            cb(null, api, img);
          });
        });
      }, 30);            // 等尺寸落地再画，否则真机会拿到一截空白图
    });
  },
  // 画主体：铺底 → 按比例放图（legacy 走留白，因为旧接口不能裁切）
  paint(api, img, W, H, mode, bg) {
    const useMode = api.kind === 'legacy' ? 'contain' : mode;
    const g = spec.fit(this.src.w, this.src.h, W, H, useMode);
    api.fill(bg);
    api.rect(0, 0, W, H);
    api.img(img, g);
    return g;
  },
  // 平铺水印：旋转坐标系下逐格落字，颜色压在中灰，别抢主体也别太淡
  stamp(api, W, H, text, lay) {
    const rad = (lay.angle * Math.PI) / 180;
    api.save();
    api.fill('#5A5F6B');
    api.alpha(lay.alpha);
    api.font(lay.font);
    api.center();
    spec.tiles(W, H, lay).forEach((p) => {
      api.save();
      api.move(p.x, p.y);
      api.turn(rad);
      api.text(text, 0, 0);
      api.restore();
    });
    api.restore();
  },

  /* ---------- 1. 证件照：按规格出精确像素 ---------- */
  makeId() {
    const self = this;
    const s = spec.SPECS.filter((x) => x.id === this.data.specId)[0];
    const t = spec.targetOf(s, { w: this.data.customW, h: this.data.customH });
    if (!t) { this.stop(); return this.bad('自定义尺寸要填宽和高的像素（1–4096）'); }
    this.showBusy('处理中');
    this.setData({ err: '' });
    this.prepare(t.w, t.h, (err, api, img) => {
      if (err) { self.stop(); return self.bad(err); }
      self.paint(api, img, t.w, t.h, self.data.mode, spec.bgHex(self.data.bg));
      if (api.kind === 'legacy' && self.data.mode === 'cover') self._hint = '当前机型不支持裁切，已按留白模式输出';
      else self._hint = '';
      if (self.src.w < t.w && self.src.h < t.h) self._hint = '原图小于目标尺寸，已放大（细节可能发虚）' + (self._hint ? '；' + self._hint : '');
      api.flush(() => {
        api.out(t.w, t.h, 0.96, (e2, path) => {
          if (e2) { self.stop(); return self.bad('生成图片失败：' + e2); }
          self.sizeOf(path, (size) => {
            self.stop();
            self.setData({
              out: { path, w: t.w, h: t.h, sizeText: spec.fmtKB(size) },
              note: t.note + ' · 目标 ' + t.w + '×' + t.h + 'px' + (self._hint ? '（' + self._hint + '）' : ''),
              err: ''
            });
          });
        });
      });
    });
  },

  /* ---------- 2. 压缩：质量档逐档试，还超标就缩尺寸再来一轮 ---------- */
  makeZip() {
    const self = this;
    const src = this.src;
    const targetBytes = Math.round(this.data.targetKB * 1024);
    this.setData({ err: '' });
    if (src.size && src.size <= targetBytes) {
      this.setData({
        out: { path: src.path, w: src.w, h: src.h, sizeText: spec.fmtKB(src.size) },
        note: '原图 ' + spec.fmtKB(src.size) + ' 已在 ' + this.data.targetKB + 'KB 以内，未做二次压缩（直接用原图即可）'
      });
      return;
    }
    const long = Math.max(src.w, src.h);
    const k0 = long > MAX_SIDE ? MAX_SIDE / long : 1;
    this._zip = {
      w: Math.round(src.w * k0), h: Math.round(src.h * k0),
      targetBytes, best: null, rounds: 0
    };
    this.showBusy('压缩中');
    this.prepare(this._zip.w, this._zip.h, (err, api, img) => {
      if (err) { self.stop(); return self.bad(err); }
      self._api = api;
      self._img = img;
      self.zipRound();
    });
  },
  zipRound() {
    const self = this;
    const z = this._zip;
    this.setData({ cvW: z.w, cvH: z.h }, () => {
      setTimeout(() => { self._api.size(z.w, z.h); self.zipStep(0); }, 30);
    });
  },
  zipStep(i) {
    const self = this;
    const z = this._zip;
    if (i >= spec.Q_STEPS.length) return this.zipShrink();
    const q = spec.Q_STEPS[i];
    this.paint(this._api, this._img, z.w, z.h, 'contain', '#FFFFFF');   // 白底：透明 PNG 转 JPG 不会发黑
    this._api.flush(() => {
      self._api.out(z.w, z.h, q, (err, path) => {
        if (err) { self.stop(); return self.bad('生成图片失败：' + err); }
        self.sizeOf(path, (size) => {
          if (!z.best || size < z.best.size) z.best = { path, size, w: z.w, h: z.h, q };
          if (size <= z.targetBytes) return self.finishZip(z.best, true);
          self.zipStep(i + 1);
        });
      });
    });
  },
  zipShrink() {
    const z = this._zip;
    const nx = spec.nextScale(z.w, z.h, z.targetBytes, z.best ? z.best.size : z.targetBytes * 2);
    z.rounds++;
    if (!nx || z.rounds > 5) return this.finishZip(z.best, false);
    z.w = nx.w;
    z.h = nx.h;
    this.zipRound();
  },
  finishZip(best, hit) {
    this.stop();
    if (!best) return this.bad('压缩失败：一张都没生成出来');
    const kb = this.data.targetKB;
    this.setData({
      out: { path: best.path, w: best.w, h: best.h, sizeText: spec.fmtKB(best.size) },
      note: hit
        ? '已压到 ' + kb + 'KB 以内：质量档 ' + Math.round(best.q * 100) + '%、尺寸 ' + best.w + '×' + best.h + 'px'
        : '已压到最小可用尺寸仍有 ' + spec.fmtKB(best.size) + '，达不到 ' + kb + 'KB；要么放宽目标大小，要么换低像素原图',
      err: ''
    });
  },

  /* ---------- 3. 复印件水印：纸面排版 + 斜向平铺「仅供……使用」 ---------- */
  makeMark() {
    const self = this;
    const src = this.src;
    let W, H;
    if (this.data.paper === 'a4') { W = A4[0]; H = A4[1]; }
    else {
      const k = Math.max(src.w, src.h) > MAX_SIDE ? MAX_SIDE / Math.max(src.w, src.h) : 1;
      W = Math.round(src.w * k);
      H = Math.round(src.h * k);
    }
    const text = spec.stampText(this.data.purpose, this.data.withDate, today());
    const lay = spec.markLayout(W, H, text, this.data.density);
    this.showBusy('出图中');
    this.setData({ err: '' });
    this.prepare(W, H, (err, api, img) => {
      if (err) { self.stop(); return self.bad(err); }
      self.paint(api, img, W, H, 'contain', '#FFFFFF');
      let grayHint = '';
      if (self.data.gray && !api.gray()) grayHint = '当前机型不支持黑白增强，已输出彩色版';
      self.stamp(api, W, H, text, lay);
      api.flush(() => {
        api.out(W, H, 0.9, (e2, path) => {
          if (e2) { self.stop(); return self.bad('生成图片失败：' + e2); }
          self.sizeOf(path, (size) => {
            self.stop();
            self.setData({
              out: { path, w: W, h: H, sizeText: spec.fmtKB(size) },
              note: (self.data.paper === 'a4' ? 'A4 纸面 150dpi' : '按原图比例') + ' · ' + W + '×' + H + 'px' +
                ' · 水印「' + text + '」' + (grayHint ? ' · ' + grayHint : ''),
              err: ''
            });
          });
        });
      });
    });
  },

  /* ---------- 出图收尾：量大小、存相册、失败说原因 ---------- */
  sizeOf(path, cb) {
    let done = false;
    const finish = (n) => { if (!done) { done = true; cb(n || 0); } };
    setTimeout(() => finish(0), 3000);                 // 个别机型 getFileInfo 不回调：按未知大小继续，别卡住
    try {
      wx.getFileSystemManager().getFileInfo({
        filePath: path,
        success: (r) => finish(r && r.size),
        fail: () => finish(0)
      });
    } catch (e) { finish(0); }
  },
  saveOut() {
    const o = this.data.out;
    if (!o) { wx.showToast({ title: '先处理一张', icon: 'none' }); return; }
    const self = this;
    this.save();
    wx.saveImageToPhotosAlbum({
      filePath: o.path,
      success: () => {
        try { wx.vibrateShort({ type: 'medium' }); } catch (e) { if (wx.vibrateShort) wx.vibrateShort(); }
        wx.showToast({ title: '已存到相册', icon: 'success' });
      },
      fail: (err) => {
        const s = why(err);
        if (/未获得|auth|deny/i.test(s) || (err && err.errMsg && err.errMsg.indexOf('auth') >= 0)) {
          wx.showModal({
            title: '需要相册权限',
            content: '保存到相册的权限没开，去设置里允许？',
            confirmText: '去设置',
            success: (r) => { if (r && r.confirm && wx.openSetting) wx.openSetting(); },
            complete: () => self.bad('未获得相册权限，图片没保存')
          });
        } else if (s) self.bad('保存失败：' + s);
      }
    });
  },
  showBusy(t) { try { wx.showLoading({ title: t, mask: true }); } catch (e) {} this._exporting = true; },
  stop() {
    try { wx.hideLoading(); } catch (e) {}
    this._exporting = false;
  },
  bad(msg) {
    this.stop();
    this.setData({ err: msg, out: null });
    wx.showToast({ title: msg, icon: 'none', duration: 2500 });
  }
});
