// 核验引擎回归：每类示例必须判「合规」，校验位抄错一位必须被抓出，脏输入要清洗，CSV 必须带 BOM 且能筛出不合规行。
// 为什么单独成脚本：权重表和模运算是纯数学，改错一个数字不会报错只会静默算错，只能靠断言钉住。
// 运行：node tools-test/check-verify.js
const fs = require('fs');
const v = require('../pkg-verify/utils/verify-rules');
let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) pass++; else { fail++; console.log('FAIL: ' + msg); } }

// ---------- 1. 元数据完整：页面要靠这些字段渲染规则说明与诚实边界 ----------
ok(v.KINDS.length === 15, '核验类别应为 15 类，实际 ' + v.KINDS.length);
v.KINDS.forEach(function (k) {
  ok(k.id && k.name && k.unit && k.example && k.rule && k.scope, '元数据齐全 ' + k.id);
  ok(!!v.findKind(k.id), '可查回自身 ' + k.id);
});
ok(!v.findKind('nope'), '未知类别返回 null');

// ---------- 2. 每条示例（含 "a / b" 多形态）必须判合规 ----------
v.KINDS.forEach(function (k) {
  String(k.example).split(' / ').forEach(function (p) {
    const r = v.checkOne(k.id, p);
    ok(r.status === 'ok', '示例应合规 ' + k.id + ' ' + p + ' → ' + r.status + ' ' + (r.msg || ''));
  });
});

// ---------- 3. 一位抄错必须报出来，并给出期望校验位 ----------
[
  ['idcard', '110105197501100039'], ['uscc', '91110108MA01K6R87N'], ['org', '12345678-9'],
  ['isbn', '9787115545399'], ['imei', '356938035643800'], ['vin', 'LSVAM418522012345'],
  ['credit', '6222021001111234567']
].forEach(function (c) {
  const r = v.checkOne(c[0], c[1]);
  ok(r.status !== 'ok', '错一位不能放过 ' + c[0] + ' → ' + r.status);
  ok(/应为/.test(r.msg), '要给出期望值 ' + c[0] + '：' + r.msg);
});

// ---------- 4. 结构性非法输入逐类判不合规 ----------
[
  ['idcard', '11010519751301001X'], ['idcard', '99010519750110003X'], ['idcard', '11010519750110003'],
  ['idcard', '1101051975011000AB'], ['phone', '12800138000'], ['phone', '1380013800'],
  ['uscc', '91110108MA01K6R8IN'], ['uscc', '91110108MA01K6R87'], ['org', '1234567-8'],
  ['credit', '62220210011112345a'], ['email', 'a..b@example.com'], ['email', 'user@exa_mple.com'],
  ['email', 'user@example'], ['email', '@example.com'], ['email', 'user@example.c'],
  ['email', 'user@@example.com'], ['isbn', '978-7-115'], ['net', '192.168.1.300'],
  ['net', 'AC:2B:6E:0F:1D'], ['net', '1234'], ['postcode', '10000'], ['postcode', '10000A'],
  ['plate', '京I12345'], ['plate', 'AA12345'], ['plate', '京A123456789'], ['imei', '35693803564380'],
  ['vin', 'LSVAM418I22012345'], ['vin', 'LSVAM41832201234'], ['qq', '0123456'], ['qq', '1234'],
  ['url', 'http://192.168.1.300'], ['url', 'http://'], ['coord', '39.9'], ['coord', 'abc, def']
].forEach(function (c) {
  const r = v.checkOne(c[0], c[1]);
  ok(r.status === 'bad', '应判不合规 ' + c[0] + ' 「' + c[1] + '」→ ' + r.status + ' ' + (r.msg || ''));
});

// ---------- 5. 脏数据清洗：粘进来的表格常见形态要能救回来 ----------
ok(v.normalize('phone', '+86 138-0013-8000') === '13800138000', '去国号去分隔符 ' + v.normalize('phone', '+86 138-0013-8000'));
ok(v.normalize('phone', '００８６ １３８　００１３　８０００') === '13800138000', '全角与全角空格也能救');
ok(v.normalize('idcard', '110105 19750110 003x') === '11010519750110003X', '分组空格与小写 x');
ok(v.normalize('isbn', 'ISBN 978-7-115-54539-8') === '9787115545398', '剔 ISBN 前缀');
ok(v.normalize('imei', 'IMEI: 356938 035643 809') === '356938035643809', '剔 IMEI 前缀');
ok(v.normalize('org', '123456788') === '12345678-8', '漏连字符自动补回');
ok(v.normalize('vin', '车架号：lsvam418322012345') === 'LSVAM418322012345', '中文前缀与小写');
ok(v.checkOne('org', '123456788').status === 'ok', '补位后能直接判合规');
ok(v.checkOne('net', 'ac2b.6e0f.1d3c').value === 'AC:2B:6E:0F:1D:3C', '三点式 MAC 统一成分隔形式');
ok(v.checkOne('idcard', '１１０１０５１９７５０１１０００３Ｘ').status === 'ok', '全角身份证可识别');

// ---------- 6. 拆分：多数按分隔符切，坐标必须按行切 ----------
ok(v.splitInput('13800138000,13800138001；13800138002\n13800138003').length === 4, '逗号/中文分号/换行都算分隔');
ok(v.splitInput('39.9, 116.4\n31.2, 121.5', 'line').length === 2, '坐标按行切，逗号留给组内');
ok(v.splitInput('  \n\n ').length === 0, '空输入不产生脏条目');

// ---------- 7. 批量去重与统计 ----------
const rows = v.checkList('phone', ['13800138000', '13800138000', '1380013800']);
ok(rows[0].status === 'ok' && rows[1].status === 'warn' && /与第 1 条重复/.test(rows[1].msg), '重复号码回指首行 ' + rows[1].msg);
ok(rows[2].status === 'bad', '长度错判不合规');
const st = v.stats(rows);
ok(st.total === 3 && st.ok === 1 && st.warn === 1 && st.bad === 1, '统计口径 ' + JSON.stringify(st));

// ---------- 8. CSV 导出：BOM + 中文判定列 + 不合规原因列 ----------
const csv = v.toCsv('phone', rows, false);
ok(csv.charCodeAt(0) === 0xFEFF, 'CSV 首字符为 BOM（Excel 打开中文不乱码）');
const lines = csv.split('\r\n');
ok(lines[0].indexOf('判定') >= 0 && lines[0].indexOf('不符合规范的原因') >= 0, '表头含判定与原因列 ' + lines[0]);
ok(csv.indexOf('不合规') >= 0 && csv.indexOf('待核') >= 0, '状态用中文标签');
ok(lines.filter(function (l) { return /^[0-9]+,/.test(l); }).length === 3, '全部导出 3 行');
ok(v.toCsv('phone', rows, true).split('\r\n').filter(function (l) { return /^[0-9]+,/.test(l); }).length === 2, '仅不合规只留 2 行');
ok(v.toCsv('email', v.checkList('email', ['"quoted"@a.com, x@y.com'])).indexOf('""') >= 0, '含引号逗号的单元格要转义');

// ---------- 9. 边界与三态封闭 ----------
ok(v.checkOne('idcard', '   ').status === 'bad', '空白行判不合规');
ok(v.checkOne('idcard', null).status === 'bad', 'null 不炸');
ok(v.checkOne('nope', '123').status === 'bad', '未知类别不炸');
['', '1', '京A·12345', 'a@b.c', '999999999999999999999999'].forEach(function (s) {
  v.KINDS.forEach(function (k) {
    const r = v.checkOne(k.id, s);
    ok(r.status === 'ok' || r.status === 'warn' || r.status === 'bad', '状态必须三态 ' + k.id + ' ' + s);
    ok(typeof r.msg === 'string' && typeof r.hint === 'string' && typeof r.value === 'string', '字段类型稳定 ' + k.id);
  });
});

// ---------- 10. 逐类语义抽查（防止改坏有用提示） ----------
ok(/男/.test(v.checkOne('idcard', '11010519750110003X').hint), '性别由顺序码奇偶推出');
ok(v.checkOne('idcard', '110105750110003').status === 'warn' && /升位后/.test(v.checkOne('idcard', '110105750110003').hint), '一代证给升位结果');
ok(/银联/.test(v.checkOne('credit', '6222021001111234560').hint), '卡组织识别');
ok(v.checkOne('credit', '4111111111111111').status === 'ok' && /Visa/.test(v.checkOne('credit', '4111111111111111').hint), 'Visa 测试卡号');
ok(/回环/.test(v.checkOne('net', '127.0.0.1').hint), '回环地址分类');
ok(/组播/.test(v.checkOne('net', '224.0.0.1').hint), '组播地址分类');
ok(v.checkOne('net', '192.168.008.1').status === 'warn' && /前导零/.test(v.checkOne('net', '192.168.008.1').msg), '前导零要提醒八进制坑');
ok(v.checkOne('net', 'FF:FF:FF:FF:FF:FF').status === 'warn', '广播 MAC 只标待核');
ok(v.checkOne('email', 'a@gmial.com').status === 'warn' && /gmail/.test(v.checkOne('email', 'a@gmial.com').hint), '拼错域名给纠正');
ok(/虚拟运营商/.test(v.checkOne('phone', '17012345678').hint), '170 号段单独标注');
ok(/电信/.test(v.checkOne('phone', '19012345678').hint), '190 新号段入库');
ok(v.checkOne('phone', '19912345678').status === 'ok', '199 电信');
ok(v.checkOne('plate', '京A1234警').status === 'ok', '警牌要认');
ok(v.checkOne('plate', '粤BD12345').status === 'ok' && /新能源/.test(v.checkOne('plate', '粤BD12345').hint), '新能源牌');
ok(v.checkOne('coord', '116.397470, 39.908722').status === 'warn' && /写反/.test(v.checkOne('coord', '116.397470, 39.908722').msg), '经纬度写反要提醒');
ok(v.checkOne('coord', '39°54′26", 116°23′51"').status === 'ok', '度分秒可解析');
ok(v.checkOne('coord', '-33.87, 151.21').status === 'ok' && /不在中国/.test(v.checkOne('coord', '-33.87, 151.21').hint), '境外坐标不判错');
ok(/2002/.test(v.checkOne('vin', 'LSVAM418322012345').hint), '年份码可解');
ok(v.checkOne('imei', '3569380356438090').status === 'warn', '16 位 IMEISV 只标待核');
ok(v.checkOne('url', '这不是链接').status === 'bad', '中文文字不是链接');
ok(v.checkOne('url', 'example.com/a').status === 'warn' && /前缀/.test(v.checkOne('url', 'example.com/a').msg), '缺协议只提醒');
ok(v.checkOne('url', 'https://user:pass@example.com').status === 'warn', '内嵌凭证要拦');
ok(v.checkOne('qq', '12345678').status === 'ok', '8 位 QQ');

// ---------- 11. 引擎自身约束：零依赖、诚实边界齐备 ----------
const src = fs.readFileSync('pkg-verify/utils/verify-rules.js', 'utf8');
ok(!/wx\./.test(src) && !/require\(/.test(src), '引擎零依赖（无 wx 无 require，可在 node 直接跑）');
ok((src.match(/scope:/g) || []).length === 15, '15 类都写了诚实边界');

console.log('checks=' + (pass + fail) + ' pass=' + pass + ' fail=' + fail);
console.log(fail ? 'FAIL>0 ' + fail : 'ALL CHECKS PASSED');
process.exit(fail ? 1 : 0);

