// 书签解析测试：模拟 Chrome 导出（嵌套文件夹/实体转义/ADD_DATE）与 Firefox TAGS、普通 HTML 退化提取
const { parseBookmarksHtml } = require('../utils/bookmark-parser');
let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) pass++; else { fail++; console.log('FAIL: ' + msg); } }

const chromeHtml = '<!DOCTYPE NETSCAPE-Bookmark-file-1>\r\n' +
  '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\r\n' +
  '<TITLE>Bookmarks</TITLE>\r\n<H1>Bookmarks</H1>\r\n<DL><p>\r\n' +
  '    <DT><H3 ADD_DATE="1700000000" LAST_MODIFIED="1700000100"> bookmarks_bar</H3>\r\n' +
  '    <DL><p>\r\n' +
  '        <DT><A HREF="https://example.com/a&b=1" ADD_DATE="1700000001">&amp;首页 &lt;测试&gt;</A>\r\n' +
  '        <DT><H3 ADD_DATE="1700000002">工作</H3>\r\n' +
  '        <DL><p>\r\n' +
  '            <DT><A HREF="https://github.com" ADD_DATE="1700000003">GitHub</A>\r\n' +
  '            <DT><A HREF="javascript:void(0)">非法协议</A>\r\n' +
  '        </DL><p>\r\n' +
  '        <DT><A HREF="https://github.com" ADD_DATE="1700000004">GitHub重复</A>\r\n' +
  '    </DL><p>\r\n' +
  '</DL><p>\r\n';

const r = parseBookmarksHtml(chromeHtml);
ok(r.netscape === true, '识别 Netscape 格式');
ok(r.items.length === 2, '条数=2（javascript: 与重复 URL 被过滤） 实际 ' + r.items.length);
ok(r.items[0].title === '&首页 <测试>', '标题实体解码 实际: ' + JSON.stringify(r.items[0].title));
ok(r.items[0].url === 'https://example.com/a&b=1', 'HREF 实体解码 实际: ' + r.items[0].url);
ok(r.items[0].folder === 'bookmarks_bar', '一级文件夹 实际: ' + JSON.stringify(r.items[0].folder));
ok(r.items[1].folder === 'bookmarks_bar / 工作', '二级路径 实际: ' + JSON.stringify(r.items[1].folder));
ok(r.items[1].addDate === 1700000003, 'ADD_DATE 数字');
ok(r.folders.indexOf('bookmarks_bar / 工作') >= 0, 'folders 含二级路径');

// Firefox 变体：TAGS 属性 + 无 H3 的裸 DL 嵌套 + 单引号属性
const ffHtml = '<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<DL><p>\n' +
  '<DT><H3>Mozilla Firefox</H3>\n<DL><p>\n' +
  '<DT><A HREF=\'https://m.moz.org\' ADD_DATE="1600000000" TAGS="dev,tools">Mozilla</A>\n' +
  '<DL><p><DT><A HREF="https://deep.example" >深层</A></DL><p>\n' +
  '</DL><p></DL><p>\n';
const rf = parseBookmarksHtml(ffHtml);
ok(rf.items.length === 2, 'ff 条数=2 实际 ' + rf.items.length);
ok(rf.items[0].tags === 'dev,tools', 'TAGS 解析');
ok(rf.items[1].folder === 'Mozilla Firefox', '裸 DL 深度对称（无名层折叠） 实际: ' + JSON.stringify(rf.items[1].folder));

// 普通 HTML：退化提取全部 http 链接，标题缺失用 hostname
const plain = '<html><body><a href="https://www.baidu.com/s?wd=hi"></a><br><a href="http://a.com">A站点 &amp; B</a></body></html>';
const rp = parseBookmarksHtml(plain);
ok(rp.items.length === 2, '普通 HTML 提取 2 条 实际 ' + rp.items.length);
ok(rp.items[0].title === 'www.baidu.com', '空标题回退 hostname 实际: ' + rp.items[0].title);
ok(rp.items[1].title === 'A站点 & B', '普通 HTML 实体标题');

// 无链接文件报错
let err = '';
try { parseBookmarksHtml('<html>no links</html>'); } catch (e) { err = e.message; }
ok(/书签链接/.test(err), '无链接报错: ' + err);

console.log(pass + ' PASS, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
