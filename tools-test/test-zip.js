// zip-reader inflate 正确性验证：用 node zlib 生成原始 DEFLATE 流，逐字节对比自研 inflateRaw
const zlib = require('zlib');
const zr = require('../utils/zip-reader');

function randBytes(n, seedable) {
  const a = new Uint8Array(n);
  for (let i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256);
  return a;
}

let pass = 0, fail = 0;
function cmp(name, data, level) {
  const deflated = zlib.deflateRawSync(Buffer.from(data), { level: level });
  let out;
  try { out = zr.inflateRaw(deflated, 0, 0); } catch (e) { console.log('FAIL(exception)', name, e.message); fail++; return; }
  if (out.length !== data.length) { console.log('FAIL(len)', name, out.length, '!=', data.length); fail++; return; }
  for (let i = 0; i < data.length; i++) if (out[i] !== data[i]) { console.log('FAIL(byte@' + i + ')', name); fail++; return; }
  pass++;
}

// 1. 随机字节（动态 Huffman 主路径）level 9 / 6 / 1
for (let t = 0; t < 20; t++) cmp('random9-' + t, randBytes(1 + Math.floor(Math.random() * 5000)), 9);
for (let t = 0; t < 5; t++) cmp('random6-' + t, randBytes(1 + Math.floor(Math.random() * 5000)), 6);
for (let t = 0; t < 5; t++) cmp('random1-' + t, randBytes(1 + Math.floor(Math.random() * 5000)), 1);
// 2. 全零/可压缩数据（触发长距离匹配与 stored 块边界）
cmp('zeros', new Uint8Array(20000), 9);
cmp('zeros-low', new Uint8Array(20000), 0); // level 0 => stored blocks
// 3. 文本型数据（EPUB XHTML 典型内容）
const html = Buffer.from('<html><body><h1>章节 一</h1><p>藏宝侠 EPUB 测试段落。'.repeat(400), 'utf8');
cmp('html', html, 9);
// 4. 距离边界：刚好 32768 距离回溯
const big = randBytes(70000);
cmp('big70k', big, 9);
console.log('pass=' + pass, 'fail=' + fail);

// 5. openZip 测试：用 archiver 不可用，改用 zlib+手工构造一个最小 ZIP（store+deflate 各一文件）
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
    const crc = zlib.crc32 ? zlib.crc32(content) : require('buffer').crc32 ? 0 : crc32(content);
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
function crc32(buf) {
  let c, table = crc32.t || (crc32.t = (function () { const t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })());
  c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
const zip = mkZip([
  { name: 'mimetype', content: 'application/epub+zip', deflate: false },
  { name: 'META-INF/container.xml', content: '<?xml version="1.0"?><container><rootfiles><rootfile full-path="OEBPS/content.opf"/></rootfiles></container>', deflate: true },
  { name: '中文 测试.txt', content: '你好，世界。'.repeat(50), deflate: true }
]);
const z = zr.openZip(zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength));
console.log('zip entries:', z.entries.map(e => e.name + ':' + e.size).join(' | '));
console.log('mimetype ok:', z.file('mimetype') === 'application/epub+zip');
console.log('container ok:', /content\.opf/.test(z.file('META-INF/container.xml') || ''));
console.log('utf8name ok:', (z.file('中文 测试.txt') || '').indexOf('你好，世界。') === 0);
