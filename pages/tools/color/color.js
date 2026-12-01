// 颜色转换工具：解析 HEX / RGB / RGBA / HSL 任一输入，转换为全部格式，实时预览色块，支持常用配色一键复制。
// 所有换算在本机完成；非法输入给出友好提示。
const storage = require('../../../utils/storage');
const navigation = require('../../../utils/navigation');
const tools = require('../../../data/tools');

const TOOL_ID = 'color';
const EXAMPLE = '#4F46E5';

function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
function round(n) { return Math.round(n); }

// #RGB / #RRGGBB / #RRGGBBAA → {r,g,b,a}
function parseHex(str) {
  let h = str.replace(/^#/, '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  if (h.length === 4) h = h.split('').map(c => c + c).join('');
  if (h.length !== 6 && h.length !== 8) return null;
  const r = parseInt(h.substr(0, 2), 16);
  const g = parseInt(h.substr(2, 2), 16);
  const b = parseInt(h.substr(4, 2), 16);
  const a = h.length === 8 ? parseInt(h.substr(6, 2), 16) / 255 : 1;
  if ([r, g, b].some(x => isNaN(x))) return null;
  return { r, g, b, a };
}

// rgb(r,g,b) / rgba(r,g,b,a) → {r,g,b,a}
function parseRgb(str) {
  const m = str.match(/rgba?\(([^)]+)\)/i);
  if (!m) return null;
  const parts = m[1].split(/[,\s/]+/).filter(s => s.length);
  const r = clamp(parseFloat(parts[0]), 0, 255);
  const g = clamp(parseFloat(parts[1]), 0, 255);
  const b = clamp(parseFloat(parts[2]), 0, 255);
  const a = parts.length > 3 ? clamp(parseFloat(parts[3]), 0, 1) : 1;
  if ([r, g, b].some(isNaN)) return null;
  return { r: round(r), g: round(g), b: round(b), a: isNaN(a) ? 1 : a };
}

// hsl(h,s%,l%) / hsla(...,a) → {r,g,b,a}
function parseHsl(str) {
  const m = str.match(/hsla?\(([^)]+)\)/i);
  if (!m) return null;
  const parts = m[1].split(/[,\s/]+/).filter(s => s.length);
  const h = parseFloat(parts[0]) % 360;
  const s = parseFloat(parts[1]) / 100;
  const l = parseFloat(parts[2]) / 100;
  const a = parts.length > 3 ? parseFloat(parts[3]) : 1;
  if ([h, s, l].some(isNaN)) return null;
  const rgb = hslToRgb(h, s, l);
  return { r: rgb.r, g: rgb.g, b: rgb.b, a: isNaN(a) ? 1 : a };
}

function hslToRgb(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
  return { r: round((r + m) * 255), g: round((g + m) * 255), b: round((b + m) * 255) };
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return { h: round(h), s: round(s * 100), l: round(l * 100) };
}

function hex2(n) { return clamp(n, 0, 255).toString(16).toUpperCase().padStart(2, '0'); }

// sRGB → OKLCH（感知均匀色彩空间）：用于预览展示 oklch(L% C H°)。
const cbrt = x => Math.pow(x, 1 / 3);
function rgbToOklch(r, g, b) {
  const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const R = lin(r), G = lin(g), B = lin(b);
  const l = cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514456434 * B);
  const m = cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1078272238 * B);
  const s = cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const Bc = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  const C = Math.sqrt(A * A + Bc * Bc);
  let H = Math.atan2(Bc, A) * 180 / Math.PI; if (H < 0) H += 360;
  return 'oklch(' + (round(L * 1000) / 10) + '% ' + (round(C * 1000) / 1000) + ' ' + round(H) + ')';
}

// 色相谱：18 个色相样本（供取色点击）
const HUE_STOPS = [];
for (let i = 0; i < 18; i++) { const h = i * 20; HUE_STOPS.push({ h, bg: 'hsl(' + h + ', 100%, 50%)' }); }

const PRESETS = ['#4F46E5', '#10B981', '#F59E0B', '#EF4444', '#0EA5E9', '#172033'];

Page({
  data: {
    isFavorite: false,
    input: EXAMPLE,
    color: null,      // { hex, rgb, rgba, hsl, oklch, r,g,b,a }
    presets: PRESETS,
    hueStops: HUE_STOPS,
    hue: 243, sat: 77, light: 56,   // 色谱取色当前值
    // 分包里的配色组数不 require（会把词表拽进主包），此处手工维护，由 check-palette.js 与词表对账
    paletteCount: 88,
    // 入口卡上的示例色带：取词表里「雾都灰粉」一组的五个色值，与分包数据无耦合
    palettePeek: ['#C9C1B6', '#E3D9CF', '#B79A8E', '#8E7A73', '#5F5B57'],
    copiedField: '',
    error: ''
  },

  // 支持从「配色美学」带色跳入：?c=%23C83C39 直接看该色的全部写法
  onLoad(query) {
    const q = query || {};
    if (q.c) this.setData({ input: decodeURIComponent(q.c) });
    this.refreshFavorite();
    this.run();
  },
  // 首次渲染后测量色谱条几何，供拖动取色将横坐标换算为色相（touchstart 会再测一次以适配布局变化）。
  onReady() { this._measureSpectrum(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this.data.input = ''; },

  goPalette() { navigation.openTool(tools.find(function (t) { return t.id === 'palette'; })); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  onInput(e) { this.setData({ input: e.detail.value }); this.run(); },

  run() {
    const raw = (this.data.input || '').trim();
    if (!raw) { this.setData({ color: null, error: '' }); return; }
    let c = null;
    if (/^#/.test(raw)) c = parseHex(raw);
    else if (/rgb/i.test(raw)) c = parseRgb(raw);
    else if (/hsl/i.test(raw)) c = parseHsl(raw);
    else if (/^[0-9a-fA-F]{3,8}$/.test(raw)) c = parseHex('#' + raw);
    if (!c) { this.setData({ color: null, error: '无法识别的颜色格式' }); return; }
    const hsl = rgbToHsl(c.r, c.g, c.b);
    const hex = '#' + hex2(c.r) + hex2(c.g) + hex2(c.b) + (c.a < 1 ? hex2(Math.round(c.a * 255)) : '');
    this.setData({
      error: '',
      hue: hsl.h, sat: hsl.s, light: hsl.l,
      color: {
        r: c.r, g: c.g, b: c.b, a: c.a,
        hex,
        rgb: 'rgb(' + c.r + ', ' + c.g + ', ' + c.b + ')',
        rgba: 'rgba(' + c.r + ', ' + c.g + ', ' + c.b + ', ' + c.a + ')',
        hsl: 'hsl(' + hsl.h + ', ' + hsl.s + '%, ' + hsl.l + '%)',
        oklch: rgbToOklch(c.r, c.g, c.b)
      }
    });
  },

  // 色谱取色：选色相 / 调饱和 / 调明度，由 HSL 生成十六进制后回写输入框并重算。
  _pick(h, s, l) {
    const rgb = hslToRgb(h, clamp(s, 0, 100) / 100, clamp(l, 0, 100) / 100);
    this.setData({ hue: h, sat: s, light: l, input: '#' + hex2(rgb.r) + hex2(rgb.g) + hex2(rgb.b) });
    this.run();
  },
  pickHue(e) { this._pick(Number(e.currentTarget.dataset.h), this.data.sat, this.data.light); },

  /* ---------- 色谱条拖动取色 ---------- */

  // 测量色谱条在视口中的位置与宽度（缓存，避免每次 touchmove 都查）。带回调以异步就绪后立即应用。
  _measureSpectrum(cb) {
    wx.createSelectorQuery().in(this).select('#spectrum').boundingClientRect(rect => {
      if (rect && rect.width) this._specRect = rect;
      if (cb) cb();
    }).exec();
  },
  // touchstart / touchmove 共用：按下先确保矩形就绪再取值，移动直接用缓存矩形。
  onSpectrumTouch(e) {
    const t = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
    if (!t) return;
    const x = t.clientX;
    if (!this._specRect || e.type === 'touchstart') {
      this._measureSpectrum(() => this._applyHueX(x));
    } else {
      this._applyHueX(x);
    }
  },
  // 根据触点横坐标映射出色相 0–360，保持当前饱和/明度重新取色。
  _applyHueX(x) {
    const r = this._specRect;
    if (!r || !r.width) return;
    let ratio = (x - r.left) / r.width;
    if (ratio < 0) ratio = 0; else if (ratio > 1) ratio = 1;
    this._pick(Math.round(ratio * 360), this.data.sat, this.data.light);
  },
  onSat(e) { this._pick(this.data.hue, e.detail.value, this.data.light); },
  onLight(e) { this._pick(this.data.hue, this.data.sat, e.detail.value); },

  pickPreset(e) { this.setData({ input: e.currentTarget.dataset.color }); this.run(); },
  copyField(e) {
    const text = e.currentTarget.dataset.text || '';
    if (!text) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copiedField', 1200, text);
  },
  clearAll() { this.setData({ input: '', color: null, error: '' }); },
  loadExample() { this.setData({ input: EXAMPLE }); this.run(); }
});
