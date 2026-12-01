// 图片处理（pkg-img 分包新工具）的回归：
// 证件照尺寸换算（mm→px 必须按公式现算，写死一位错就做出被退回的成品照）、裁切几何不溢出、
// 压缩逐档与缩尺寸的止损口径、复印件水印措辞与平铺覆盖、离屏画布与相册授权链路、注册三件套。
// 跑法：node tools-test/check-photo.js
const fs = require('fs');
let errs = 0;
function ok(cond, msg) { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) errs++; }
function eq(a, b, msg) { ok(JSON.stringify(a) === JSON.stringify(b), msg + ' 实际 ' + JSON.stringify(a)); }
const near = (a, b, eps) => Math.abs(a - b) < (eps || 0.01);
const R = (p) => fs.readFileSync(__dirname + '/../' + p, 'utf8');
const spec = require('../pkg-img/pages/photo-tool/photo-spec');

/* ---------- 1. 规格表结构 ---------- */
ok(spec.SPECS.length >= 12, '规格表 ≥12 条（实际 ' + spec.SPECS.length + '）');
ok(new Set(spec.SPECS.map((s) => s.id)).size === spec.SPECS.length, '规格 id 无重复');
ok(new Set(spec.SPECS.map((s) => s.name)).size === spec.SPECS.length, '规格名无重复');
ok(spec.SPECS.every((s) => s.use && s.name), '每条都有名称与用途说明');
ok(spec.SPECS.filter((s) => s.id !== 'custom').every((s) =>
  (s.mm && s.mm.every((v) => v > 0 && v < 400)) || (s.px && s.px.every((v) => v > 0 && v <= 4096))),
  '除自定义外每条都给了合法的 mm 或 px');
ok(spec.SPECS.filter((s) => s.mm).length >= 10, '多数规格存物理尺寸（mm），像素靠换算');
ok(spec.DPI === 300 && spec.MM_PER_INCH === 25.4, '换算常量：300dpi / 25.4');

/* ---------- 2. mm→px 换算 ---------- */
ok(spec.pxFromMm(25) === 295 && spec.pxFromMm(35) === 413, '一寸 = 25×35mm → 295×413px');
ok(spec.pxFromMm(49) === 579 && spec.pxFromMm(33) === 390, '二寸高 579 / 大一寸宽 390');
ok(spec.pxFromMm(51) === 602, '美国签证 51mm → 602px（2×2 英寸）');
ok(spec.pxFromMm(20, 0) === 236 && spec.pxFromMm(20, -1) === 236, 'dpi 非法时回退 300');
const one = spec.targetOf(spec.SPECS.filter((s) => s.id === 'one')[0]);
eq([one.w, one.h], [295, 413], 'targetOf 一寸取换算值');
ok(one.note.indexOf('300dpi') >= 0, 'targetOf 说明里带换算口径（用户能看到尺寸怎么来的）');
const jy = spec.targetOf(spec.SPECS.filter((s) => s.id === 'jy')[0]);
eq([jy.w, jy.h], [480, 640], '学信网按机构给的像素直取，不再换算');
ok(jy.mm === null, 'px 型规格不伪装成物理尺寸');
const us = spec.targetOf(spec.SPECS.filter((s) => s.id === 'visa-us')[0]);
ok(us.w === us.h, '美国签证出图为方形');

/* ---------- 3. 自定义尺寸校验 ---------- */
ok(spec.targetOf(null) === null, 'targetOf 空规格返回 null');
ok(spec.targetOf(spec.SPECS.filter((s) => s.id === 'custom')[0], { w: 600, h: 800 }).w === 600, '自定义 px 可输入');
[['w 为 0', { w: 0, h: 800 }], ['w 非数字', { w: 'ab', h: 800 }], ['超出 4096', { w: 5000, h: 800 }], ['空的', {}], ['undefined', undefined]]
  .forEach((pair) => ok(spec.targetOf(spec.SPECS.filter((s) => s.id === 'custom')[0], pair[1]) === null, '自定义非法：' + pair[0] + ' → null'));

/* ---------- 4. 裁切几何 ---------- */
const cv = spec.fit(1000, 500, 295, 413, 'cover');
ok(cv && cv.sw > 0 && cv.sh > 0, 'cover：源区宽高非零（为 0 时 drawImage 直接报错）');
ok(near(cv.sw / cv.sh, 295 / 413, 0.001), 'cover：源区比例等于目标比例（不拉伸变形）');
ok(cv.dx === 0 && cv.dy === 0 && cv.dw === 295 && cv.dh === 413 && cv.pad === 0, 'cover：铺满目标且不留白');
ok(cv.sy === 0 && cv.sx > 0 && cv.sx + cv.sw <= 1000.001, 'cover：横向居中裁切且不越出源图');
const ct = spec.fit(1000, 500, 295, 413, 'contain');
ok(near(ct.dw, 295) && ct.dh < 413 && ct.dx === 0, 'contain：宽填满、高留白');
ok(near(ct.dy, (413 - ct.dh) / 2) && ct.pad === 413 - ct.dh, 'contain：留白高度与 pad 一致');
ok(spec.fit(0, 500, 295, 413) === null && spec.fit(1000, 500, 0, 413) === null, '尺寸非法时 fit 返回 null');
eq(spec.fitNoCrop(800, 600, 295, 413), spec.fit(800, 600, 295, 413, 'contain'), '旧通道不支持裁切 → 等同 contain');

/* ---------- 5. 压缩档位与止损 ---------- */
ok(spec.Q_STEPS.length >= 10, '质量档 ≥10 档（实际 ' + spec.Q_STEPS.length + '）');
ok(spec.Q_STEPS.every((q, i) => q > 0 && q <= 1 && (i === 0 || q < spec.Q_STEPS[i - 1])), '质量档严格递减且在 (0,1]');
ok(spec.MIN_SIDE === 240, '最小短边 240px（再缩就是马赛克）');
const ns = spec.nextScale(1000, 1500, 50 * 1024, 200 * 1024);
ok(ns && ns.w === 500 && ns.h === 750, '超标一半 → 按 √(目标/实测) 缩到 500×750');
ok(spec.nextScale(1000, 1500, 100 * 1024, 10 * 1024).k <= 0.9 + 1e-9, '缩放系数上限 0.9（不一 step 缩没了）');
ok(spec.nextScale(1000, 1500, 10 * 1024, 1000 * 1024).k >= 0.4 - 1e-9, '缩放系数下限 0.4');
ok(spec.nextScale(240, 320, 50 * 1024, 200 * 1024) === null, '短边已到 240 → 不再缩（返回 null 让页面如实说明）');
ok(spec.nextScale(250, 400, 50 * 1024, 200 * 1024) === null, '缩完会低于 240 → 同样停手');
ok(spec.nextScale(1000, 1500, 0, 200) === null && spec.nextScale(1000, 1500, 100, 0) === null, '体积数据缺失时不猜系数');

/* ---------- 6. 复印件水印 ---------- */
ok(spec.stampText('办理手机号实名登记', false) === '仅供办理手机号实名登记使用，他用无效', '措辞固定为「仅供…使用，他用无效」');
ok(spec.stampText('', false) === '仅供办理业务使用，他用无效', '没填用途时兜底「办理业务」');
ok(spec.stampText('开户', true, '2026-11-03').indexOf('2026-11-03') > 0, '带日期可防二次挪用');
ok(spec.stampText('用于办理业务，' + '很长的用途说明文字超过二十个字', false).length === 29, '用途限 20 字截断（不撑满整张纸）');
ok(spec.stampText('  带空格  的用途 ', false).indexOf(' ') < 0, '用途里的空格被去掉');
const txt = spec.stampText('办理手机号实名登记', true, '2026-11-03');
ok(txt === '仅供办理手机号实名登记使用，他用无效 2026-11-03', '成品措辞＝通行写法 + 日期');
const layL = spec.markLayout(930, 1317, txt, 'loose');
const layN = spec.markLayout(930, 1317, txt, 'normal');
const layD = spec.markLayout(930, 1317, txt, 'dense');
ok(layL.font >= layN.font && layN.font >= layD.font, '字号随密度不增（密 = 字小铺得多，不是把字放大）');
ok(layL.gapX > layN.gapX && layN.gapX > layD.gapX && layL.gapY > layN.gapY && layN.gapY > layD.gapY, '行距与列距随密度单调收紧');
ok(layD.gapX >= layD.font * txt.length, '列距不小于一条水印的文字宽（不能叠成一坨）');
ok(layN.font * txt.length <= 930 * 0.62, '长句水印被纸面宽 6 成封顶（超出就只剩两三条，等于没打）');
ok(spec.markLayout(930, 1317, '仅供使用', 'loose').font > spec.markLayout(930, 1317, '仅供使用', 'dense').font, '短句时字号才真的按密度分档（疏大字、密小字）');
ok([layL, layN, layD].every((l) => l.gapY >= 44 && l.alpha > 0.1 && l.alpha < 0.5 && l.angle < 0), '行距下限与透明度/斜角在可用范围');
ok(spec.markLayout(100, 100, 'x', 'dense').font === 10, '小图字号有下限（不至于看不见）');
const big = spec.tiles(930, 1317, layN);
const box = big.reduce((a, t) => ({ minX: Math.min(a.minX, t.x), maxX: Math.max(a.maxX, t.x), minY: Math.min(a.minY, t.y), maxY: Math.max(a.maxY, t.y) }),
  { minX: 1e9, maxX: -1e9, minY: 1e9, maxY: -1e9 });
ok(box.minX < 0 && box.maxX > 930 && box.minY < 0 && box.maxY > 1317, '斜铺网格溢出画布（按对角线铺，四角也压得住水印）');
ok(spec.tiles(930, 1317, layL).length < big.length && big.length < spec.tiles(930, 1317, layD).length, '块数随密度单调递增（疏 < 中 < 密）');
ok(spec.tiles(1200, 1600, layN).length > big.length, '面积越大块数越多（不是固定几块）');
ok(big.every((t) => isFinite(t.x) && isFinite(t.y)), '平铺坐标全部有限');
eq([spec.fmtKB(0), spec.fmtKB(500), spec.fmtKB(5 * 1024), spec.fmtKB(2 * 1024 * 1024)], ['—', '500 B', '5.0 KB', '2.00 MB'], '体积展示四档');
ok(spec.fmtKB(500 * 1024) === '500 KB', '百 KB 级不留小数');

/* ---------- 7. 页面链路与文案边界 ---------- */
const js = R('pkg-img/pages/photo-tool/photo-tool.js');
const wx = R('pkg-img/pages/photo-tool/photo-tool.wxml');
const css = R('pkg-img/pages/photo-tool/photo-tool.wxss');
ok(/require\('\.\/photo-spec'\)/.test(js), '页面只调页内引擎，不自己再算一遍尺寸');
ok(!/295\s*[×x]\s*413/.test(js + wx), '页面未硬编码 295×413（尺寸由 mm 换算）');
ok(/chooseMedia/.test(js) && /chooseImage/.test(js), '选图走 chooseMedia，老基础库回退 chooseImage');
ok(/getFileInfo|getImageInfo/.test(js) && /getFileSystemManager/.test(js), '原图尺寸与体积都要量出来');
ok(/canvasToTempFilePath/.test(js) && /fileType:\s*'jpg'/.test(js) && /quality/.test(js), '出图统一 JPG + 质量参数');
ok(/MAX_SIDE/.test(js) && /1600/.test(js), '超长边封顶 1600px（不封顶真机内存吃穿）');
ok(/saveImageToPhotosAlbum/.test(js) && /openSetting/.test(js), '存相册 + 被拒后去设置');
ok(/privacy/i.test(js), '区分「隐私接口未声明」与「用户取消」');
ok(/Q_STEPS/.test(js) && /nextScale/.test(js), '压缩：先逐档降质量，再缩尺寸来一轮');
ok(/createCanvasContext/.test(js) && /fields\(\{ node: true, size: true \}\)/.test(js), '双画布通道（2d 优先，旧接口兜底）');
ok(/vibrateShort/.test(js), '存图成功有震动反馈');
ok(/opacity:\s*0/.test(css) && /z-index:\s*-1/.test(css) && !/200vw/.test(css), '离屏画布留在视口内透明置底（移出视口真机导空白图）');
ok(/以办理机构要求为准/.test(wx) && /不做人像换底/.test(wx), '页面写明「尺寸以机构为准」「不做人像换底」的诚实边界');
ok(/压不到目标/.test(wx) && /黑白增强/.test(wx), '压缩与复印件化处理都写清能做到什么程度');
ok((wx.match(/bindtap="setTab"/g) || []).length === 3, '三个 Tab 都可切换');
ok(/证件照尺寸/.test(wx) && /压缩到 KB/.test(wx) && /复印件水印/.test(wx), '三段功能入口齐备');
ok(R('pkg-img/pages/photo-tool/photo-tool.json').indexOf('图片处理') >= 0, '导航栏标题「图片处理」');

console.log(errs ? 'ERRORS: ' + errs : 'ALL CHECKS PASSED');
process.exit(errs ? 1 : 0);
