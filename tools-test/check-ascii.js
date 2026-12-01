// ASCII 码表回归：桩接 Page 与 wx，校验整串互转、码值还原、单字符全写法、分类过滤与分批渲染。
// 覆盖：文本→DEC/HEX/转义/百分号四种写法、中文走 Unicode 码点与 UTF-8 字节、
//       多种进制的码值序列还原、异常码值跳过、控制字符中文含义、按含义搜索、分批加载。
let errs = 0;
function ok(cond, msg) { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) errs++; }

const NL = String.fromCharCode(10);
let clip = '';
const MEM = {};
global.wx = {
  showToast() {},
  setClipboardData(o) { clip = o.data; if (o.success) o.success(); },
  setStorageSync(k, v) { MEM[k] = v; },
  getStorageSync(k) { return MEM[k] === undefined ? '' : MEM[k]; },
  removeStorageSync(k) { delete MEM[k]; },
  pageScrollTo() {}
};
global.Page = function (cfg) { global.__pageCfg = cfg; };

require('../pages/tools/ascii/ascii');
const cfg = global.__pageCfg;
const p = Object.create(null);
Object.keys(cfg).forEach((k) => { p[k] = cfg[k]; });
p.data = JSON.parse(JSON.stringify(cfg.data || {}));
p.setData = function (patch) { Object.keys(patch).forEach((k) => { p.data[k] = patch[k]; }); };

function type(text) { p.onText({ detail: { value: text } }); }
function codes(text) { p.onCodeText({ detail: { value: text } }); }
function look(q) { p.onQueryInput({ detail: { value: q } }); }

// ---------- 0. 码表与分批 ----------
p.onLoad();
ok(p.data.matched === 128 && p.data.rows.length === 64, '全表 128 条，首批只渲染 64 格');
ok(p.data.rows[0].dec === 0 && p.data.rows[0].ch === 'NUL' && p.data.rows[63].dec === 63, '首批覆盖 0–63');
p.onReachBottom();
ok(p.data.rows.length === 128, '下滑到底补齐 128 格');
p.onReachBottom();
ok(p.data.rows.length === 128, '到底后再下滑不重复追加');

// ---------- 1. 分类过滤 + 进制切换 ----------
function pick(cat) { p.onCategory({ currentTarget: { dataset: { cat } } }); }
pick('ctrl');
ok(p.data.matched === 33 && p.data.rows.every((r) => !!r.desc), '控制字符 33 条且每条都有中文含义');
pick('digit');
ok(p.data.matched === 10 && p.data.rows[0].dec === 48, '数字 10 条从 48 起');
pick('upper');
ok(p.data.matched === 26 && p.data.rows[25].dec === 90, '大写 26 条到 90 止');
pick('lower');
ok(p.data.matched === 26, '小写 26 条');
pick('space');
ok(p.data.matched === 1 && p.data.rows[0].ch === '␣', '空白只有空格一格');
pick('punct');
ok(p.data.matched === 128 - 33 - 10 - 26 - 26 - 1, '符号补足其余名额：' + p.data.matched);
pick('all');
ok(p.data.radix === 'dec' && p.data.radixText === 'DEC', '默认十进制显示');
p.toggleRadix();
ok(p.data.radix === 'hex' && p.data.radixText === 'HEX', '切到十六进制');
p.toggleRadix();
ok(p.data.radix === 'bin' && p.data.rows[0].bin === '00000000' && p.data.rows[1].bin === '00000001', '切到二进制，八位补零显示');
p.toggleRadix();
ok(p.data.radix === 'dec', '再点回到十进制（三态循环）');

// ---------- 2. 按含义 / 名称搜索 ----------
p.onSearch({ detail: { value: '换行' } });
ok(p.data.matched === 2 && p.data.rows[0].dec === 10 && p.data.rows[1].dec === 13, '搜「换行」命中 LF(10) 与 CR(13，老式 Mac 换行)');
p.onSearch({ detail: { value: 'lf' } });
ok(p.data.rows.some((r) => r.dec === 10), '搜缩写名 lf 命中 10');
p.onSearch({ detail: { value: '32' } });
ok(p.data.rows.some((r) => r.dec === 32) && p.data.rows.some((r) => String(r.dec) === '132') === false, '搜 32 命中小写 b 段与空格');
p.clearSearch();
ok(p.data.search === '' && p.data.matched === 128, '清除后回到全表');

// ---------- 3. 文字 → 码值 ----------
type('ABC');
ok(p.data.conv.dec === '65 66 67' && p.data.conv.hex === '41 42 43', 'ABC 得到十进制与十六进制序列');
ok(p.data.conv.esc === '\\x41\\x42\\x43', '转义写法：' + p.data.conv.esc);
ok(p.data.conv.url === '%41%42%43', '百分号写法：' + p.data.conv.url);
ok(p.data.conv.list.length === 3 && p.data.conv.total === 3, '逐字对照 3 行');
ok(p.data.conv.note === '', '纯 ASCII 不给超范围提示');
type('A 1');
ok(p.data.conv.list[1].ch === '␣' && p.data.conv.list[1].dec === 32, '空格显示为 ␣ 且码值 32');
type('中');
ok(p.data.conv.list[0].dec === 20013 && p.data.conv.list[0].hex === '4E2D', '中文按 Unicode 码点给出：' + p.data.conv.list[0].dec);
ok(p.data.conv.list[0].bytes === 'E4 B8 AD', '中 的 UTF-8 字节应为 E4 B8 AD：' + p.data.conv.list[0].bytes);
ok(p.data.conv.list[0].ascii === false && p.data.conv.note.indexOf('超出 ASCII') >= 0, '中文标记非 ASCII 并给提示');
type('😀');
ok(p.data.conv.total === 1 && p.data.conv.list[0].dec === 128512, 'emoji 按码点算 1 个字符（不是两个代理项）');
ok(p.data.conv.list[0].bytes === 'F0 9F 98 80', 'emoji 的 UTF-8 为 4 字节：' + p.data.conv.list[0].bytes);
type('');
ok(p.data.conv === null, '清空输入后结果撤掉');
const longText = new Array(80).join('x');
type(longText);
ok(p.data.conv.total === 79 && p.data.conv.list.length === 64, '长文本只渲染前 64 行对照，总数仍记满：' + p.data.conv.total);
clip = '';
p.copyTable();
const tbl = clip.split(NL);
ok(tbl.length === 79 + 1 && tbl[0].indexOf('DEC') >= 0 && tbl[1].indexOf('x') === 0, '复制对照表含表头并覆全 79 行（实际 ' + tbl.length + ' 行）');

// ---------- 4. 码值 → 文字 ----------
codes('65 66 67');
ok(p.data.decoded === 'ABC' && p.data.decodedNote === '', '空格分隔十进制还原 ABC');
codes('65,66、67；68');
ok(p.data.decoded === 'ABCD', '逗号/顿号/分号分隔同样可解：' + p.data.decoded);
codes('0x41 0x42');
ok(p.data.decoded === 'AB', '0x 前缀可解');
codes('U+0041 %42');
ok(p.data.decoded === 'AB', 'U+ 与百分号写法可解：' + p.data.decoded);
codes('20013');
ok(p.data.decoded === '中' && p.data.decodedNote.indexOf('超出 ASCII') >= 0, '超范围码值仍还原并说明：' + p.data.decodedNote);
codes('65 abc 99999999');
ok(p.data.decoded === 'A' && p.data.decodedNote.indexOf('无法识别') >= 0, '无法识别的 token 跳过并计数：' + p.data.decodedNote);
codes('');
ok(p.data.decoded === '' && p.data.decodedNote === '', '清空后不给残留结果');

// ---------- 5. 单字符全写法详情 ----------
look('A');
ok(p.data.detail.cp === 65 && p.data.detail.hex === '0x41' && p.data.detail.bin === '01000001', '查 A：65 / 0x41 / 01000001');
ok(p.data.detail.oct === '0101' && p.data.detail.unicode === 'U+0041', '八进制与码点：' + p.data.detail.oct + ' / ' + p.data.detail.unicode);
ok(p.data.detail.entity === '&#65;' && p.data.detail.url === '%41' && p.data.detail.esc === '\\x41', 'HTML 实体 / URL / 转义写法');
ok(p.data.detail.catName === '大写字母' && p.data.detail.copyable === 'A', '分类与可复制字符');
look('65');
ok(p.data.detail.cp === 65, '输入码值 65 得到同一结果');
look('0x41');
ok(p.data.detail.cp === 65, '输入 0x41 得到同一结果');
look('%41');
ok(p.data.detail.cp === 65, '输入 %41 得到同一结果');
look('LF');
ok(p.data.detail.cp === 10 && p.data.detail.ch === 'LF' && p.data.detail.desc.indexOf('换行') >= 0, '按缩写名 LF 反查 10 并给含义：' + p.data.detail.desc);
look('space');
ok(p.data.detail.cp === 32 && p.data.detail.ch === '␣', 'SPACE 反查空格');
look('中');
ok(p.data.detail.ascii === false && p.data.detail.utf8 === 'E4 B8 AD' && p.data.detail.bytes === 3, '中文给出 3 字节 UTF-8 并非 ASCII 类别');
look('128');
ok(p.data.detail.ascii === false && p.data.detail.catName === '非 ASCII', '128 属于扩展区，不再谎称 ASCII');
look('99999999');
ok(p.data.detail.bad === true, '越界码值给错误提示而不是崩掉');
look('');
ok(p.data.detail === null, '清空输入撤掉详情');

// ---------- 6. 锚点与单元格交互 ----------
p.useAsQuery({ currentTarget: { dataset: { code: 97 } } });
ok(p.data.query === '97' && p.data.detail.cp === 97 && p.data.detail.desc.indexOf('32') >= 0, '锚点 a=97 进详情并说明与大写差 32');
ok(p.data.anchors.length >= 8 && p.data.anchors[0].code === 0, '锚点列表给出（首个为 NUL）');
p.tapRow({ currentTarget: { dataset: { code: 10 } } });
ok(p.data.detail.cp === 10, '单击单元格填入详情');
clip = '';
p.copyRow({ currentTarget: { dataset: { code: 64 } } });
ok(clip === '@', '长按可打印单元格复制字符本身');
clip = '';
p.copyRow({ currentTarget: { dataset: { code: 7 } } });
ok(clip === 'BEL', '长按控制字符复制其缩写名');
clip = '';
p.copyVal({ currentTarget: { dataset: { val: '&#65;' } } });
ok(clip === '&#65;', '通用复制入口按 dataset 取值');
clip = '';
p.copyVal({ currentTarget: { dataset: { val: '' } } });
ok(clip === '', '空值不写剪贴板');

// ---------- 7. 页面接线 ----------
const wxml = require('fs').readFileSync('pages/tools/ascii/ascii.wxml', 'utf8');
const css = require('fs').readFileSync('pages/tools/ascii/ascii.wxss', 'utf8');
['onText', 'onCodeText', 'setConvMode', 'copyTable', 'copyVal', 'useAsQuery', 'onQueryInput', 'toggleRadix', 'clearSearch']
  .forEach((m) => ok(wxml.indexOf(m) >= 0, 'wxml 绑定存在 ' + m));
ok(typeof p.onReachBottom === 'function' && p.data.rows.length < p.data.matched, '分批渲染：未渲染完时页面下滑可继续追加');
ok(wxml.indexOf('list-more') >= 0 && css.indexOf('.list-more') >= 0, '分批提示样式就位');
ok((wxml.match(/<scroll-view[^>]*scroll-y/g) || []).length === 3 && wxml.indexOf('table-grid') >= 0,
  '码表主体仍走页面统一滚动，只有三处结果区定高内滚（逐字输入不把输入框顶得乱跳）');
ok(p.data.convMode === 't2c', '默认停在「文字 → 码值」');

// ---------- 8. 结果前置（用户要求：结果放在输入框前面，实时看不被遮挡） ----------
const t2cRes = wxml.indexOf('class="result-box pre"');
const c2tRes = wxml.lastIndexOf('class="result-box pre"');
ok(t2cRes >= 0 && wxml.indexOf('bindinput="onText"') > t2cRes, '文字→码值：结果块在输入框之前');
ok(c2tRes > t2cRes && wxml.indexOf('bindinput="onCodeText"') > c2tRes, '码值→文字：结果块在输入框之前');
const detRes = wxml.indexOf('class="detail pre"');
ok(detRes >= 0 && wxml.indexOf('bindinput="onQueryInput"') > detRes, '单字符详情：结果块在输入框之前');
ok((wxml.match(/class="res-empty"/g) || []).length === 3 && css.indexOf('.res-empty') >= 0 && /\.res-zone \{ height: 400rpx/.test(css),
  '三处结果都留了空态提示且与有结果同高（前置后不开天窗、首次输入也不跳）');
ok(css.indexOf('.result-box.pre') >= 0 && css.indexOf('.detail.pre') >= 0 && css.indexOf('.ipt.end') >= 0, '前置结果的间距样式就位');
const iconsCfg = require('../config/icon-config');
ok(iconsCfg.ascii.text === 'ASC' && JSON.stringify(iconsCfg).indexOf('A97') < 0, 'ASCII 图标用 ASC 三字，不再写 A97');

console.log(errs ? errs + ' CHECKS FAILED' : 'ALL CHECKS PASSED');
process.exit(errs ? 1 : 0);
