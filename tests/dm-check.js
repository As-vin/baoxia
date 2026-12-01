// 快速验证 diff-engine 与 markdown-parser 的行为正确性
const diff = require('../utils/diff-engine.js');
const md = require('../utils/markdown-parser.js');

let ok = true;
function assert(name, cond) { if (!cond) { ok = false; console.log('FAIL', name); } else { console.log('PASS', name); } }

// diff 行级
const d1 = diff.diffLines('a\nb\nc', 'a\nx\nc');
const s1 = diff.summarize(d1);
assert('line-diff same=2', s1.same === 2);
assert('line-diff del=1', s1.del === 1);
assert('line-diff add=1', s1.add === 1);
// 拼接还原：删除+相同应还原 A，增加+相同应还原 B
const recA = d1.filter(o => o.op !== 'add').map(o => o.text).join('\n');
assert('line reconstruct A', recA === 'a\nb\nc');

// diff 词级
const d2 = diff.diffWords('hello world', 'hello there');
assert('word-diff has add', d2.some(o => o.op === 'add'));
assert('word reconstruct A', d2.filter(o => o.op !== 'add').map(o => o.text).join('') === 'hello world');
assert('word reconstruct B', d2.filter(o => o.op !== 'del').map(o => o.text).join('') === 'hello there');

// markdown 解析
const nodes = md.render('# Title\n\npara**bold**text\n- item1\n- item2');
assert('md returns nodes', Array.isArray(nodes) && nodes.length > 0);
assert('md heading', nodes[0] && nodes[0].class.indexOf('md-h') >= 0);
assert('md list', nodes.some(n => n.class === 'md-ul'));
console.log(JSON.stringify(nodes, null, 0).slice(0, 300));

console.log(ok ? '\nALL DIFF/MD TESTS PASS' : '\nSOME TESTS FAILED');
