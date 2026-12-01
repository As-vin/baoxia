// PDF 解析引擎端到端测试：node zlib 合成真实 PDF（FlateDecode 内容流），验证 parsePdf 提取。
const zlib = require('zlib');
const fs = require('fs');
const { parsePdf } = require('../utils/pdf-parser');

let pass = 0, fail = 0;
function ok(cond, msg) { if (cond) { pass++; } else { fail++; console.log('FAIL: ' + msg); } }

// 组装 PDF：objs 为字符串数组（"N 0 obj ... endobj"），流对象先 deflateRaw
function buildPdf(streamTexts, extraObjs) {
  // streamTexts: [{n, dict, text}] 生成 FlateDecode 流对象
  const parts = [];
  let off = 0;
  const head = '%PDF-1.4\n';
  parts.push(head); off += head.length;
  const refs = [];
  streamTexts.forEach(function (s) {
    const raw = Buffer.from(s.text, 'binary');
    const comp = zlib.deflateRawSync(raw);
    const body = s.n + ' 0 obj\n<< ' + s.dict + ' /Length ' + comp.length + ' >>\nstream\n';
    const before = parts.reduce(function (a, b) { return a + b.length; }, 0);
    parts.push(Buffer.from(body, 'binary'));
    parts.push(comp);
    parts.push(Buffer.from('\nendstream\nendobj\n', 'binary'));
    refs[s.n] = before;
  });
  (extraObjs || []).forEach(function (o) {
    const before = parts.reduce(function (a, b) { return a + b.length; }, 0);
    parts.push(Buffer.from(o, 'binary'));
    refs[o.match(/^(\d+)\s/)[1]] = before;
  });
  const xrefPos = parts.reduce(function (a, b) { return a + b.length; }, 0);
  let x = 'xref\n0 ' + (streamTexts.length + (extraObjs || []).length + 1) + '\n0000000000 65535 f \n';
  for (let i = 1; i <= 20; i++) if (refs[i] !== undefined) { /* 简化：乱序 xref 也要能工作（全文扫描路线） */ }
  const trailer = 'trailer\n<< /Size 10 /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF';
  parts.push(Buffer.from(trailer, 'binary'));
  return Buffer.concat(parts.map(function (p) { return Buffer.isBuffer(p) ? p : Buffer.from(p, 'binary'); }));
}

/* ---- 测试 1：简单英文两页，Tj/TJ/Td/' 算子 + 多段流 ---- */
const c1 = [
  'BT /F1 12 Tf 72 700 Td (Hello World) Tj ET\n',
  'BT /F1 12 Tf 72 680 Td [(Base) -300 (64) 250 ( Engine)] TJ T* (second line) \' ET\n'
].join('');
const pdf1 = buildPdf(
  [
    { n: 6, dict: '/Type /Font /Subtype /Type1 /BaseFont /Helvetica', text: '' }, // 占位（不参与内容）
  ],
  [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 6 0 R >> >> /Contents [5 0 R 7 0 R] >>\nendobj\n',
    '4 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 6 0 R >> >> /Contents 8 0 R >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n'
  ]
);
// 手工补 5/7/8 内容流对象（buildPdf 只支持统一结构，这里直接拼）
function flateObj(n, text) {
  const comp = zlib.deflateRawSync(Buffer.from(text, 'binary'));
  return { head: Buffer.from(n + ' 0 obj\n<< /Filter /FlateDecode /Length ' + comp.length + ' >>\nstream\n', 'binary'), body: comp, tail: Buffer.from('\nendstream\nendobj\n', 'binary') };
}
const o5 = flateObj(5, 'BT /F1 12 Tf 72 700 Td (Hello World) Tj ET\n');
const o7 = flateObj(7, 'BT /F1 12 Tf 72 680 Td [(Base) -300 (64) 250 ( Engine)] TJ (second line) \' ET\n');
const o8 = flateObj(8, 'BT /F1 12 Tf 72 700 Td <48656C6C6F> Tj ET\n'); // hex 串，非 CID 字体下按字节
const extraTexts = [
  '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
  '2 0 obj\n<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>\nendobj\n',
  '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 6 0 R >> >> /Contents [5 0 R 7 0 R] >>\nendobj\n',
  '4 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 6 0 R >> >> /Contents 8 0 R >>\nendobj\n',
  '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n'
];
const bufHead = Buffer.from('%PDF-1.4\n', 'binary');
const bufs = [bufHead];
extraTexts.forEach(function (t) { bufs.push(Buffer.from(t, 'binary')); });
[o5, o7, o8].forEach(function (o) { bufs.push(o.head, o.body, o.tail); });
bufs.push(Buffer.from('trailer\n<< /Root 1 0 R >>\nstartxref\n0\n%%EOF', 'binary'));
const pdfBuf1 = Buffer.concat(bufs);

const r1 = parsePdf(pdfBuf1.buffer.slice(pdfBuf1.byteOffset, pdfBuf1.byteOffset + pdfBuf1.length));
ok(r1.pages.length === 2, '页数=2 实际 ' + r1.pages.length);
ok(r1.pages[0].indexOf('Hello World') >= 0, 'P1 Hello World');
ok(r1.pages[0].indexOf('Base 64 Engine') >= 0, 'P1 TJ kerning→空格 实际: ' + JSON.stringify(r1.pages[0]));
ok(r1.pages[0].indexOf('second line') >= 0, 'P1 引号算子换行');
ok(r1.pages[1].indexOf('Hello') >= 0, 'P2 hex 串');
console.log('P1 文本:\n' + r1.pages[0]);

/* ---- 测试 2：Identity-CID 中文字体（Type0），UTF-16BE 直读 ---- */
function u16be(str) { // "中文" → 4 字节 hex
  let h = '';
  for (let i = 0; i < str.length; i++) h += ('000' + str.charCodeAt(i).toString(16)).slice(-4);
  return h;
}
const cnText = u16be('藏宝侠 PDF 测试');
const c2 = 'BT /C1 12 Tf 72 700 Td <' + cnText + '> Tj ET\n';
const o9 = flateObj(9, c2);
const dicts2 = [
  '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
  '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
  '3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /Font << /C1 4 0 R >> >> /Contents 9 0 R >>\nendobj\n',
  '4 0 obj\n<< /Type /Font /Subtype /Type0 /BaseFont /STSong-Light /Encoding /Identity-H /DescendantFonts [5 0 R] >>\nendobj\n',
  '5 0 obj\n<< /Type /Font /Subtype /CIDFontType0 /BaseFont /STSong-Light >>\nendobj\n'
];
const bufs2 = [Buffer.from('%PDF-1.5\n', 'binary')];
dicts2.forEach(function (t) { bufs2.push(Buffer.from(t, 'binary')); });
bufs2.push(o9.head, o9.body, o9.tail);
bufs2.push(Buffer.from('%%EOF', 'binary'));
const pdfBuf2 = Buffer.concat(bufs2);
const r2 = parsePdf(pdfBuf2.buffer.slice(pdfBuf2.byteOffset, pdfBuf2.byteOffset + pdfBuf2.length));
ok(r2.pages.length === 1, 'CID 页数=1');
ok(r2.pages[0].indexOf('藏宝侠 PDF 测试') >= 0, 'CID UTF-16BE 中文还原 实际: ' + JSON.stringify(r2.pages[0]));
console.log('P2 文本: ' + r2.pages[0]);

/* ---- 测试 3：非 PDF / 加密识别 ---- */
let threw = '';
try { parsePdf(Buffer.from('not a pdf at all')); } catch (e) { threw = e.message; }
ok(/%PDF/.test(threw), '非 PDF 报错: ' + threw);

/* ---- 测试 4：zlib 包裹的 FlateDecode 流 + 间接 /Length + 流内伪 endstream ---- */
// 真实写库（多数生成器）输出的是 RFC1950 zlib 流（0x78 开头）而非 raw deflate，
// 旧实现只会 inflateRaw → 抛「压缩数据意外结束」→ 静默回退原始字节 → 整页无文本。
// 同时用「伪 endstream + 间接 /Length」验证流边界优先按 /Length 截取。
const c4 = 'BT /F1 12 Tf 72 700 Td (Before Marker) Tj ET\nendstream\nBT /F1 12 Tf 72 650 Td (After Marker) Tj ET\n';
const comp4 = zlib.deflateSync(Buffer.from(c4, 'binary'));
ok(comp4[0] === 0x78, '用例自身前置：内容流为 zlib 包裹形态（首字节 0x78）');
const parts4 = [
  Buffer.from('%PDF-1.5\n', 'binary'),
  Buffer.from('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n', 'binary'),
  Buffer.from('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n', 'binary'),
  Buffer.from('3 0 obj\n<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /Contents 10 0 R >>\nendobj\n', 'binary'),
  Buffer.from('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n', 'binary'),
  // /Length 用间接引用（真实 PDF 常见形态），且 Length 对象排在流对象之前
  Buffer.from('12 0 obj\n' + comp4.length + '\nendobj\n', 'binary'),
  Buffer.from('10 0 obj\n<< /Filter /FlateDecode /Length 12 0 R >>\nstream\n', 'binary'),
  comp4,
  Buffer.from('\nendstream\nendobj\ntrailer\n<< /Root 1 0 R >>\nstartxref\n0\n%%EOF', 'binary')
];
const pdfBuf4 = Buffer.concat(parts4);
const r4 = parsePdf(pdfBuf4.buffer.slice(pdfBuf4.byteOffset, pdfBuf4.byteOffset + pdfBuf4.length));
ok(r4.pages.length === 1, 'zlib 流页数=1 实际 ' + r4.pages.length);
ok(r4.pages[0].indexOf('Before Marker') >= 0, 'zlib 流前半段可解 实际: ' + JSON.stringify(r4.pages[0]));
ok(r4.pages[0].indexOf('After Marker') >= 0, '/Length 截取生效（伪 endstream 未截断流）');
ok(r4.hasText === true, 'zlib 流 hasText=true');
console.log('P4 文本: ' + JSON.stringify(r4.pages[0]));

/* ---- 测试 5：PDF 1.5 对象流（ObjStm）打包页树 ---- */
// 页树对象全部装在一条 ObjStm 里，xref 为流型：不展开对象流就报「未能定位任何页面」
const d2 = '<< /Type /Pages /Kids [3 0 R] /Count 1 >>';
const d3 = '<< /Type /Page /Parent 2 0 R /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>';
const stmHeader = '2 0 3 ' + (d2.length + 1);
const stmFirst = stmHeader.length + 1;
const stmData = stmHeader + '\n' + d2 + '\n' + d3;
const comp5 = zlib.deflateRawSync(Buffer.from(stmData, 'binary'));
const o6 = {
  head: Buffer.from('6 0 obj\n<< /Type /ObjStm /N 2 /First ' + stmFirst + ' /Length ' + comp5.length + ' /Filter /FlateDecode >>\nstream\n', 'binary'),
  body: comp5,
  tail: Buffer.from('\nendstream\nendobj\n', 'binary')
};
const oContent = flateObj(5, 'BT /F1 12 Tf 72 700 Td (ObjStm Page OK) Tj ET\n');
const pdfBuf5 = Buffer.concat([
  Buffer.from('%PDF-1.5\n', 'binary'),
  Buffer.from('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n', 'binary'),
  Buffer.from('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n', 'binary'),
  o6.head, o6.body, o6.tail,
  oContent.head, oContent.body, oContent.tail,
  Buffer.from('trailer\n<< /Root 1 0 R >>\nstartxref\n0\n%%EOF', 'binary')
]);
const r5 = parsePdf(pdfBuf5.buffer.slice(pdfBuf5.byteOffset, pdfBuf5.byteOffset + pdfBuf5.length));
ok(r5.pages.length === 1, 'ObjStm 页数=1 实际 ' + r5.pages.length);
ok(r5.pages[0].indexOf('ObjStm Page OK') >= 0, 'ObjStm 页内容流可解 实际: ' + JSON.stringify(r5.pages[0]));
console.log('P5 文本: ' + JSON.stringify(r5.pages[0]));

/* ---- 测试 6：无文本层（扫描件形态）→ hasText=false ---- */
const o11 = flateObj(11, 'q 1 0 0 1 0 0 cm /Im0 Do Q\n'); // 只有图片 XObject，没有文本算子
const pdfBuf6 = Buffer.concat([
  Buffer.from('%PDF-1.4\n', 'binary'),
  Buffer.from('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n', 'binary'),
  Buffer.from('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n', 'binary'),
  Buffer.from('3 0 obj\n<< /Type /Page /Parent 2 0 R /Contents 11 0 R >>\nendobj\n', 'binary'),
  o11.head, o11.body, o11.tail,
  Buffer.from('%%EOF', 'binary')
]);
const r6 = parsePdf(pdfBuf6.buffer.slice(pdfBuf6.byteOffset, pdfBuf6.byteOffset + pdfBuf6.length));
ok(r6.pages.length === 1, '扫描件页数=1');
ok(r6.hasText === false, '无文本层时 hasText=false 实际: ' + JSON.stringify(r6.pages[0]));

console.log('\n结果: ' + pass + ' PASS, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
