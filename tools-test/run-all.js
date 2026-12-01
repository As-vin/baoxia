// 一次性跑完全部回归脚本，把结果写成 UTF-8 的 tools-test/last-run.txt。
// 为什么要有这个：PowerShell 重定向会把 node 的中文输出转码成乱码，逐个手跑既慢又看不清 FAIL；
// 这里用子进程按 utf8 捕获 stdout，只把 FAIL / 汇总行落到文件里，看一个文件就知道全套是否绿。
// 运行：node tools-test/run-all.js
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const dirs = ['tools-test', 'tests'];
// 只收「断言型」脚本：check-* / *-check.js；dump / extract 这类辅助工具不参与回归
function collect() {
  const list = [];
  dirs.forEach((d) => {
    const abs = path.join(root, d);
    if (!fs.existsSync(abs)) return;
    fs.readdirSync(abs).filter((f) => /\.js$/.test(f)).forEach((f) => {
      const base = f.replace(/\.js$/, '');
      const isCheck = /^(check|test)[-a-z0-9]*$/.test(base) || /-check$/.test(base);
      if (!isCheck || f === 'run-all.js') return;
      list.push(path.join(d, f));
    });
  });
  return list.sort();
}

const scripts = collect();
const lines = [];
let bad = 0;
let failFiles = [];
scripts.forEach((rel) => {
  let out = '';
  let code = 0;
  try {
    out = execFileSync(process.execPath, [path.join(root, rel)], { encoding: 'utf8', cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    out = (e && e.stdout ? String(e.stdout) : '') + (e && e.stderr ? '\n[stderr] ' + String(e.stderr).split('\n').slice(0, 6).join('\n') : '');
    code = (e && typeof e.status === 'number') ? e.status : 1;
  }
  const rows = String(out).split(/\r?\n/).filter(Boolean);
  const fails = rows.filter((r) => /^(FAIL|HARNESS ERROR|SyntaxError|TypeError)/.test(r));
  const total = rows.filter((r) => /^(PASS|FAIL)/.test(r)).length;
  bad += fails.length;
  if (fails.length || code !== 0) failFiles.push(rel);
  lines.push('===== ' + rel + ' | checks=' + total + ' | fails=' + fails.length + ' | exit=' + code);
  if (fails.length) lines.push.apply(lines, fails);
  lines.push(rows.length ? rows[rows.length - 1] : '(no output)');
  lines.push('');
});
lines.unshift('RUN ' + new Date().toISOString() + ' | scripts=' + scripts.length + ' | total FAIL=' + bad + ' | red files=' + (failFiles.join(', ') || 'none'));
fs.writeFileSync(path.join(__dirname, 'last-run.txt'), lines.join('\n'), 'utf8');
// 控制台只打 ASCII，避免终端转码看不清；明细看 last-run.txt
console.log('scripts=' + scripts.length + ' fails=' + bad + ' red=' + failFiles.length + (bad || failFiles.length ? ' -> see tools-test/last-run.txt' : ' -> ALL GREEN'));
process.exit(bad || failFiles.length ? 1 : 0);
