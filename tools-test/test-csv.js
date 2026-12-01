// CSV 解析测试：Chrome 导出典型形态（引号包裹、逗号内嵌、"" 转义、CRLF、中文备注）
const { parseCsv, mapColumns } = require('../utils/csv-parser');
let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) pass++; else { fail++; console.log('FAIL: ' + msg); } }

const chromeCsv = 'name,url,username,password,note\r\n' +
  'GitHub,https://github.com,octocat,"ghp_abc,def""q",开发账号\r\n' +
  '"银行, 网银",https://ebank.example.com,13800000000,"P@ss""123",\r\n' +
  '多行备注,https://a.com,bob,"secret123","第一行\n第二行"\r\n';

const rows = parseCsv(chromeCsv);
ok(rows.length === 4, '行数=4 实际 ' + rows.length);
ok(rows[0][0] === 'name' && rows[0][4] === 'note', '表头');
ok(rows[1][3] === 'ghp_abc,def"q', '引号内逗号+转义引号 实际: ' + JSON.stringify(rows[1][3]));
ok(rows[2][0] === '银行, 网银', '引号内逗号字段 实际: ' + JSON.stringify(rows[2][0]));
ok(rows[2][3] === 'P@ss"123', '密码转义引号 实际: ' + JSON.stringify(rows[2][3]));
ok(rows[3][4] === '第一行\n第二行', '引号内换行 实际: ' + JSON.stringify(rows[3][4]));

const idx = mapColumns(rows[0]);
ok(idx.url === 1 && idx.username === 2 && idx.password === 3 && idx.note === 4 && idx.title === 0, 'Chrome 表头映射 ' + JSON.stringify(idx));

// Edge 中文表头变体
const idx2 = mapColumns(['名称', '网站', '用户名', '密码', '备注']);
ok(idx2.title === 0 && idx2.url === 1 && idx2.username === 2 && idx2.password === 3 && idx2.note === 4, '中文表头映射 ' + JSON.stringify(idx2));

// 无表头数据行：mapColumns 不误判（调用方自行兜底），解析仍正确
const raw = parseCsv('site.com,user1,pw1\nsite2.com,user2,pw2');
ok(raw.length === 2 && raw[1][2] === 'pw2', '无表头按行列取');

// 空行/纯空白行被过滤
ok(parseCsv('a,b\n\n \n\nc,d').length === 2, '空行过滤');

console.log(pass + ' PASS, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
