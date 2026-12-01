// 全量语法与结构校验：所有页面 js（含分包）可解析、app.json/页面 json 合法、wxml 标签配平
const fs = require('fs');
const path = require('path');
const vm = require('vm');

let errs = 0;
function fail(msg) { console.log('FAIL ' + msg); errs++; }

function walk(dir, acc) {
  acc = acc || [];
  fs.readdirSync(dir).forEach((f) => {
    const fp = path.join(dir, f);
    if (fs.statSync(fp).isDirectory()) {
      if (f !== 'node_modules' && f !== '.git') walk(fp, acc);
    } else acc.push(fp);
  });
  return acc;
}

// 分包目录同样纳入校验：从 app.json 的 subPackages 读取 root，避免拆包后漏检
const subRoots = (JSON.parse(fs.readFileSync('app.json', 'utf8')).subPackages || [])
  .map((s) => s.root)
  .filter((r) => fs.existsSync(r));

const files = walk('pages').concat(walk('components'), ['app.js'], walk('utils'), walk('data'), walk('config'));
subRoots.forEach((r) => walk(r, files));
files.filter((f) => f.endsWith('.js')).forEach((f) => {
  try { new vm.Script(fs.readFileSync(f, 'utf8'), { filename: f }); }
  catch (e) { fail('JS 语法 ' + f + ' :: ' + e.message); }
});

files.filter((f) => f.endsWith('.json')).concat(['app.json']).forEach((f) => {
  try { JSON.parse(fs.readFileSync(f, 'utf8')); }
  catch (e) { fail('JSON 解析 ' + f + ' :: ' + e.message); }
});

// wxml 标签配平（仅统计 view/text/block/scroll-view/button/picker/input/textarea/web-view/tool-icon）
const TAGS = ['view', 'text', 'block', 'scroll-view', 'button', 'picker', 'input', 'textarea', 'image', 'web-view', 'tool-icon', 'swiper', 'swiper-item'];
files.filter((f) => f.endsWith('.wxml')).forEach((f) => {
  const s = fs.readFileSync(f, 'utf8');
  TAGS.forEach((t) => {
    const open = (s.match(new RegExp('<' + t + '(\\s|>)', 'g')) || []).length;
    const close = (s.match(new RegExp('</' + t + '>', 'g')) || []).length;
    const selfClose = (s.match(new RegExp('<' + t + '\\s[^<>]*\\/>', 'g')) || []).length;
    if (open - selfClose !== close) fail('标签配平 ' + f + ' <' + t + '> open=' + (open - selfClose) + ' close=' + close);
  });
});

console.log(errs ? 'ERRORS: ' + errs : 'SYNTAX/WXML OK');
process.exit(errs ? 1 : 0);
