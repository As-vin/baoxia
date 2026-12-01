// 科目色板与「底色配字色」的换算：课表格子、列表缩略图、配置页选色器共用同一份，
// 避免三处各存一组色值导致「配置页选的色和课表上看到的色不是一套」。
// 排法按色相环走一圈再补一档中亮度：相邻科目天然拉开色差，课表不会两格看着一个色。
// 之所以能这么彩：格子里的颜色是「科目身份」的信息编码（同 4.4 的数据源身份色例外），不是页面主色，
// 页面主行动仍是墨色 + 钢蓝，色板只出现在小面积格子里。
const PALETTE = [
  '#2F5D8C', '#1E88A8', '#12937F', '#3E8E4E', '#6E8E1F', '#A8801A',
  '#C4761B', '#C0503A', '#B3405E', '#96487F', '#6A4C93', '#3C5A9E',
  '#4A90C2', '#31A0B8', '#2FA98C', '#5FAE69', '#9BB52F', '#C99A2A'
];
// 深色名给选色器当无障碍兜底：只说「第 7 个」没人知道是哪个色
const NAMES = [
  '深海蓝', '湖蓝', '孔雀蓝', '松绿', '苔绿', '橄榄',
  '陶橙', '砖红', '玫红', '紫棠', '靛青', '墨蓝',
  '天蓝', '青碧', '翠绿', '草绿', '嫩黄绿', '麦金'
];
const FALLBACK = '#2F5D8C';

function rgb(hex) {
  const s = String(hex || '').replace('#', '');
  const v = s.length === 3 ? s.replace(/./g, (c) => c + c) : s;
  const n = parseInt(v.slice(0, 6), 16);
  if (isNaN(n) || v.length < 6) return null;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
// 相对亮度（WCAG 的线性化简化版）：>.62 用墨字，否则用白字，保证白底浅黄格上文字不糊成一片
function luminance(hex) {
  const c = rgb(hex);
  if (!c) return 0;
  return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
}
// 色块上的文字色：浅底给墨字，深底给白字
function inkOf(hex) {
  return luminance(hex) > 0.68 ? '#1C2130' : '#FFFFFF';
}
// 弱底 + 深色字：列表页科目标签、校验面板的科目行用，避免整页全是实心色块
function tintOf(hex, alpha) {
  const c = rgb(hex) || rgb(FALLBACK);
  return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (alpha === undefined ? 0.12 : alpha) + ')';
}
function shadeOf(hex) {
  const c = rgb(hex) || rgb(FALLBACK);
  return 'rgb(' + Math.round(c[0] * 0.82) + ',' + Math.round(c[1] * 0.82) + ',' + Math.round(c[2] * 0.82) + ')';
}
// 颜色是否合法（导入的课表包可能带来怪值）：不合法退回色板第一个，渲染层不用再判一遍；
// 三位缩写补成六位，免得同一档色在比较与落盘时出现两种写法
function safe(hex, i) {
  const v = String(hex || '');
  if (/^#[0-9a-fA-F]{6}$/.test(v)) return v.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(v)) return '#' + v.slice(1).replace(/./g, (c) => c + c).toUpperCase();
  return PALETTE[(parseInt(i, 10) || 0) % PALETTE.length];
}

module.exports = {
  PALETTE: PALETTE,
  NAMES: NAMES,
  FALLBACK: FALLBACK,
  inkOf: inkOf,
  tintOf: tintOf,
  shadeOf: shadeOf,
  luminance: luminance,
  safe: safe
};
