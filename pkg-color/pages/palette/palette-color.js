// 配色美学的色彩计算（页内模块）：亮度、WCAG 对比度、角色分配与复制文本全部在此完成，
// 页面只做交互与渲染，方便 tools-test/check-palette.js 在 node 里直接断言结果。
// 约定：色值一律 #RRGGBB 大写；亮度用 WCAG 相对亮度，对比度 (L1+0.05)/(L2+0.05)。

function hexToRgb(hex) {
  const h = String(hex).replace(/^#/, '');
  const s = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return {
    r: parseInt(s.substr(0, 2), 16),
    g: parseInt(s.substr(2, 2), 16),
    b: parseInt(s.substr(4, 2), 16)
  };
}

function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).toUpperCase().padStart(2, '0')).join('');
}

// WCAG 相对亮度：先做 sRGB 线性化，再按 0.2126/0.7152/0.0722 加权
function luminance(hex) {
  const c = hexToRgb(hex);
  const lin = [c.r, c.g, c.b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function contrast(a, b) {
  const l1 = luminance(a);
  const l2 = luminance(b);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

// 组内角色分配：按亮度排序，最浅作底色、最深作文字色；
// 中间取「与底色对比度最高」的一颗当主色，其余按原始顺序当辅色/点缀。
function analyze(p) {
  const colors = p.colors.slice();
  const byLum = colors.slice().sort((a, b) => luminance(b) - luminance(a)); // 亮 → 暗
  const bg = byLum[0];
  const fg = byLum[byLum.length - 1];
  let main = bg;
  let best = 0;
  byLum.slice(1, byLum.length - 1).forEach((c) => {
    const r = contrast(c, bg);
    if (r > best) { best = r; main = c; }
  });
  if (main === bg) main = byLum[Math.floor(byLum.length / 2)];
  const accents = colors.filter((c) => c !== bg && c !== fg && c !== main);
  const ratio = contrast(bg, fg);
  return {
    bg: bg,
    fg: fg,
    main: main,
    accents: accents,
    ratio: Math.round(ratio * 100) / 100,
    grade: ratio >= 7 ? 'AAA 正文可用' : (ratio >= 4.5 ? 'AA 正文可用' : (ratio >= 3 ? '仅大字/图形' : '只宜做色块')),
    // 色带上的明暗标记，供页面直接显示「最浅/最深」角标
    lightest: bg,
    darkest: fg,
    order: byLum
  };
}

// 三种复制格式：HEX 空格串 / CSS 自定义属性 / JSON 数组（前端直接粘进样式表或配置）
function fmtHex(p) { return p.colors.join(' '); }
function fmtCss(p) {
  return p.colors.map((c, i) => '--c' + (i + 1) + ': ' + c + ';').join('\n');
}
function fmtJson(p) { return JSON.stringify(p.colors); }
// 卡片标题带上场景，长按/复制整组时能一眼看出这组是干什么的
function fmtNote(p) { return p.name + '（' + p.cat + '）\n' + p.scene + '\n' + fmtHex(p); }

// 把任意 HEX 往「可读文字色」方向微调：给定底色，返回黑/白中对比度更高的一个
function textOn(bgHex) {
  return contrast('#111111', bgHex) >= contrast('#FFFFFF', bgHex) ? '#111111' : '#FFFFFF';
}

module.exports = {
  hexToRgb: hexToRgb,
  rgbToHex: rgbToHex,
  luminance: luminance,
  contrast: contrast,
  textOn: textOn,
  analyze: analyze,
  fmtHex: fmtHex,
  fmtCss: fmtCss,
  fmtJson: fmtJson,
  fmtNote: fmtNote
};
