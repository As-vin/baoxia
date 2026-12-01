// 证件照尺寸与图片处理的纯函数层：规格表、换算、裁切几何、压缩档位、水印平铺坐标。
// 单独成模块的原因：这些数字错一位就会做出「尺寸不对被退回」的成品照，必须能被 node 直接 require 断言；
// 页面只负责交互与 canvas 绘制，不写算法。
const DPI = 300;                       // 冲印/网报通用采样率；换算一律按 mm ÷ 25.4 × DPI 现算，不手写像素值
const MM_PER_INCH = 25.4;

// mm = 物理尺寸（毫米），px = 机构直接规定的像素（宽×高）。
// 规格只列公开常用值，页面必须提示「以办理机构要求为准」，不自称权威。
const SPECS = [
  { id: 'one', name: '一寸', mm: [25, 35], use: '简历 / 工牌 / 各类报名' },
  { id: 'two', name: '二寸', mm: [35, 49], use: '部分资格证 / 登记表' },
  { id: 'small-one', name: '小一寸', mm: [22, 32], use: '驾驶证 / 部分考试报名' },
  { id: 'big-one', name: '大一寸', mm: [33, 48], use: '护照 / 签证常用' },
  { id: 'small-two', name: '小二寸', mm: [35, 45], use: '申根签证 / 教师资格认定' },
  { id: 'idcard', name: '身份证', mm: [26, 32], use: '二代证制片 / 户口' },
  { id: 'passport', name: '中国护照', mm: [33, 48], use: '出入境证件照' },
  { id: 'visa-us', name: '美国签证', mm: [51, 51], use: '2×2 英寸方形' },
  { id: 'social', name: '社保卡', mm: [26, 32], use: '社会保障卡申领' },
  { id: 'jy', name: '学信网', px: [480, 640], use: '学历图像审核（宽×高像素）' },
  { id: 'photo-5', name: '五寸相片', mm: [89, 127], use: '照片打印 3R' },
  { id: 'custom', name: '自定义', mm: null, px: null, use: '按机构给的毫米或像素填' }
];

function pxFromMm(mm, dpi) {
  const d = dpi > 0 ? dpi : DPI;
  return Math.round((Number(mm) / MM_PER_INCH) * d);
}

// 统一取规格的目标像素：mm 换算 / px 直接用 / 自定义取用户输入；不合法返回 null
function targetOf(spec, custom) {
  if (!spec) return null;
  if (spec.id === 'custom') {
    const w = Math.round(Number(custom && custom.w));
    const h = Math.round(Number(custom && custom.h));
    if (!(w > 0 && h > 0 && w <= 4096 && h <= 4096)) return null;
    return { w: w, h: h, mm: null, note: '自定义像素' };
  }
  if (spec.px) return { w: spec.px[0], h: spec.px[1], mm: null, note: spec.px[0] + '×' + spec.px[1] + ' 像素' };
  const dpi = spec.dpi || DPI;
  return {
    w: pxFromMm(spec.mm[0], dpi),
    h: pxFromMm(spec.mm[1], dpi),
    mm: spec.mm,
    note: spec.mm[0] + '×' + spec.mm[1] + 'mm @ ' + dpi + 'dpi'
  };
}

// 底色只填充「留白模式」多出来的边，不做人像换底（抠图做不到，这里不自称能换背景）
const BACKGROUNDS = [
  { id: 'white', name: '白底', hex: '#FFFFFF' },
  { id: 'blue', name: '蓝底', hex: '#2A6FB8' },
  { id: 'red', name: '红底', hex: '#C7302E' },
  { id: 'gray', name: '灰底', hex: '#EDEFF3' }
];
function bgHex(id) {
  const b = BACKGROUNDS.filter((x) => x.id === id)[0];
  return b ? b.hex : '#FFFFFF';
}

// 裁切几何：源图 (sx,sy,sw,sh) → 目标画布 (0,0,tw,th) 内的一次 drawImage。
// cover = 等比放大到铺满后居中裁掉溢出；contain = 等比缩到完整可见、四周留白。
// 返回的 sw/sh 必须非零，否则 drawImage 直接报错。
function fit(srcW, srcH, tw, th, mode) {
  const s = Number(srcW), h = Number(srcH);
  if (!(s > 0 && h > 0 && tw > 0 && th > 0)) return null;
  const cover = mode !== 'contain';
  const k = cover ? Math.max(tw / s, th / h) : Math.min(tw / s, th / h);
  if (cover) {
    const sw = tw / k, sh = th / k;
    return { sx: (s - sw) / 2, sy: (h - sh) / 2, sw: sw, sh: sh, dx: 0, dy: 0, dw: tw, dh: th, pad: 0 };
  }
  const dw = s * k, dh = h * k;
  return { sx: 0, sy: 0, sw: s, sh: h, dx: (tw - dw) / 2, dy: (th - dh) / 2, dw: dw, dh: dh, pad: Math.max(tw - dw, th - dh) };
}

// 旧机型（canvas-id 通道）不支持带裁切的 drawImage，只能整图缩放：
// 这种情况下把画布按目标比例铺底 + 居中等比放图，出来的仍是标准比例，只是不裁边。
function fitNoCrop(srcW, srcH, tw, th) { return fit(srcW, srcH, tw, th, 'contain'); }

/* ---------- 压缩到指定 KB ---------- */
const Q_STEPS = [0.92, 0.85, 0.78, 0.7, 0.62, 0.54, 0.46, 0.38, 0.3, 0.22, 0.15];
const MIN_SIDE = 240;                  // 缩到短边 240px 还压不下去就停手，别把图缩成马赛克

// 一轮（当前尺寸 × 全部质量档）都超标时，算下一轮的缩放系数。
// 用「面积 ∝ 字节」的粗略线性外推：系数 = √(目标/实测)，并夹在 0.4–0.9 之间避免一步缩没了。
// 返回 null 表示已到最小边，调用方应输出当前最小的一份并如实说明压不到目标。
function nextScale(w, h, targetBytes, lastBytes) {
  const minSide = Math.min(w, h);
  if (!(targetBytes > 0 && lastBytes > 0) || minSide <= MIN_SIDE) return null;
  let k = Math.sqrt(targetBytes / lastBytes);
  k = Math.max(0.4, Math.min(0.9, k));
  const nw = Math.round(w * k), nh = Math.round(h * k);
  if (Math.min(nw, nh) < MIN_SIDE) return null;
  return { w: nw, h: nh, k: k };
}

/* ---------- 复印件水印 ---------- */
// 措辞固定成「仅供……使用，他用无效」，这是复印件标注的通行写法，也带日期防被二次挪用。
function stampText(purpose, withDate, today) {
  const p = String(purpose || '').replace(/\s+/g, '').slice(0, 20);
  let t = '仅供' + (p || '办理业务') + '使用，他用无效';
  if (withDate) t += ' ' + (today || '');
  return t;
}

// 水印字号与间距：字号先按画布短边取，再按「一条水印不超过纸面宽的 6 成」封顶
// （长句配大字号会宽到纸外，整页只放得下两三条，看着像没打水印）。
// 间距随密度收紧：横向留 0.45–1 倍文字宽的余量，纵向按字号 2.4–4 倍行距，
// 保证「密」档块数严格多于「疏」档（密度是铺得多，不是把字放大）。
function markLayout(W, H, text, density) {
  const short = Math.min(Number(W) || 0, Number(H) || 0);
  const len = String(text || '').length || 8;
  const bySide = density === 'loose' ? 12 : density === 'dense' ? 18 : 15;
  const byWidth = ((Number(W) || 0) * 0.6) / len;
  const font = Math.max(10, Math.round(Math.min(short / bySide, byWidth)));
  const textW = font * len;
  const extra = density === 'loose' ? 1 : density === 'dense' ? 0.45 : 0.7;
  const rowMul = density === 'loose' ? 4 : density === 'dense' ? 2.4 : 3.2;
  return {
    font: font,
    gapX: Math.max(100, Math.round(textW * (1 + extra))),
    gapY: Math.max(44, Math.round(font * rowMul)),
    alpha: 0.28,
    angle: -30
  };
}

// 斜向平铺坐标：在旋转后的坐标系里铺网格，再变换回画布坐标；
// 覆盖范围按对角线长度算，保证四角也压得住水印（只铺内接矩形会被裁边露白）。
function tiles(W, H, opt) {
  const gapX = Math.max(80, Number((opt && opt.gapX) || 260));
  const gapY = Math.max(60, Number((opt && opt.gapY) || 150));
  const deg = Number((opt && opt.angle) || -30);
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const cx = W / 2, cy = H / 2;
  const R = Math.ceil(Math.sqrt(W * W + H * H) / 2) + 20;   // 旋转坐标系的覆盖半径
  const out = [];
  for (let y = -R; y <= R; y += gapY) {
    for (let x = -R; x <= R; x += gapX) {
      out.push({ x: cx + x * cos - y * sin, y: cy + x * sin + y * cos });
    }
  }
  return out;
}

/* ---------- 展示 ---------- */
function fmtKB(bytes) {
  const b = Number(bytes);
  if (!(b > 0)) return '—';
  if (b < 1024) return b + ' B';
  if (b < 1024 * 1024) return (b / 1024).toFixed(b / 1024 >= 100 ? 0 : 1) + ' KB';
  return (b / 1024 / 1024).toFixed(2) + ' MB';
}

module.exports = {
  DPI: DPI, MM_PER_INCH: MM_PER_INCH, MIN_SIDE: MIN_SIDE,
  SPECS: SPECS, BACKGROUNDS: BACKGROUNDS, Q_STEPS: Q_STEPS,
  pxFromMm: pxFromMm, targetOf: targetOf, bgHex: bgHex,
  fit: fit, fitNoCrop: fitNoCrop, nextScale: nextScale,
  stampText: stampText, markLayout: markLayout, tiles: tiles, fmtKB: fmtKB
};
