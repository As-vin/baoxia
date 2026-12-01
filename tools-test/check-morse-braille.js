// 电键/点字两页的逻辑回归：在 node 里桩接 Page 与 wx，直接驱动页面方法验证状态机与查表结果。
// 覆盖：摩尔斯停顿窗口成字规则、四档速度参数、码表完整性；盲文正反查表、逐格点阵、手搭反查、超长截断、
//       触摸体验弹窗（凸点命中与震动、只能底部 × 关闭、换一个按序列推进）与各批布局改版。
let errs = 0;
function ok(cond, msg) { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) errs++; }

// ---------- 桩环境 ----------
// WebAudio 桩从一开始就要在：keyer-audio 只探测一次，首屏 prepare 时缺失就会永久走回退链路，
// 后面的「按下即起音」就再也给不出时间轴证据。
let waNow = 0;
const waLog = { started: [], stopped: [] };
global.wx = {
  env: { USER_DATA_PATH: '/tmp' },
  showToast() {}, showModal() {}, setClipboardData() {},
  vibrateShort() {}, getStorageSync() { return ''; }, setStorageSync() {},
  getFileSystemManager() { return { writeFile() {} }; },
  // 盲文触摸体验弹窗量尺寸用：桩里不给真实矩形（命中矩形由用例直接注入）
  createSelectorQuery() {
    const chain = { in() { return chain; }, select() { return chain; }, boundingClientRect() { return chain; }, exec(cb) { if (cb) cb([null]); return chain; } };
    return chain;
  },
  createInnerAudioContext() { return { onError() {}, set src(v) {}, play() {}, stop() {}, seek() {}, destroy() {} }; },
  createWebAudioContext() {
    const c = {
      destination: {}, state: 'running', resume() {},
      createOscillator() {
        return { type: '', frequency: { value: 0 }, connect() {}, disconnect() {}, onended: null,
          start(t) { waLog.started.push(t); }, stop(t) { waLog.stopped.push(t); } };
      },
      createGain() {
        return { gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {}, disconnect() {} };
      }
    };
    Object.defineProperty(c, 'currentTime', { get: () => waNow });
    return c;
  },
  getApp() { return {} }
};
global.Page = function (cfg) { global.__pageCfg = cfg; };

// makeCtx：把 Page 配置还原成可调用的页面实例（setData 直接写回 data）
function makeCtx() {
  const cfg = global.__pageCfg;
  const ctx = Object.create(null);
  Object.keys(cfg).forEach((k) => { ctx[k] = cfg[k]; });
  ctx.data = JSON.parse(JSON.stringify(cfg.data || {}));
  ctx.setData = function (patch) { Object.keys(patch).forEach((k) => { ctx.data[k] = patch[k]; }); };
  return ctx;
}

// ---------- 摩尔斯 ----------
require('../pages/tools/morse/morse');
const m = makeCtx();
m.onLoad();   // 初始化定时器表与拍发累积区（与真机进入页面同一路径）
m.data.soundOn = false;

// 四档速度：停顿窗口必须宽裕（极易 3 秒），且「判成划」的按压时长长于「点」的单位
ok(m.data.speeds.length === 4 && m.data.speeds.map((s) => s.name).join('/') === '极易/简单/正常/快速',
  '摩尔斯：四档速度 ' + m.data.speeds.map((s) => s.name + '=' + s.gap + 'ms').join(' '));
ok(m.data.speeds.every((s) => s.gap >= 600 && s.dash > s.unit), '摩尔斯：停顿窗口不小于 0.6 秒且划阈值长于单位时长');

// 拍 H（四个点）：每次点按只推进进度，不清零
['dot', 'dot', 'dot', 'dot'].forEach(() => m.pushSymbol('dot'));
ok(m.data.keyCode === '....', '摩尔斯：连按四次点累计为 ····（实际 ' + m.data.keyCode + '）');
ok(m.data.keyPills.length === 4 && m.data.keyPills[0] === '·', '摩尔斯：点阵图形随进度增长');
ok(m.data.keyPreview === 'H', '摩尔斯：···· 实时预览为 H（实际 ' + m.data.keyPreview + '）');
m.commitChar();
ok(m.data.keyText === 'H' && m.data.keyCode === '', '摩尔斯：成字后落明文并清空进度');

// 词间空格分词：H / U / R 分三个词成字，明文以空格分隔，电码以 / 分隔
m.pressSpace();                                     // H 收尾
m.pushSymbol('dot'); m.pushSymbol('dot'); m.pushSymbol('dash');   // U
m.pressSpace();
m.pushSymbol('dot'); m.pushSymbol('dash'); m.pushSymbol('dot');   // R
m.pressSpace();
ok(m.data.keyText === 'H U R', '摩尔斯：空格分词后为 H U R（实际 ' + JSON.stringify(m.data.keyText) + '）');
ok(m.data.codeLine === '.... / ..- / .-.', '摩尔斯：电码串按词分组（实际 ' + m.data.codeLine + '）');

// 退格：只退一个符号，不退到起始
m.clearKey();
m.pushSymbol('dash'); m.pushSymbol('dash'); m.pushSymbol('dash');   // O
m.pressBackspace();
ok(m.data.keyCode === '--' && m.data.keyPreview === 'M', '摩尔斯：退格回退到 -- 并预览 M（实际 ' + m.data.keyCode + '/' + m.data.keyPreview + '）');
m.pressBackspace(); m.pressBackspace();
ok(m.data.keyCode === '' && m.data.keyText === '', '摩尔斯：退到空进度不残留');

// 超长封顶：国际码最长 6 个符号，第 6 个就提示无对应字符，再按一次才强制收尾
m.clearKey();
['dot', 'dot', 'dot', 'dot', 'dot', 'dot'].forEach(() => m.pushSymbol('dot'));
ok(m.data.keyCode === '......' && m.data.keyPreview === '' && m.data.keyTip.indexOf('没有字符') >= 0,
  '摩尔斯：6 符号封顶并提示无对应字符（' + m.data.keyCode + '）');
m.pushSymbol('dot');
ok(m.data.keyCode === '.' && m.data.keyText === '?', '摩尔斯：满 6 后再按自动收尾一次（' + m.data.keyText + '）');
m.clearKey();

// 码表完整性：字母/数字/标点数量与点位一致性，且与编解码表同源
const codec = require('../pages/tools/morse/morse-codec');
ok(m.data.table.map((g) => g.items.length).join('/') === '26/10/17',
  '摩尔斯：码表 26+10+17（实际 ' + m.data.table.map((g) => g.items.length).join('/') + '）');
ok(m.data.table.every((g) => g.items.every((it) => it.code === codec.MORSE[it.ch] && it.pills.length === it.code.length)), '摩尔斯：码表点阵与编解码表同源');
ok(Object.keys(codec.MORSE).length === 53, '摩尔斯：国际码表 53 项（26 字母 + 10 数字 + 17 标点）');
ok(m.data.rules.length >= 3 && m.data.rules.every((r) => r.t && r.d), '摩尔斯：结构速记若干条');

// 编解码往返
m.onMText({ detail: { value: 'SOS' } });
ok(m.data.mCode.indexOf('... --- ...') >= 0, '摩尔斯：文本→电码（' + m.data.mCode + '）');
m.onMDecode({ detail: { value: '... --- ...' } });
ok(m.data.mDecodeOut === 'SOS' && m.data.mDecodeNote === '', '摩尔斯：电码→文本（' + m.data.mDecodeOut + '）');
m.onMDecode({ detail: { value: '--... @@@' } });
ok(m.data.mDecodeOut.indexOf('7') >= 0 && m.data.mDecodeNote.indexOf('未识别') >= 0, '摩尔斯：未知电码给出提示（' + m.data.mDecodeNote + '）');

// ---------- 音效跟手：WebAudio 常鸣（按下就起音，不再等松手补一声） ----------
let pressNow = 0;
waLog.started.length = 0; waLog.stopped.length = 0;
const realNow = Date.now;
Date.now = () => pressNow;
m.data.tab = 'key';
m.data.soundOn = true;
m.clearKey();
m.prepareAudio();
ok(m.data.audioOff === false && waLog.started.length === 0, '音效：WebAudio 可用时不写音频文件、当场就绪');
waNow = 0; pressNow = 1;                // Date.now 从 1 起算（桩里不能用 0，页面靠 p.at 的真值判断按住过）
m.onPadDown();
ok(waLog.started.length === 1 && waLog.stopped.length === 0, '音效：按下电键立即起音（常鸣，不等松手）');
waNow = 0.7; pressNow = 701;
m.onPadUp();
ok(waLog.started.length === 1 && waLog.stopped.length === 1, '音效：松手收尾且不补放第二声（起 ' + waLog.started.length + ' / 收 ' + waLog.stopped.length + '）');
ok(m.data.keyCode === '-', '音效：按住 700ms 判成划（当前进度 ' + m.data.keyCode + '，阈值 ' + m.data.dashMs + 'ms）');
ok(Math.abs(waLog.stopped[0] - 0.7) < 0.02, '音效：划响满按住的实际时长（' + waLog.stopped[0] + 's）');
waNow = 1; pressNow = 1001;              // 第二次按键：音频时钟与 Date.now 都往前推进，保持单调
m.onPadDown();
waNow = 1.05; pressNow = 1051;           // 只按住 50ms（短于一个单位 110ms）
m.onPadUp();
ok(waLog.stopped[1] - 1 >= m.data.unit / 1000 - 0.001, '音效：轻碰一下也保底响满一个信号单位（' + (waLog.stopped[1] - 1).toFixed(2) + 's）');
waNow = 2; pressNow = 2001;
m.onPadDown();
m.onPadCancel();
ok(waLog.stopped.length === waLog.started.length, '音效：中途取消按键立即静音，不留常鸣');
Date.now = realNow;
m.data.soundOn = false;
m.clearKey();
m.onUnload();

// ---------- 电键区布局（需求 14）：空格前置居中、功能键顺序与间距 ----------
const fs = require('fs');
const padW = fs.readFileSync(__dirname + '/../pages/tools/morse/morse.wxml', 'utf8');
const padX = fs.readFileSync(__dirname + '/../pages/tools/morse/morse.wxss', 'utf8');
const miniRow = padW.slice(padW.indexOf('pad-mini-row'), padW.indexOf('pad-act-row'));
ok(miniRow.indexOf('tapDot') >= 0 && miniRow.indexOf('pressSpace') >= 0 && miniRow.indexOf('tapDash') >= 0 &&
  miniRow.indexOf('tapDot') < miniRow.indexOf('pressSpace') && miniRow.indexOf('pressSpace') < miniRow.indexOf('tapDash'),
  '摩尔斯：空格与发点/发划同行且居中（发点 空格 发划）');
const actRow = padW.slice(padW.indexOf('pad-act-row'), padW.indexOf('speed-row'));
const actOrder = ['toggleSound', 'clearKey', 'commitChar', 'pressBackspace'];
ok(actOrder.every(function (h, i) {
  const at = actRow.indexOf(h);
  return at >= 0 && (i + 1 < actOrder.length ? at < actRow.indexOf(actOrder[i + 1]) : true);
}), '摩尔斯：功能键顺序为 音效（最左）→ 清空 → 成字 → 退格');
ok(actRow.indexOf('pressSpace') < 0, '摩尔斯：空格不再占用功能键行');
const mt = function (cls) { const r = padX.match(new RegExp('\\.' + cls + '[^{]*\\{[^}]*margin-top:\\s*(\\d+)rpx')); return r ? Number(r[1]) : 0; };
ok(mt('pad-act-row') >= 32 && mt('pad-act-row') > mt('pad-mini-row'),
  '摩尔斯：按键行与下方按钮间距已拉开（' + mt('pad-mini-row') + ' → ' + mt('pad-act-row') + '）');
ok(/\.pm-glyph\.space-g/.test(padX), '摩尔斯：空格键有独立图形（空心长条，区别于实心划）');

// ---------- 盲文 ----------
require('../pages/tools/braille/braille');
const b = makeCtx();
b.onLoad();

b.encode('Hello 123');
const d = b.data;
ok(d.bDots.indexOf('□') < 0, '盲文：Hello 123 全字段转换无占位');
ok(d.bCells.length === 11, '盲文：逐格数=11（大写符 1 + 字母 5 + 空格 1 + 数字符 1 + 数字 3，实际 ' + d.bCells.length + '）');
b.decode(d.bDots);
ok(b.data.bDecodeOut === 'Hello 123', '盲文：转换结果反解回原文（实际 ' + JSON.stringify(b.data.bDecodeOut) + '）');

b.encode('EXIT');
ok(b.data.bDots.length === 8 && b.data.bDots.split('').filter((c) => c === '⠠').length === 4,
  '盲文：EXIT 逐字母前各加一个大写符，共 8 格（' + b.data.bDots + '）');
b.decode(b.data.bDots);
ok(b.data.bDecodeOut === 'EXIT', '盲文：EXIT 反解回原文（实际 ' + b.data.bDecodeOut + '）');
b.encode('Hello');
ok(b.data.bDots === '⠠⠓⠑⠇⠇⠕', '盲文：Hello 只有首字母前有大写符（' + b.data.bDots + '）');

b.encode('3F');
ok(b.data.bDots === '⠼⠉⠠⠋', '盲文：3F 数字符只加一次（' + b.data.bDots + '）');
b.decode(b.data.bDots);
ok(b.data.bDecodeOut === '3F', '盲文：3F 反解回原文（实际 ' + b.data.bDecodeOut + '）');

b.encode('g,.?;:!()-');
ok(b.data.bCells.length === 10, '盲文：10 个字符（含 g 与 9 个标点）逐格数一致（实际 ' + b.data.bCells.length + '）');
b.decode(b.data.bDots);
ok(b.data.bDecodeOut === 'g,.?;:!()-' && b.data.bDecodeNote === '', '盲文：标点可往返（实际 ' + b.data.bDecodeOut + '）');

b.encode('你好');
ok(b.data.bBad === 2 && b.data.bCells.length === 2, '盲文：汉字计入不支持数（' + b.data.bBad + '）');
b.encode('NI HAO');
ok(b.data.bDots.indexOf('□') < 0 && b.data.bBad === 0, '盲文：拼音 NI HAO 可直接转换（' + b.data.bDots + '）');

b.encode(new Array(300).join('A'));
ok(b.data.bCells.length === 240 && b.data.bTrunc === true, '盲文：超 240 格只画前 240 并提示截断（实际 ' + b.data.bCells.length + '）');

// 手搭反查
b.setKey([1]);
ok(b.data.keyChar === 'a' && b.data.keyUni === '⠁', '盲文：1 点 = a（实际 ' + b.data.keyChar + '/' + b.data.keyUni + '）');
b.setKey([1, 2, 4, 5]);
ok(b.data.keyChar === 'g', '盲文：1-2-4-5 = g（实际 ' + b.data.keyChar + '）');
b.setKey([2, 4, 5, 6]);
ok(b.data.keyChar === 'w', '盲文：2-4-5-6 = w（例外项）（实际 ' + b.data.keyChar + '）');
b.setKey([3, 4, 5, 6]);
ok(b.data.keyChar === '' && b.data.keyHint.indexOf('前缀符') >= 0, '盲文：数字符点位提示为前缀符');
b.setKey([6]);
ok(b.data.keyChar === '' && b.data.keyHint.indexOf('前缀符') >= 0, '盲文：大写符点位提示为前缀符');
b.setKey([]);
ok(b.data.keyChar === '' && b.data.keyHint.indexOf('点亮') >= 0, '盲文：清空点位回到待搭提示');

// 速查表：分组齐全、点位与反查表一致、每组都有构字规律
ok(b.data.table.map((g) => g.name).join('/') === '字母/数字/标点/前缀符', '盲文：速查表四个分组');
ok(b.data.table.every((g) => !!g.hint), '盲文：每个分组都有构字规律说明');
ok(b.data.table[0].items.every((it) => { b.setKey(it.dots); return b.data.keyChar === it.ch || it.ch.length > 1; }),
  '盲文：字母表逐项搬到键盘可反查出同一字符');
b.setGroup({ currentTarget: { dataset: { g: '数字' } } });
ok(b.data.tblGroup === '数字' && b.data.tblHint.indexOf('a–j') >= 0, '盲文：切到数字组并给出与 a–j 同点位的说明');
const nums = b.groupItems();
ok(nums.length === 10 && nums[0].ch === '1' && nums[9].ch === '0', '盲文：数字组按 1→0 排列');
b.setGroup({ currentTarget: { dataset: { g: '标点' } } });
ok(b.groupItems().length === 10, '盲文：标点组 10 项（实际 ' + b.groupItems().length + '）');

// ---------- 触摸体验（放大点位 + 摸到凸点轻震） ----------
const bW = fs.readFileSync(__dirname + '/../pages/tools/braille/braille.wxml', 'utf8');
const bX = fs.readFileSync(__dirname + '/../pages/tools/braille/braille.wxss', 'utf8');
let vib = 0;
global.wx.vibrateShort = function () { vib++; };   // 数震动次数，验证「同一个点不重复震」

b.setKey([]);
b.openTouch();
ok(b.data.touchOpen === true && b.data.touchChar === 'a' && b.data.touchPad.length === 6,
  '盲文：触摸体验打开即放大一个点位（' + b.data.touchChar + '）');
ok(b.data.touchPad.filter((p) => p.on).length === 1 && b.data.touchPad[0].on === true && b.data.touchPad[0].n === 1,
  '盲文：六个触点坐标与亮灭随字符算好，1 号点亮起');
ok(/class="tt-mask"[^>]*catchtouchmove="noop"/.test(bW) && !/tt-mask[^>]*closeTouch/.test(bW),
  '盲文：点遮罩不关闭弹窗（只有底部 × 能退出）');
ok(bW.indexOf('catchtap="nextTouch"') < bW.indexOf('catchtap="closeTouch"'),
  '盲文：× 排在「换一个」之后，即弹窗底部居中那一个关闭入口');
ok(bW.indexOf('bindtouchstart="onPadTouch"') >= 0 && bW.indexOf('bindtouchmove="onPadTouch"') >= 0 && bW.indexOf('bindtouchend="onPadEnd"') >= 0,
  '盲文：点阵绑定按下/拖动/抬手三个事件');

// 命中矩形直接注入（真机上由 measurePad 量出），边长 300 → 命中半径 60
b._padRect = { left: 0, top: 0, width: 300, height: 300 };
const at = function (nx, ny) { return { touches: [{ clientX: 300 * nx / 100, clientY: 300 * ny / 100 }] }; };
b.onPadTouch(at(27, 100 / 6));
ok(b.data.feltN === 1 && vib === 1, '盲文：摸到亮起的 1 号点标为凸点并轻震一下');
b.onPadTouch(at(27, 100 / 6));
ok(b.data.feltN === 1 && vib === 1, '盲文：同一个凸点反复摩挲不重复震（累计 ' + vib + ' 次）');
b.onPadTouch(at(73, 100 / 6));
ok(b.data.feltN === 0 && vib === 1, '盲文：摸到没亮起的点不算凸点，也不震');
b.onPadEnd();
ok(b.data.feltN === 0, '盲文：抬手复位，回到别的凸点照样再震');
b.nextTouch();
ok(b.data.touchChar === 'b' && b.data.feltN === 0 && vib === 1,
  '盲文：「换一个」按字母→数字→标点序列推进并清掉手感（' + b.data.touchChar + '）');
b.closeTouch();
ok(b.data.touchOpen === false && b.data.feltN === 0, '盲文：底部 × 关闭弹窗同时复位');

b.setKey([1, 2, 4, 5]);
b.openTouch();
ok(b.data.touchChar === 'g' && b.data.touchPad.filter((p) => p.on).length === 4,
  '盲文：已搭好点位时优先摸自己搭的形（' + b.data.touchChar + '）');
b.nextTouch();
ok(b.data.touchChar === 'a', '盲文：自定义形之后「换一个」从序列开头走，不重复当前字符（' + b.data.touchChar + '）');
b.closeTouch();
b.setKey([]);

// ---------- 版式改版（逐格前置 / 解码清空 / 手搭左提示右点位） ----------
ok(bW.indexOf('bc-wrap') < bW.indexOf('value="{{bText}}"') && bW.indexOf('逐格点位') >= 0,
  '盲文：逐格点位结果放在输入框上方，输入时不被遮挡');
const decRow = bW.slice(bW.indexOf('粘贴盲文'), bW.indexOf('value="{{bDecodeIn}}"'));
ok(decRow.indexOf('clearDecode') >= 0 && decRow.indexOf('swapUse') >= 0, '盲文：点字转文字标题栏带「用转换结果」与「清空」');
b.decode('⠠⠓⠑⠇⠇⠕');
ok(b.data.bDecodeOut === 'Hello', '盲文：清空前可正常反解（' + b.data.bDecodeOut + '）');
b.clearDecode();
ok(b.data.bDecodeIn === '' && b.data.bDecodeOut === '' && b.data.bDecodeNote === '', '盲文：解码区一键清空（输入/结果/提示同时清）');
ok(bW.indexOf('kb-out') < bW.indexOf('kb-cell') && bW.indexOf('kb-hint') < bW.indexOf('kb-dot'),
  '盲文：手搭区读数与提示在左、1-6 点位键盘在右');
ok(/\.kb-out/.test(bX) && /\.kb-cell/.test(bX), '盲文：手搭左右两栏各有独立样式');
ok(bW.indexOf('bindtap="openTouch"') >= 0, '盲文：手搭区提供「触摸体验」入口');

b.clearAll();
ok(b.data.bDots === '' && b.data.bCells.length === 0, '盲文：一键清空');
b.onUnload && b.onUnload();

console.log(errs ? 'ERRORS: ' + errs : 'ALL CHECKS PASSED');
process.exit(errs ? 1 : 0);
