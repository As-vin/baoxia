// 兑换码提取的精准度回归：用轻量内联样本验证判据，不保留真实攻略帖样本。
// 为什么要单独一个脚本：这类「抽取」工具的成败不在页面而在判据，而判据一定会被下一篇排版不同的帖子打脸。
// 跑法：node tools-test/check-redeem.js
const fs = require('fs');
const path = require('path');
const spec = require('../pages/tools/redeem-code/redeem-spec');
const app = require('../app.json');
const tools = require('../data/tools');
const icons = require('../config/icon-config');

let errs = 0;
function ok(cond, msg) { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) errs++; }
function eq(a, b, msg) { ok(JSON.stringify(a) === JSON.stringify(b), msg + '（实得 ' + JSON.stringify(a) + '）'); }
const R = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');

/* ---------- 1. 轻量内联样本：验证提取 + 分类 + 去重核心路径 ---------- */
const SAMPLE = [
  'ABC-123', 'xyz789',
  '上面这3个是旧的，下面查缺补漏：',
  '', 'test666', 'test777', 'TEST666',
  '测试说明句不该被提取出来', '',
  '| 兑换码 | 奖励内容 |',
  '|---|---|',
  '| CODE-001 | 奖励×100 |',
  '| TEST666 | 奖励×500 |'
].join('\n');

const r = spec.extract(SAMPLE, {});
ok(r.list.length >= 4, '内联样本至少提出 4 条确定码（实得 ' + r.list.length + '）');
ok(r.list.some((x) => x.code === 'test666'), 'test666 进了确定档');
ok(r.list.some((x) => x.code === 'CODE-001'), '表格第一列的 CODE-001 被提取');
ok(!r.list.some((x) => x.code.indexOf('说明句') >= 0), '说明句没被误提');
ok(!r.list.some((x) => /[|×：:，,（）()]/.test(x.code)), '结果里没有一条带着表格符号或句读');
ok(!r.list.some((x) => /^\d/.test(x.code)), '日期与序号没被当成码');

/* ---------- 2. 三类判据各自单独钉住 ---------- */
eq(spec.stripMark('(1) abc123'), 'abc123', '括号序号被剥掉');
eq(spec.stripMark('① 测试码A'), '测试码A', '圆圈序号被剥掉');
eq(spec.stripMark('兑换码：TEST001'), 'TEST001', '「兑换码：」标签前缀被剥掉');
eq(spec.stripMark('10.27'), '10.27', '但 10.27 不能当序号剥（剥掉就没法判成日期了）');
eq(spec.splitNote('福利拉满（含10抽器材券）'), { main: '福利拉满', note: '含10抽器材券' }, '尾部括号注释剥进 note，正文才是码');
ok(spec.candidatesOf('| 测试码A | 奖励×100 |', 'auto').length === 1, '表格行只留第一列');
ok(spec.candidatesOf('abc123、def456 ghi789', 'auto').join('|') === 'abc123|def456|ghi789', '顿号逗号空格三种分隔都能切');
eq(spec.candidatesOf('ABC 123', 'auto'), ['ABC123'], '被排版拆开的「ABC 123」合回一条');
eq(spec.candidatesOf('https://example.com/redeem', 'auto'), ['https://example.com/redeem'], '链接不切开（否则 scheme 被拆碎）');
ok(spec.classify('福利开场啦').level === 'A' && spec.classify('资源拿到手软').level === 'A' && spec.classify('招募新成员入场').level === 'A',
  '「福利 / 资源 / 招募」不进硬名单：这三个词真码里就在用，进硬名单就是批量误杀');

/* ---------- 2b. 预处理四规则：表情/方块、括号含内部、行首括号特例 ---------- */
ok(spec.stripEmoji('测试' + String.fromCodePoint(0x1F3C0) + '数据').indexOf(String.fromCodePoint(0x1F3C0)) < 0,
  '表情（代理对 emoji）被 stripEmoji 剥掉');
ok(spec.stripEmoji('今日\uFFFD\uFFFD推荐') === '今日推荐', '缺字方块 U+FFFD 被剥掉');
eq(spec.cleanLine('测试' + String.fromCodePoint(0x1F3C0) + '数据启动').text, '测试数据启动', '表情嵌在中间，剥完把两侧黏回一条');
eq(spec.cleanLine('数据（限时）测试').text, '数据测试', '行内括号连内部内容一起剥掉');
eq(spec.cleanLine('【测试码A】').text, '测试码A', '特例：括号独占整行 → 取括号内部');
eq(spec.cleanLine('【测试】最新兑换码整理').text, '最新兑换码整理', '括号后有正文就不走特例，按常规删括号及内部');
eq(spec.cleanLine('（今日限定）\u3000').text, '今日限定', '特例：右括号后只剩隔断/空白也取内核');

/* ---------- 3. 去重 / 选项 / 人工改判 ---------- */
ok(r.list.filter((x) => x.code === 'test666')[0].n >= 2, 'test666 与 TEST666 去重合并');
ok(spec.extract(SAMPLE, { dedupe: false }).stats.raw === spec.extract(SAMPLE, { dedupe: true }).stats.raw, '关去重不影响候选数，只影响结果数');
ok(spec.extract(SAMPLE, { split: 'line' }).maybe.some((x) => /，/.test(x.code) || x.code.length > 16) === false,
  '「严格一行一条」也不会把带逗号的整句当码');
const loose = spec.extract('分类/主题汇总', { loose: true });
ok(Array.isArray(loose.list), '宽松模式照样跑得出名单（不抛异常）');
const dropOne = spec.extract(SAMPLE, { dropped: ['test666'] });
ok(!dropOne.list.some((x) => x.code === 'test666'), '人工判「不是码」优先于规则');
eq(spec.normKey(' test 666 '), 'TEST666', 'normKey 归一空白与大小写');

/* ---------- 4. 三个出口都要「干净」 ---------- */
ok(spec.toText(r.list, ',').split(',').length === r.list.length, '逗号分隔整份复制：条数对得上');
ok(spec.toNumbered(r.list).split('\n')[0].startsWith('1.'), '带序号对照表首行是「1. 码」');
const txt = spec.toTxt('兑换码', r);
ok(txt.indexOf('# 提取') >= 0, '导出 TXT 有提取数量标题');
ok(!/兑换码，|汇总|\|---/.test(txt.split('\n').slice(2).join('\n')), '导出正文里没有任何说明句与表格符号');

/* ---------- 5. 页面接线与出口兜底（新工具必须三处注册齐） ---------- */
const DIR = 'pages/tools/redeem-code/';
ok(app.pages.indexOf(DIR + 'redeem-code') >= 0, 'app.json 已注册页面');
['js', 'wxml', 'wxss', 'json'].forEach((ext) => ok(fs.existsSync(path.join(__dirname, '..', DIR + 'redeem-code.' + ext)), '四件套齐：.' + ext));
const entry = tools.filter((t) => t.id === 'redeem-code')[0];
ok(!!entry && entry.enabled && entry.categoryId === 'text' && entry.path === DIR + 'redeem-code', 'tools.js 条目指向主包路径');
ok(!!entry && entry.tags.length >= 3 && !!icons['redeem-code'] && icons['redeem-code'].text === '兑', '首页搜索词与图标就位');
ok(!fs.existsSync(path.join(__dirname, '..', DIR + 'redeem-code-data.js')), '规则层只有一份 redeem-spec.js，不养第二个数据文件');
ok(!/require\(/.test(R(DIR + 'redeem-spec.js')), 'redeem-spec 零依赖（能在 node 里直接断言，页面与测试共用同一份规则）');

const js = R(DIR + 'redeem-code.js');
const wxml = R(DIR + 'redeem-code.wxml');
ok(/spec\.extract\(this\.data\.input/.test(js) && /require\('\.\/redeem-spec'\)/.test(js), '页面只调规则层，不自己写判据');
ok(/CAP = 20000/.test(js) && /slice\(0, CAP\)/.test(js) && /PAGE = 60/.test(js) && /onReachBottom/.test(js), '输入截顶 + 分页渲染（贴几百条不卡）');
ok(/getToolCache|setToolCache/.test(js) && /picked: this\.picked/.test(js), '草稿与人工改判一起落本机');
ok(/wx\.shareFileMessage/.test(js) && /degrade\(/.test(js) && /setClipboardData/.test(js) && /nosupport/.test(js), '导出失败退回剪贴板（规范 5.6）');
ok(/chooseMessageFile/.test(js) && /2 \* 1024 \* 1024/.test(js) && /cancel/i.test(js), '读聊天文件限 2MB 且取消不报错');
ok(/copyOne/.test(js) && /data-code=/.test(wxml) && /bindtap="copyOne"/.test(wxml), '逐条一键复制的接线在');
ok(/markPick/.test(js) && /markDrop/.test(js) && /catchtap="markPick"/.test(wxml), '两个方向的改判都有按钮（规则一定会错，得留给用户纠正）');
ok(!/wx\.scanCode|wx\.createSelectorQuery\(\)\.select\('#\w+'\)\.fields/.test(js), '不偷偷用设备能力');
ok(/tip-line/.test(wxml) && /不会上传/.test(wxml), '首页卡片之外也讲清数据不出本机');

console.log(errs ? 'ERRORS: ' + errs : 'ALL CHECKS PASSED');
process.exit(errs ? 1 : 0);
