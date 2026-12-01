// 扫码采集（pkg-img 分包新工具）的回归：
// 去重计数（重复有没有被算成两条）、导入解析（表头有没有被当成数据）、状态三态轮转、
// CSV 口径（BOM / 状态列 / 序号回指原行 / 小计）、表格出图的列宽与截断、
// 连续扫码与降级链路、注册三件套。跑法：node tools-test/check-scan.js
const fs = require('fs');
let errs = 0;
function ok(cond, msg) { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) errs++; }
function eq(a, b, msg) { ok(JSON.stringify(a) === JSON.stringify(b), msg + ' 实际 ' + JSON.stringify(a)); }
const R = (p) => fs.readFileSync(__dirname + '/../' + p, 'utf8');
const sp = require('../pkg-img/pages/scan-collect/collect-spec');

/* ---------- 1. 内容形态猜测 ---------- */
eq(['https://a.b/c', 'ftp://x/y', 'weixin://dl/business'].map(sp.guess), ['链接', '链接', '链接'], '各种 scheme 都算链接');
ok(sp.guess('ABC-123_456') === '编号', '纯编号识别为编号');
ok(sp.guess('12345') === '文本', '短数字不误判为编号（阈值 6 位）');
ok(sp.guess('缺货两件') === '含中文', '含中文单独一档');
eq([sp.guess(''), sp.guess(null), sp.guess(undefined)], ['文本', '文本', '文本'], '空值不炸');

/* ---------- 2. 去重计数 ---------- */
const a1 = sp.push([], 'A', 'qr', 1000);
ok(a1.items.length === 1 && a1.index === 0 && !a1.dup, '首次扫码新增一条');
ok(a1.items[0].n === 1 && a1.items[0].t0 === 1000 && a1.items[0].t1 === 1000, '首次/末次时间都落在本次');
const a2 = sp.push(a1.items, 'A', 'qr', 2000);
ok(a2.dup && a2.items.length === 1 && a2.items[0].n === 2, '重复扫码累计次数（不另起一行）');
ok(a2.items[0].t0 === 1000 && a2.items[0].t1 === 2000, '重复只更新末次时间，首次时间保留');
ok(a1.items[0].n === 1, 'push 不改调用方原数组（setData 拿到的必须是新引用）');
ok(sp.push([], '  A  ', 'qr', 1).items[0].code === 'A', '码值两端空白被去掉');
ok(sp.push([], '', 'qr', 1).index === -1 && sp.push([], null, 'qr', 1).items.length === 0, '空内容不入清单');
ok(sp.push([], 'A', undefined, 1).items[0].kind === 'qr', '类型缺失时按二维码记');

const m1 = sp.merge([], ['A', 'B', 'A'], 'qr', 5);
ok(m1.items.length === 2 && m1.added === 2 && m1.dup === 1, '批量并入：新增两条、重复一条');
ok(m1.items[0].n === 2, '批量里第二次 A 并进了已有条目');
const m2 = sp.merge(m1.items, ['A', 'C'], 'qr', 9);
ok(m2.added === 1 && m2.dup === 1 && m2.items[1].n === 1 && m2.items[0].n === 3, '与既有清单合并时累计次数');

/* ---------- 3. 统计与筛选 ---------- */
const items = [
  { code: 'A', kind: 'qr', n: 2, t0: 1, t1: 2, st: 'ok', tag: '编号' },
  { code: 'B', kind: 'bar', n: 1, t0: 1, t1: 1, st: 'bad', tag: '文本' },
  { code: 'C', kind: 'qr', n: 1, t0: 1, t1: 1, st: '', tag: '链接' }
];
const st = sp.stats(items);
eq([st.total, st.sum, st.ok, st.bad, st.idle, st.dup], [3, 4, 1, 1, 1, 1], '统计：去重 3 项 / 累计 4 次 / 已核 1 异常 1 未核 1 / 重复 1 次');
eq(sp.stats([]).total, 0, '空清单统计不炸');
eq(sp.filter(items, 'all'), [0, 1, 2], '筛选：全部');
eq(sp.filter(items, 'dup'), [0], '筛选：只看重复');
eq(sp.filter(items, 'idle'), [2], '筛选：只看未核');
eq([sp.filter(items, 'ok'), sp.filter(items, 'bad')], [[0], [1]], '筛选：已核 / 异常');
eq(sp.filter(items, 'nope'), [], '未知筛选项返回空（不误当全部）');
eq([sp.nextSt(''), sp.nextSt('ok'), sp.nextSt('bad')], ['ok', 'bad', ''], '状态三态轮转（一路点下去就能清完）');
ok(sp.nextSt(sp.nextSt(sp.nextSt(''))) === '', '轮三次回到未核');
ok(/^\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(sp.fmtTime(Date.now())), '时间格式 MM-DD HH:mm:ss');
ok(sp.stampOf(items) === 2, '出图时间取最近一次扫码');
ok(sp.KIND_NAME.bar === '条码' && sp.ST_NAME.bad === '异常', '类型与状态名有中文对照');

/* ---------- 4. 导入解析 ---------- */
eq(sp.parseImport('内容,次数\r\nA,1\r\nB,2'), ['A', 'B'], 'CSV 导入：跳表头、取第一列');
eq(sp.parseImport('\uFEFFcode,text\n123,x'), ['123'], '带 BOM 也认；首行含数字时不当表头');
eq(sp.parseImport('序号,名称\n二维码内容\nA\n\nB\t备注'), ['A', 'B'], '中文表头 / 空行 / Tab 分隔都能吃');
eq(sp.parseImport('"13800138000",备注'), ['13800138000'], '带引号字段还原');
eq(sp.parseImport("'12345"), ['12345'], "Excel 防科学计数法的前置单引号被剥掉");
eq(sp.parseImport('abc\ndef'), ['abc', 'def'], '首行不像表头时不吞数据');
eq(sp.parseImport('A\nB\nC'), ['A', 'B', 'C'], '正文里的纯字母码不会被当表头');
eq(sp.parseImport('序号,内容,数量\n1,A,3\n2,B,5'), ['A', 'B'], '「序号,内容」式导出：按表头定位内容列，不把序号当码值');
eq(sp.parseImport(sp.toCsv('到货', items, 'all')), ['A', 'B', 'C'], '自己导出的 CSV 能直接导回（标题行与表头行都跳过）');
eq(sp.parseImport(sp.toCsv('到货 2', items, 'all')), ['A', 'B', 'C'], '清单名里带数字时也不会把标题行/统计行导成数据');
eq(sp.parseImport(''), [], '空文件返回空数组');

/* ---------- 5. CSV / 文本导出 ---------- */
const csv = sp.toCsv('到货清单', items, 'all');
ok(csv.charCodeAt(0) === 0xFEFF, 'CSV 带 BOM（Excel 打开不乱码）');
ok(/清单：到货清单/.test(csv.split('\r\n')[0]), '首行是清单名');
ok(/序号,采集内容,形态,类型,次数,状态,首次时间,末次时间/.test(csv), '表头八列齐备');
ok(/,已核,/.test(csv) && /,异常,/.test(csv) && /,未核,/.test(csv), '每行都带状态列（不合规的要能在 Excel 里筛出来）');
ok(/小计,去重 3 项,累计 4 次,重复 1 次,已核 1,异常 1,未核 1/.test(csv), '末尾小计行');
ok(csv.split('\r\n').filter((l) => /^[123],/.test(l)).length === 3, '数据行三条');
const csvBad = sp.toCsv('x', items, 'bad');
ok(csvBad.indexOf('13800138000') < 0 && /B,文本,条码,1,异常/.test(csvBad), '只导异常时不含其它条目');
ok(/^2,B,文本,条码,1,异常/.test(csvBad.split('\r\n').filter((l) => /异常/.test(l))[0]), '异常行的序号回指原清单位置（第 2 条）');
ok(sp.toCsv('', [{ code: 'A,B', kind: 'qr', n: 1, t0: 1, t1: 1, st: '' }], 'all').indexOf('"A,B"') >= 0, '含逗号的码值加引号');
ok(/1\tA\t已核\t×2/.test(sp.listText(items, 'all')), '复制文本：序号 + 内容 + 状态 + 次数');
ok(sp.listText(items, 'bad').split('\n').length === 1, '复制文本按筛选走');

/* ---------- 6. 历史清单只留最近 8 份 ---------- */
let bundles = [];
for (let i = 0; i < 10; i++) bundles = sp.archive(bundles, { id: 'b' + i, name: 'n' + i, count: i, items: [], at: i });
ok(bundles.length === sp.KEEP && sp.KEEP === 8, '只留最近 8 份（防把本机缓存写爆）');
ok(bundles[0].id === 'b9', '最新的排在最前');
ok(sp.archive(null, { id: 'x' }).length === 1, '空历史也能存');

/* ---------- 7. 表格出图 ---------- */
eq(sp.COLS.map((c) => c.k), ['no', 'code', 'tag', 'n', 'st', 'time'], '出图六列');
const sumW = sp.COLS.reduce((a, c) => a + c.w, 0);
ok(sumW === 724, '六列合计 724px');
const model = sp.tableModel('到货清单', items, 'all');
ok(model.W === sumW + 40, '画布宽 = 列宽合计 + 左右留白');
ok(model.title === '到货清单', '标题短就直接用');
ok(model.sub.indexOf('去重 3 项') >= 0 && model.sub.indexOf('异常 1') >= 0, '副标题带全量统计');
eq(model.texts.length, sp.COLS.length + sp.COLS.length * 3 + 1, '表头 + 三行数据 + 页脚（不是一股脑丢给页面）');
ok(model.bands[0].h === 36 && model.bands.length === 1 + Math.floor(3 / 2), '表头底色 + 隔行底色');
ok(model.texts.every((t) => t.t !== undefined && isFinite(t.x) && isFinite(t.y) && t.w > 0), '每个文字都有坐标与列宽');
ok(model.texts.some((t) => t.t === '已核' && t.bold === false), '状态列按内容落字');
ok(model.H > 118 + 40 + 3 * sp.ROW_H, '画布高按行数算');
const many = [];
for (let i = 0; i < 80; i++) many.push({ code: 'C' + i, kind: 'qr', n: 1, t0: 1000, t1: 1000, st: '', tag: '编号' });
const mm = sp.tableModel('大清单', many, 'all');
ok(sp.MAX_ROWS === 60, '一张图最多画 60 行（不封顶真机内存吃穿）');
ok(mm.texts.some((t) => /还有 20 条未画入图片/.test(t.t)), '截断时图上补一行提示改用 CSV');
ok(sp.tableModel('x', many, 'bad').texts.filter((t) => t.bold).length === sp.COLS.length, '筛选为空时只剩表头');
ok(sp.tableModel('', [{ code: 'A', kind: 'qr', n: 1, t0: 1, t1: 1, st: '' }], 'all').title === '未命名清单', '没起名时用默认标题');
eq([sp.units('中'), sp.units('a')], [1, 0.55], '宽度折算：汉字 1 格 / 半角 0.55 格');
ok(sp.clipTo('ABCDEFGHIJ', 3).slice(-1) === '…' && sp.units(sp.clipTo('ABCDEFGHIJ', 3)) <= 3, '长内容按列宽截断加省略号');
eq(sp.clipTo('中中中中', 2), '中…', '列太窄时不至于挤出半个字');
eq(sp.clipTo('ABC', 20), 'ABC', '够宽就不动');

/* ---------- 8. 页面链路 ---------- */
const js = R('pkg-img/pages/scan-collect/scan-collect.js');
const wx = R('pkg-img/pages/scan-collect/scan-collect.wxml');
const css = R('pkg-img/pages/scan-collect/scan-collect.wxss');
ok(/require\('\.\/collect-spec'\)/.test(js) && /require\('\.\.\/\.\.\/\.\.\/utils\/storage'\)/.test(js), '页面只调页内引擎与统一缓存层');
ok(/scanType:\s*spec\.wxTypes\(this\.data\.types\)/.test(js), '码制由页面勾选集经引擎换算，不在页面里手写微信的取值');
const WX_LEGAL = ['barCode', 'qrCode', 'datamatrix', 'pdf417'];   // 微信文档里 scanType 只认这四个
ok(sp.SCAN_TYPES.every((t) => WX_LEGAL.indexOf(t.wx) >= 0), 'scanType 取值全在合法枚举内（写成 qr/bar 会被静默忽略，什么码都扫不出）');
eq(sp.wxTypes(['qr', 'bar']), ['qrCode', 'barCode'], '内部 key → 微信枚举：qr→qrCode、bar→barCode');
eq(sp.wxTypes(), ['qrCode', 'barCode', 'datamatrix', 'pdf417'], '没勾 = 四种全开（保持旧行为）');
ok(sp.kindOf('QR') === 'qr' && sp.kindOf('BARCODE') === 'bar' && sp.kindOf('DATAMATRIX') === 'datamatrix' && sp.kindOf('PDF417') === 'pdf417', '识别结果里的大写码制名归一成内部 key');
ok(sp.kindOf('', '12345678') === 'bar' && sp.kindOf('', 'https://a.b') === 'qr', '拿不到码制时按内容形态猜（纯数字串像一维码）');
ok(!/if \(auto\) this\.doScan\(true\)/.test(js), '拨开连续开关不再直接拉摄像头（得先能挑码制）');
ok(!/setData\(\{ auto: false \}/.test(js), '「先停手」不把连续开关改成关（只停本轮重开）');
ok(/_rescanMs/.test(js) && /setTimeout\(\(\) => self\.doScan\(true\), self\._rescanMs\(\)\)/.test(js), '两次开摄像头之间按速率留足释放时间（太快会被当成上一次还没结束）');
ok(/_dead/.test(js) && /_looping/.test(js) && /cancel/i.test(js), '页面销毁、取消、点停都不再重开摄像头');
ok(/CAP = 2000/.test(js) && /CAP \+ ' 条上限/.test(js), '清单有上限并如实告知（防误粘大文件卡渲染层）');
ok(/vibrateShort/.test(js) && /r\.dup \? 'heavy' : 'light'/.test(js), '重复用重震动、新增用轻震动（连着扫不用看屏）');
ok(/wx\.chooseMessageFile/.test(js) && /encoding:\s*'utf8'/.test(js) && /5 \* 1024 \* 1024/.test(js), '文件导入限文本 + 5MB');
ok(/USER_DATA_PATH/.test(js) && /shareFileMessage/.test(js) && /setClipboardData/.test(js), '导出 CSV 走文件分享，失败降级为复制');
ok(/saveImageToPhotosAlbum/.test(js) && /openSetting/.test(js) && /privacy/i.test(js), '存相册 + 授权/隐私分类');
ok(/getToolCache/.test(js) && /setToolCache/.test(js) && /onUnload/.test(js), '清单与筛选条件落本机');
ok(/PAGE = 40/.test(js) && /onReachBottom/.test(js), '长名单分批渲染');
ok(/type="2d"/.test(wx) && /canvas-id="scLegacy"/.test(wx), '双画布通道都在页面上');
ok(/wx:for="\{\{typeList\}\}"/.test(wx) && /bindtap="toggleType"/.test(wx), '码制勾选条用 js 侧算好的选中态（WXML 里不能调 indexOf）');
ok(/bindtap="stopLoop"/.test(wx) && /bindtap="scan"/.test(wx) && /paused \?/.test(wx), '开始 / 先停手 / 接着扫三态入口齐备');
ok(/bindlongpress="delItem"/.test(wx) && /catchtap="cycleSt"/.test(wx) && /bindtap="showCode"/.test(wx), '行内三操作：长按删 / 点徽标轮状态 / 点内容显示码');
ok(/data-f="bad"/.test(wx) && /data-bad="1"/.test(wx) && /bindtap="exportCsv"/.test(wx), '筛选与只导异常入口齐备');
ok(/bindtap="importFile"/.test(wx) && /bindtap="addManual"/.test(wx) && /bindtap="saveImage"/.test(wx) && /bindtap="copyList"/.test(wx), '补录 / 导入 / 存图 / 复制四出口');
ok(/opacity:\s*0/.test(css) && !/200vw/.test(css), '离屏画布留在视口内透明置底');
ok(R('pkg-img/pages/scan-collect/scan-collect.json').indexOf('扫码采集') >= 0, '导航栏标题「扫码采集」');
ok(!fs.existsSync('utils/qr-scan.js') && !fs.existsSync('utils/collect-spec.js'), '引擎随分包放置，不占主包 utils');

console.log(errs ? 'ERRORS: ' + errs : 'ALL CHECKS PASSED');
process.exit(errs ? 1 : 0);
