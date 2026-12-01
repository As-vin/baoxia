// 全量页面 WXML 事件处理器与 JS 方法交叉校验（自动发现页面，无需维护清单）
const fs = require('fs');
const path = require('path');

function walk(dir, acc) {
  acc = acc || [];
  fs.readdirSync(dir).forEach((f) => {
    const fp = path.join(dir, f);
    if (fs.statSync(fp).isDirectory()) walk(fp, acc);
    else if (f.endsWith('.wxml')) acc.push(fp);
  });
  return acc;
}

// 动态绑定的处理器（值不是裸标识符）不参与校验
// 扫描目录 = 主包 pages/ + app.json 中已声明的分包 root，保证拆包后仍有覆盖
const app = JSON.parse(fs.readFileSync('app.json', 'utf8'));
const roots = ['pages'].concat((app.subPackages || []).map((s) => s.root).filter((r) => fs.existsSync(r)));
const pages = roots.reduce((acc, r) => walk(r, acc), []).map((f) => f.replace(/\\/g, '/').replace(/\.wxml$/, ''));
let errs = 0;
pages.forEach(function (p) {
  const wxml = p + '.wxml';
  const js = p + '.js';
  if (!fs.existsSync(js)) { console.log('NOJS', p); return; }
  const w = fs.readFileSync(wxml, 'utf8');
  const j = fs.readFileSync(js, 'utf8');
  const handlers = new Set();
  const re = /(?:bind:?|catch:?)(?:tap|input|confirm|change|scroll|scrolltolower|touchstart|touchend|blur|focus|submit|longpress|columnchange|load|error|message|getuserinfo|contact|share)="([A-Za-z0-9_]+)"/g;
  let m;
  while ((m = re.exec(w))) handlers.add(m[1]);
  handlers.forEach(function (h) {
    if (!new RegExp('\\b' + h + '\\s*[(:]').test(j)) { console.log('MISS', p, h); errs++; }
  });
});
console.log('pages checked:', pages.length, 'handler errors:', errs);
process.exit(errs ? 1 : 0);
