// 扫码采集：一台手机连续扫一批码 → 边扫边去重计数 → 清点标记 → 存图 / 导 CSV / 复制。
// 立项依据（开发设计规范 1.1 五问）：清单会保存下来（AI 不存东西）、能吃聊天文件也能出 CSV 文件、
// 成品是表格图和文件、去重计数是确定性算法、收货/盘点/签到就是无网现场 —— 五条全中，属最强 A 档。
// 表格排版与去重口径都在 collect-spec.js（纯函数，node 可断言），页面只管交互与绘制。
const storage = require('../../../utils/storage');
const spec = require('./collect-spec');
const qrLib = require('../../../utils/qr-encode');
const bcLib = require('../../../utils/barcode-code128');
const canvasNode = require('../../../utils/canvas-node');

const TOOL_ID = 'scan-collect';
const PAGE = 40;             // 首屏渲染条数，其余走「继续显示」
const CAP = 2000;            // 清单条目上限，防误粘大文件把 setData 撑爆
// 连续扫码三档速率：数值 = 两次开摄像头的间隔毫秒
const SPEED_PRESETS = [
  { id: 'fast', name: '快', ms: 600 },
  { id: 'normal', name: '正常', ms: 1200 },
  { id: 'slow', name: '慢', ms: 2000 }
];

function why(e) {
  const s = e && (e.errMsg || e.message) ? String(e.errMsg || e.message) : '';
  if (/privacy|declared/i.test(s)) return '小程序未声明相关隐私接口，请作者在后台「用户隐私保护指引」勾选「摄像头 / 相册（写入）」';
  if (/cancel/i.test(s)) return '';
  return s || '未知错误';
}
function dstr() {
  const d = new Date(), p = (n) => (n < 10 ? '0' + n : '' + n);
  return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
}

// WXML 里不能调 indexOf，码制选中态在 js 侧拼成 typeList 直接渲染
function typeView(keys) {
  return spec.SCAN_TYPES.map((t) => ({ key: t.key, label: t.label, on: keys.indexOf(t.key) >= 0 }));
}

// 历史清单在列表里只要名字/条数/时间，时间由 js 侧格式化（wxml 里不能调函数）
function bundlesView(list) {
  return (list || []).map((b) => ({
    id: b.id, name: b.name || '未命名清单', count: b.count || (b.items || []).length,
    at: spec.fmtTime(b.at).slice(0, 16)
  }));
}

// canvas 2d：文字表格绘制通道（可按 dpr 外扩清晰度）
function textApi2d(canvas) {
  const ctx = canvas.getContext('2d');
  return {
    kind: '2d',
    size(w, h) { canvas.width = w; canvas.height = h; ctx.setTransform(1, 0, 0, 1, 0, 0); },
    fill(c) { ctx.fillStyle = c; },
    rect(x, y, w, h) { ctx.fillRect(x, y, w, h); },
    font(px, bold) { ctx.font = (bold ? '700 ' : '') + px + 'px sans-serif'; },
    align(a) { ctx.textAlign = a === 'center' ? 'center' : 'left'; ctx.textBaseline = 'alphabetic'; },
    text(t, x, y) { ctx.fillText(t, x, y); },
    flush(cb) { cb(); },
    out(w, h, cb) {
      wx.canvasToTempFilePath({
        canvas, fileType: 'jpg', quality: 0.95, destWidth: w, destHeight: h,
        success: (r) => cb(null, r.tempFilePath), fail: (e) => cb(why(e) || '生成图片失败')
      });
    }
  };
}
// 兜底通道：不支持 2d 节点的机型仍可出图（清晰度靠 destWidth/destHeight 拉回）
function textApiLegacy(ctx, page) {
  return {
    kind: 'legacy',
    size() {},
    fill(c) { if (ctx.setFillStyle) ctx.setFillStyle(c); else ctx.fillStyle = c; },
    rect(x, y, w, h) { ctx.fillRect(x, y, w, h); },
    font(px, bold) { if (ctx.setFontSize) ctx.setFontSize(px); },
    align(a) { if (ctx.setTextAlign) ctx.setTextAlign(a === 'center' ? 'center' : 'left'); },
    text(t, x, y) { ctx.fillText(t, x, y); },
    flush(cb) { ctx.draw(false, cb); },
    out(w, h, cb) {
      wx.canvasToTempFilePath({
        canvasId: 'scLegacy', x: 0, y: 0, width: w, height: h, destWidth: w, destHeight: h,
        fileType: 'jpg', quality: 0.95,
        success: (r) => cb(null, r.tempFilePath), fail: (e) => cb(why(e) || '生成图片失败')
      }, page);
    }
  };
}

Page({
  data: {
    name: '', items: [], rows: [], filter: 'all', auto: false, types: ['qr', 'bar'], typeList: typeView(['qr', 'bar']), paused: false,
    speed: 'fast', speedList: SPEED_PRESETS,
    total: 0, sum: 0, dup: 0, okN: 0, badN: 0, idleN: 0,
    manual: '', moreCount: 0, shown: PAGE, shownCap: PAGE, keep: spec.KEEP,
    bundles: [], bl: [], busy: false, err: '', cvW: 750, cvH: 400, isFavorite: false,
    showList: false, codeOverlay: null,
    copiedList: false
  },

  onLoad() {
    const cache = storage.getToolCache(TOOL_ID) || {};
    const items = Array.isArray(cache.items) ? cache.items.slice(0, CAP) : [];
    const bundles = Array.isArray(cache.bundles) ? cache.bundles : [];
    const types = Array.isArray(cache.types) && cache.types.length ? cache.types : ['qr', 'bar'];
    this.setData({
      name: cache.name || '', filter: cache.filter || 'all', auto: !!cache.auto,
      speed: cache.speed || 'fast',
      types, typeList: typeView(types),
      bundles, bl: bundlesView(bundles), items
    }, () => this.recalc());
    this.refreshFavorite();
  },
  onShow() { this.recalc(); this.refreshFavorite(); },
  onUnload() { this._dead = true; this.saveNow(); },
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

  saveNow() {
    const d = this.data;
    try {
      storage.setToolCache(TOOL_ID, {
        name: d.name, items: d.items, filter: d.filter, auto: d.auto, speed: d.speed, types: d.types,
        bundles: d.bundles, savedAt: Date.now()
      });
    } catch (e) { /* 存不下不影响本次采集 */ }
  },
  setName(e) { this.setData({ name: e.detail.value }); this.saveNow(); },

  /* ---------- 统计与列表渲染 ---------- */
  recalc() {
    const st = spec.stats(this.data.items);
    const idx = spec.filter(this.data.items, this.data.filter);
    const rows = idx.map((i, r) => {
      const x = this.data.items[i];
      return {
        i, r, code: x.code, n: x.n, seq: i + 1,
        tag: x.tag || spec.guess(x.code), kind: spec.KIND_NAME[x.kind] || x.kind,
        st: x.st, stName: spec.ST_NAME[x.st] || '未核', t: spec.fmtTime(x.t0)
      };
    });
    this._all = rows;
    const shown = Math.min(this.data.shown || PAGE, rows.length);
    this.setData({
      total: st.total, sum: st.sum, dup: st.dup, okN: st.ok, badN: st.bad, idleN: st.idle,
      rows: rows.slice(0, shown), moreCount: Math.max(0, rows.length - shown)
    });
  },
  more() {
    if (!this.data.moreCount) return;
    this.setData({ shown: Math.min(this.data.shown + PAGE, (this._all || []).length) }, () => this.recalc());
  },
  setFilter(e) { this.setData({ filter: e.currentTarget.dataset.f, shown: PAGE }, () => { this.saveNow(); this.recalc(); }); },

  /* ---------- 连续扫码速率 ---------- */
  setSpeed(e) {
    const id = e.currentTarget.dataset.id;
    this.setData({ speed: id }, () => this.saveNow());
  },
  // 按当前速率拿间隔毫秒
  _rescanMs() {
    const p = SPEED_PRESETS.find(x => x.id === this.data.speed);
    return p ? p.ms : 600;
  },

  /* ---------- 扫码：单张与连续两种节奏 ---------- */
  // 主按钮：开了连续就是「开始 / 继续扫」，没开就是只扫一个
  scan() { this.doScan(this.data.auto); },
  // 开关只决定“要不要连续”，不拉摄像头：之前一拨开关就弹相机，想先挑码制都挑不了
  toggleAuto() {
    const auto = !this.data.auto;
    if (!auto) this._looping = false;                 // 关掉连续顺手停掉循环
    this.setData({ auto, paused: false }, () => this.saveNow());
  },
  // 停下来：只停本轮自动重开，连续开关保持为开（拍累了喘口气，下次点「继续」还是连续）
  stopLoop() {
    this._looping = false;
    this.setData({ paused: true });
  },
  // 码制勾选：勾得越少识别越快，条形码场景建议只留条形码
  toggleType(e) {
    const k = e.currentTarget.dataset.k;
    const has = this.data.types.indexOf(k) >= 0;
    const types = has ? this.data.types.filter((x) => x !== k) : this.data.types.concat([k]);
    if (!types.length) { wx.showToast({ title: '至少留一种码制', icon: 'none' }); return; }
    this.setData({ types, typeList: typeView(types) }, () => this.saveNow());
  },
  doScan(loop) {
    const self = this;
    if (loop) { this._looping = true; this.setData({ paused: false }); }
    // 摄像头要时间释放，间隔太短会拿到 scanCode:fail，看起来就像“扫不上”
    const again = () => { if (loop && self._looping && !self._dead) setTimeout(() => self.doScan(true), self._rescanMs()); };
    wx.scanCode({
      scanType: spec.wxTypes(this.data.types),
      onlyFromCamera: false,
      success: (r) => {
        self.add(r.result, spec.kindOf(r.scanType, r.result), true);
        again();
      },
      fail: (e) => {
        self._looping = false;                       // 取消就是“不扫了”，不再重开
        const s = why(e);
        if (s) { self.setData({ paused: true }); self.bad(s); }
      }
    });
  },

  // 一条结果进清单：重复自然累计，成功用震动反馈（连续扫时不用看屏幕）
  add(code, kind, buzz) {
    if (!this.data.items.length && !this.data.name) {
      this.setData({ name: spec.fmtTime(Date.now()).slice(0, 10) + ' 采集' });
    }
    const r = spec.push(this.data.items, code, kind, Date.now());
    if (r.index < 0) { wx.showToast({ title: '没识别到内容', icon: 'none' }); return; }
    if (this.data.items.length >= CAP && !r.dup) { this.bad('清单已到 ' + CAP + ' 条上限，先导出一份再采'); return; }
    this.setData({
      items: r.items
    }, () => this.recalc());
    this.saveNow();
    if (buzz) { try { wx.vibrateShort({ type: r.dup ? 'heavy' : 'light' }); } catch (e) { if (wx.vibrateShort) wx.vibrateShort(); } }
    wx.showToast({ title: r.dup ? '重复：已累计' : '已采集第 ' + r.items.length + ' 项', icon: 'none', duration: 900 });
  },

  /* ---------- 手动补录与文件导入（和扫码共用一条入口，口径一致） ---------- */
  onManual(e) { this.setData({ manual: e.detail.value }); },
  addManual() {
    const codes = String(this.data.manual || '').split(/[\n\r,，;；\t]+/).map((s) => s.trim()).filter(Boolean);
    if (!codes.length) { wx.showToast({ title: '先粘贴要补录的码', icon: 'none' }); return; }
    const m = spec.merge(this.data.items, codes, 'qr', Date.now());
    this.setData({ items: m.items, manual: '' }, () => { this.recalc(); this.saveNow(); });
    wx.showToast({ title: '并入 ' + m.added + ' 条，重复 ' + m.dup + ' 条', icon: 'none' });
  },
  importFile() {
    const self = this;
    wx.chooseMessageFile({
      count: 1, type: 'file',
      success: (r) => {
        const f = r.tempFiles[0];
        if (f.size > 5 * 1024 * 1024) { self.bad('文件超过 5MB，先拆小再导入'); return; }
        wx.getFileSystemManager().readFile({
          filePath: f.path, encoding: 'utf8',
          success: (res) => {
            const codes = spec.parseImport(res.data);
            if (!codes.length) { self.bad('文件里没读到可用的文本内容（仅支持文本类文件）'); return; }
            const m = spec.merge(self.data.items, codes, 'qr', Date.now());
            self.setData({ items: m.items }, () => { self.recalc(); self.saveNow(); });
            wx.showToast({ title: '导入 ' + m.added + ' 条，重复 ' + m.dup + ' 条', icon: 'none' });
          },
          fail: () => self.bad('读取失败：只支持文本类（CSV/TXT）文件')
        });
      },
      fail: (e) => { const s = why(e); if (s) self.bad(s); }
    });
  },

  /* ---------- 行内操作：状态轮转 / 复制 / 删除 ---------- */
  cycleSt(e) {
    const i = Number(e.currentTarget.dataset.i);
    const items = this.data.items.slice();
    items[i] = Object.assign({}, items[i], { st: spec.nextSt(items[i].st) });
    this.setData({ items }, () => { this.recalc(); this.saveNow(); });
  },
  copyCode(e) {
    const c = e.currentTarget.dataset.code || '';
    wx.setClipboardData({ data: c, success: () => wx.showToast({ title: '已复制', icon: 'none' }) });
  },

  /* ---------- 查看清单（全屏浮层） ---------- */
  openList() { this.setData({ showList: true }); },
  closeList() { this.setData({ showList: false }); },

  /* ---------- 显示码的图像（让旁人扫） ---------- */
  showCode(e) {
    const code = e.currentTarget.dataset.code;
    const kind = e.currentTarget.dataset.kind;
    if (!code) return;
    // 条形码只支持 ASCII，中文内容只能走二维码
    const isBar = kind === 'bar' && /^[\x20-\x7E]+$/.test(code);
    this.setData({ codeOverlay: { code, kind: isBar ? 'bar' : 'qr' } }, () => {
      setTimeout(() => this._drawCodeCanvas(), 120);
    });
  },
  closeCodeOverlay() { this.setData({ codeOverlay: null }); },

  _drawCodeCanvas() {
    const overlay = this.data.codeOverlay;
    if (!overlay) return;
    const self = this;
    canvasNode.queryNode2d(this, '#codeCanvas', (canvas) => {
      if (!canvas) { self.bad('画布未就绪，请退出重试'); return; }
      try {
        const side = 600;
        canvas.width = side; canvas.height = side;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, side, side);
        if (overlay.kind === 'qr') {
          self._drawQR(ctx, side, overlay.code);
        } else {
          self._drawBar(ctx, side, overlay.code);
        }
      } catch (e) {
        self.bad('绘制码图失败：' + (e.message || '未知错误'));
      }
    });
  },

  _drawQR(ctx, side, content) {
    const m = qrLib.generate(content);
    const quiet = 2;
    const n = m.size + quiet * 2;
    const cell = Math.floor(side / n);
    const offset = Math.floor((side - cell * n) / 2);
    ctx.fillStyle = '#000000';
    for (let r = 0; r < m.size; r++) {
            for (let c = 0; c < m.size; c++) {
        if (m.modules[r][c]) {
          ctx.fillRect(offset + (c + quiet) * cell, offset + (r + quiet) * cell, cell, cell);
        }
      }
    }
  },

  _drawBar(ctx, side, content) {
    const enc = bcLib.encode(content);
    if (enc.error) return;
    const barW = side / enc.total;
    const top = Math.floor(side * 0.15);
    const h = Math.floor(side * 0.55);
    ctx.fillStyle = '#000000';
    let x = 0;
    for (let i = 0; i < enc.widths.length; i++) {
      if (i % 2 === 0) ctx.fillRect(Math.round(x), top, Math.ceil(barW * enc.widths[i]), h);
      x += barW * enc.widths[i];
    }
    // 码文标注
    ctx.fillStyle = '#333';
    ctx.font = '600 24px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(content, side / 2, top + h + 20);
  },
  delItem(e) {
    const self = this;
    const i = Number(e.currentTarget.dataset.i);
    wx.showModal({
      title: '删除这一条',
      content: '第 ' + (i + 1) + ' 条「' + String(this.data.items[i].code).slice(0, 20) + '」将从清单移除',
      confirmText: '删除', confirmColor: '#B4453A',
      success: (r) => {
        if (!r.confirm) return;
        const items = self.data.items.slice();
        items.splice(i, 1);
        self.setData({ items }, () => self.recalc());
        self.saveNow();
      }
    });
  },
  clearList() {
    const self = this;
    if (!this.data.items.length) return;
    wx.showModal({
      title: '清空当前清单',
      content: '本次采集的 ' + this.data.total + ' 条会被清掉（已存的「历史清单」不受影响）',
      confirmText: '清空', confirmColor: '#B4453A',
      success: (r) => {
        if (!r.confirm) return;
        self.setData({ items: [], shown: PAGE }, () => self.recalc());
        self.saveNow();
      }
    });
  },

  /* ---------- 历史清单：本机存最近 8 份，可切回或删 ---------- */
  saveBundle() {
    if (!this.data.items.length) { wx.showToast({ title: '先采几条再存', icon: 'none' }); return; }
    const b = {
      id: 'b' + Date.now(), name: this.data.name || '未命名清单',
      count: this.data.items.length, at: Date.now(), items: this.data.items.slice(0, CAP)
    };
    this.setData({ bundles: spec.archive(this.data.bundles, b) }, () => {
      this.setData({ bl: bundlesView(this.data.bundles) });
      this.saveNow();
    });
    wx.showToast({ title: '已存入历史（保留最近 ' + spec.KEEP + ' 份）', icon: 'none' });
  },
  openBundle(e) {
    const self = this;
    const id = e.currentTarget.dataset.id;
    const b = this.data.bundles.filter((x) => x.id === id)[0];
    if (!b) return;
    wx.showModal({
      title: '载入这份清单',
      content: '「' + b.name + '」共 ' + b.count + ' 条，会覆盖当前正在采的清单',
      success: (r) => {
        if (!r.confirm) return;
        self.setData({ name: b.name, items: b.items.slice(0, CAP), shown: PAGE }, () => self.recalc());
        self.saveNow();
      }
    });
  },
  delBundle(e) {
    const id = e.currentTarget.dataset.id;
    const bundles = this.data.bundles.filter((x) => x.id !== id);
    this.setData({ bundles, bl: bundlesView(bundles) }, () => this.saveNow());
    wx.showToast({ title: '已删除该份历史', icon: 'none' });
  },

  /* ---------- 导出：CSV 文件 / 表格图片 / 复制文本（bad=1 只导异常，否则导全部） ---------- */
  exportCsv(e) {
    if (!this.data.items.length) { wx.showToast({ title: '清单还是空的', icon: 'none' }); return; }
    if (this._busy) return;
    const only = e.currentTarget.dataset.bad === '1';
    if (only && !this.data.badN) { wx.showToast({ title: '还没有标为异常的条目', icon: 'none' }); return; }
    const mode = only ? 'bad' : 'all';
    const csv = spec.toCsv(this.data.name, this.data.items, mode);
    const name = (this.data.name || '采集清单').replace(/[\\/:*?"<>|\s]/g, '').slice(0, 24) + '-' + dstr() + (only ? '-异常' : '') + '.csv';
    this._busy = true;
    wx.showLoading({ title: '生成 CSV', mask: true });
    const self = this;
    const path = wx.env.USER_DATA_PATH + '/' + name;
    if (!wx.shareFileMessage) { this.degrade(csv, 'nosupport'); return; }
    wx.getFileSystemManager().writeFile({
      filePath: path, data: csv, encoding: 'utf8',
      success: () => {
        wx.shareFileMessage({
          filePath: path, fileName: name,
          success: () => { self.unbusy(); wx.showToast({ title: 'CSV 已发到会话', icon: 'none' }); },
          fail: (err) => self.degrade(csv, err && err.errMsg)
        });
      },
      fail: (err) => self.degrade(csv, err && err.errMsg)
    });
  },
  // 写文件或分享任一步失败 → 退回剪贴板，不让用户白忙（规范 5.6）
  degrade(csv, errMsg) {
    const s = String(errMsg || '');
    this.unbusy();
    const whyTxt = /nosupport/.test(s) ? '当前微信不支持发送文件' : '导出文件失败';
    wx.setClipboardData({
      data: csv,
      complete: () => wx.showModal({
        title: whyTxt,
        content: '已把 CSV 文本复制到剪贴板，可粘贴到微信/备忘录再存成 .csv 文件。' +
          (s && s.length <= 90 ? '（原因：' + s + '）' : ''),
        showCancel: false, confirmText: '知道了'
      })
    });
  },
  unbusy() {
    this._busy = false;
    try { wx.hideLoading(); } catch (e) {}
  },
  copyList() {
    if (!this.data.items.length) { wx.showToast({ title: '清单还是空的', icon: 'none' }); return; }
    const t = spec.listText(this.data.items, this.data.filter);
    storage.copyAndFlash(t, this, 'copiedList');
  },

  /* ---------- 存为表格图片（现场要发群里核对时用） ---------- */
  saveImage() {
    if (!this.data.items.length) { wx.showToast({ title: '清单还是空的', icon: 'none' }); return; }
    if (this._busy) { wx.showToast({ title: '正在出图，稍等', icon: 'none' }); return; }
    const self = this;
    const model = spec.tableModel(this.data.name, this.data.items, this.data.filter);
    this._busy = true;
    wx.showLoading({ title: '生成图片', mask: true });
    const timer = setTimeout(() => { if (self._busy) self.failBusy('生成图片超时，请用复制清单'); }, 12000);
    this.setData({ cvW: model.W, cvH: model.H }, () => {
      setTimeout(() => self.withCanvas((err, api) => {
        if (err) { clearTimeout(timer); return self.failBusy(err); }
        try {
          api.size(model.W, model.H);
          api.fill('#FFFFFF');
          api.rect(0, 0, model.W, model.H);
          api.fill('#242A3C');
          api.font(30, true);
          api.align('left');
          api.text(model.title, 20, 50);
          api.fill('#5A6072');
          api.font(20, false);
          api.text(model.sub, 20, 88);
          model.bands.forEach((b) => { api.fill(b.bg); api.rect(b.x, b.y, b.w, b.h); });
          model.texts.forEach((t) => {
            api.fill(t.bold ? '#242A3C' : '#333A49');
            api.font(model.font, t.bold);
            api.align(t.align);
            api.text(t.t, t.align === 'center' ? t.x + t.w / 2 : t.x, t.y);
          });
          api.flush(() => {
            api.out(model.W, model.H, (e2, path) => {
              if (e2) { clearTimeout(timer); return self.failBusy('生成图片失败：' + e2); }
              clearTimeout(timer);
              self.unbusy();
              self.doSaveAlbum(path);
            });
          });
        } catch (e) { clearTimeout(timer); self.failBusy('绘制失败：' + (why(e) || '画布不支持')); }
      }), 30);
    });
  },
  withCanvas(done) {
    const self = this;
    let tries = 0, settled = false, answered = false;
    function toLegacy() {
      if (settled) return;
      settled = true;
      try {
        const ctx = wx.createCanvasContext && wx.createCanvasContext('scLegacy', self);
        if (ctx) { done(null, textApiLegacy(ctx, self)); return; }
      } catch (e) { /* 旧接口也不给 */ }
      done('画布不可用，请升级微信或改用「复制清单」');
    }
    (function attempt() {
      if (settled || self._dead) return;
      answered = false;
      const dog = setTimeout(() => { if (!answered) toLegacy(); }, 1300);
      let q = null;
      try { q = wx.createSelectorQuery().in(self).select('#scCanvas').fields({ node: true, size: true }); }
      catch (e) { clearTimeout(dog); return toLegacy(); }
      if (!q) { clearTimeout(dog); return toLegacy(); }
      q.exec((res) => {
        clearTimeout(dog);
        if (settled) return;
        answered = true;
        const node = res && res[0] && res[0].node;
        if (node) { try { settled = true; done(null, textApi2d(node)); return; } catch (e) { return toLegacy(); } }
        if (++tries < 3) setTimeout(attempt, 90);
        else toLegacy();
      });
    })();
  },
  doSaveAlbum(filePath) {
    const self = this;
    wx.saveImageToPhotosAlbum({
      filePath,
      success: () => {
        try { wx.vibrateShort({ type: 'medium' }); } catch (e) { if (wx.vibrateShort) wx.vibrateShort(); }
        wx.showToast({ title: '已存到相册', icon: 'success' });
      },
      fail: (err) => {
        const s = why(err);
        if (!s) return;
        if (/auth|deny/i.test(s) || (err && err.errMsg && err.errMsg.indexOf('auth') >= 0)) {
          wx.showModal({
            title: '需要相册权限',
            content: '保存图片需要「保存到相册」权限，去设置里开启？',
            confirmText: '去设置',
            success: (r) => { if (r.confirm && wx.openSetting) wx.openSetting(); },
            complete: () => self.bad('未获得相册权限，图片没保存')
          });
        } else self.bad('保存失败：' + s);
      }
    });
  },
  failBusy(msg) { this.unbusy(); this.bad(msg); },
  bad(msg) {
    this.unbusy();
    this.setData({ err: msg });
    wx.showToast({ title: msg, icon: 'none', duration: 2500 });
  }
});
