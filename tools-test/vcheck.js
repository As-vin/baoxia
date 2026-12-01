// 通用落盘验证：node tools-test/vcheck.js <file> <substr1> [substr2...]
const fs = require('fs');
const [file, ...subs] = process.argv.slice(2);
const s = fs.readFileSync(file, 'utf8');
subs.forEach(sub => console.log(sub, '=>', s.includes(sub)));
console.log('bytes =>', fs.statSync(file).size);
