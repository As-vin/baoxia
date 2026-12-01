// epub-parser 端到端验证：用 node zlib 手工打包一个最小标准 EPUB，再交给 parseEpub 解析
const zlib = require('zlib');
const ep = require('../utils/epub-parser');

function crc32(buf) {
  let table = crc32.t;
  if (!table) { table = crc32.t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; } }
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function mkZip(files) {
  const chunks = [], cds = [];
  let offset = 0;
  const w16 = (n) => Buffer.from([n & 255, (n >> 8) & 255]);
  const w32 = (n) => Buffer.from([n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255]);
  files.forEach(f => {
    const nameBuf = Buffer.from(f.name, 'utf8');
    const content = Buffer.from(f.content, 'utf8');
    const comp = f.deflate ? zlib.deflateRawSync(content) : content;
    const method = f.deflate ? 8 : 0;
    const crc = crc32(content);
    const lhead = Buffer.concat([w32(0x04034b50), w16(20), w16(0), w16(method), w16(0), w16(0), w32(crc), w32(comp.length), w32(content.length), w16(nameBuf.length), w16(0)]);
    chunks.push(lhead, nameBuf, comp);
    const chead = Buffer.concat([w32(0x02014b50), w16(20), w16(20), w16(0), w16(method), w16(0), w16(0), w32(crc), w32(comp.length), w32(content.length), w16(nameBuf.length), w16(0), w16(0), w16(0), w16(0), w32(0), w32(offset)]);
    cds.push(Buffer.concat([chead, nameBuf]));
    offset += lhead.length + nameBuf.length + comp.length;
  });
  const cd = Buffer.concat(cds);
  const eocd = Buffer.concat([w32(0x06054b50), w16(0), w16(0), w16(files.length), w16(files.length), w32(cd.length), w32(offset), w16(0)]);
  return Buffer.concat(chunks.concat([cd, eocd]));
}

const mimetype = 'application/epub+zip';
const container = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles>
</container>`;
const opf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="bookid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>藏宝侠测试之书</dc:title>
    <dc:creator>测试作者&amp;儿子</dc:creator>
  </metadata>
  <manifest>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
    <item id="c1" href="text/ch1.xhtml" media-type="application/xhtml+xml"/>
    <item id="c2" href="text/../text/ch2.xhtml" media-type="application/xhtml+xml"/>
    <item id="cover" href="cover.svg" media-type="image/svg+xml"/>
  </manifest>
  <spine toc="ncx">
    <itemref idref="c1"/>
    <itemref idref="c2"/>
  </spine>
</package>`;
const ncx = `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <navMap>
    <navPoint id="n1" playOrder="1"><navLabel><text>第一章 起风了</text></navLabel><content src="text/ch1.xhtml"/></navPoint>
    <navPoint id="n2" playOrder="2"><navLabel><text>第二章 活着</text></navLabel><content src="text/ch2.xhtml#a1"/></navPoint>
  </navMap>
</ncx>`;
const ch1 = `<?xml version="1.0" encoding="UTF-8"?><html><head><title>第一章</title><style>p{color:red}</style></head>
<body><h2>第一章 起风了</h2><p>这是<strong>第一段</strong>正文，测试&amp;实体与&#x4E2D;&#25991;码点。</p><p>第二段。有图片：<img src="../images/p1.png"/>结尾。</p>
<p>第三段&#12290;&#12290;&#12290;结束。</p></body></html>`;
const ch2 = `<html><body><h1>第二章</h1><p>第二章的正文内容，相对路径 href 含 text/../ 需要归一化。</p></body></html>`;

const zipBuf = mkZip([
  { name: 'mimetype', content: mimetype, deflate: false },
  { name: 'META-INF/container.xml', content: container, deflate: true },
  { name: 'OEBPS/content.opf', content: opf, deflate: true },
  { name: 'OEBPS/toc.ncx', content: ncx, deflate: true },
  { name: 'OEBPS/text/ch1.xhtml', content: ch1, deflate: true },
  { name: 'OEBPS/text/ch2.xhtml', content: ch2, deflate: true }
]);
const buf = zipBuf.buffer.slice(zipBuf.byteOffset, zipBuf.byteOffset + zipBuf.byteLength);
const book = ep.parseEpub(buf);
console.log('title:', book.title);
console.log('author:', book.author);
console.log('chapters:', book.chapters.length);
book.chapters.forEach((c, i) => {
  console.log(' ch' + i, 'label=' + c.label, 'nodes=' + c.nodes.length);
  console.log('   plain:', JSON.stringify(c.plain));
});
// 断言
const ok = [];
ok.push(['title', book.title === '藏宝侠测试之书']);
ok.push(['author实体', book.author === '测试作者&儿子']);
ok.push(['章数2', book.chapters.length === 2]);
ok.push(['标签来自ncx', book.chapters[0].label.indexOf('第一章') === 0]);
ok.push(['ch2相对路径归一化', book.chapters[1].label.indexOf('第二章') === 0]);
ok.push(['码点实体', book.chapters[0].plain.indexOf('。。。') >= 0]);
ok.push(['图片占位', book.chapters[0].plain.indexOf('［图片］') >= 0]);
ok.push(['style跳过', book.chapters[0].plain.indexOf('color:red') < 0]);
ok.push(['svg跳过', !book.chapters.some(c => c.plain.indexOf('svg') >= 0)]);
console.log(ok.map(o => o[0] + '=' + (o[1] ? 'PASS' : 'FAIL')).join(' | '));
