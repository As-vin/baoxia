// 临时验证脚本：对照 Node crypto 验证 crypto-hash.js，并单独打印推导常量前几项
const h = require('../utils/crypto-hash.js');
const c = require('crypto');
const cases = ['', 'abc', 'hello world', '你好藏宝侠',
  'The quick brown fox jumps over the lazy dog', 'a'.repeat(1000),
  'x'.repeat(55), 'y'.repeat(63), 'z'.repeat(64), 'w'.repeat(112)];
let ok = true;
cases.forEach(s => {
  ['md5', 'sha1', 'sha256'].forEach(a => {
    const mine = h[a](s);
    const std = c.createHash(a).update(s, 'utf8').digest('hex');
    if (mine !== std) { ok = false; console.log('FAIL', a, JSON.stringify(s.slice(0, 16)), 'len=' + s.length, '\n mine=' + mine, '\n std =' + std); }
  });
});
console.log(ok ? 'ALL HASH TESTS PASS' : 'HAS FAILURES');

// 推导常量与标准表对比
 const std = h.sha256Constants();
console.log('K[0..7] ', std.K.slice(0, 8).map(x => (x >>> 0).toString(16)).join(' '));
console.log('K[56..] ', std.K.slice(56).map(x => (x >>> 0).toString(16)).join(' '));
console.log('H       ', std.H.map(x => (x >>> 0).toString(16)).join(' '));
