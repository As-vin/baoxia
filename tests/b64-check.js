// Base64 纯函数往返验证：从 base64.js 抽取函数，对照 Node Buffer。
const src = require('fs').readFileSync('pages/tools/base64/base64.js', 'utf8');
// 截取从 B64_CHARS 到 fromUrlSafe 的纯函数片段
const start = src.indexOf('const B64_CHARS');
const end = src.indexOf('Page({');
eval(src.slice(start, end));

const tests = ['藏宝侠 Base64 demo', 'hello world', '', '😀 emoji test', '中文😀mix', 'a', 'ab', 'abc'];
let allOk = true;
for (const t of tests) {
  const enc = bytesToB64(utf8Bytes(t));
  const node = Buffer.from(t, 'utf8').toString('base64');
  const dec = bytesToUtf8(b64ToBytes(enc));
  const ok = enc === node && dec === t;
  if (!ok) allOk = false;
  console.log(JSON.stringify(t), 'enc==node:', enc === node, 'roundtrip:', dec === t);
}
// URL safe
const u = toUrlSafe(bytesToB64(utf8Bytes('ÿ¿'))) ;
console.log('urlSafe no +/ =:', !/[+/=]/.test(u));
console.log(allOk ? '\nALL B64 TESTS PASS' : '\nSOME B64 TESTS FAILED');
