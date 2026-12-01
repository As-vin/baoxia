// 从根目录《这些年,微信流传的微笑话.epub》提取笑话：epub 解包 → 章节段落 → 按条目切分清洗。
// 用法：node tools-test/extract-jokes-epub.js dump [起始章 取多少条]  → 打印切分预览，人工确认规则
//       node tools-test/extract-jokes-epub.js stats                  → 打印总量/长度分布/疑似噪声
//       node tools-test/extract-jokes-epub.js write                  → 选 80 条重写 pkg-ref-life/pages/jokes/jokes-data.js
const fs = require('fs');
const path = require('path');
const { parseEpub } = require('../utils/epub-parser');

const EPUB = path.join(__dirname, '..', '这些年,微信流传的微笑话.epub');
const OUT = path.join(__dirname, '..', 'pages', 'tools', 'jokes', 'jokes-data.js');
const NL = String.fromCharCode(10);

function book() {
  const buf = fs.readFileSync(EPUB);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
  return parseEpub(ab);
}

// 所有章节段落拼成一个扁平序列（带章标题，便于识别「第 N 则」这类结构标记）
function paras() {
  const b = book();
  const rows = [];
  b.chapters.forEach(function (ch) {
    rows.push({ type: 'title', text: ch.label });
    ch.paras.forEach(function (p) { rows.push({ type: 'p', text: p.text, level: p.level }); });
  });
  return rows;
}

// 条目切分：多数排版为「一则一段」或「标题行 + 正文段」。规则：
// 1) 以「NN.」「第N则」「N」等序号开头的段落视为新条目起点；
// 2) 无序号时，空行/标题行分隔；同条目内的连续段落合并；
// 3) 过滤书名、目录、版权、章节大标题等噪声。
const NUM_HEAD = /^(\d{1,3})[.、)）]\s*/;
const ZE_HEAD = /^第\s*\d{1,4}\s*[则条篇]/;
const NOISE = /^(这些年|微信流传|微笑|版权|出版|作者|序|目录|Chapter|第\s*\d+\s*章)/;

function splitItems(rows) {
  const items = [];
  let cur = null;
  function flush() {
    if (!cur) return;
    const t = cur.join(NL).trim();
    cur = null;
    if (t.length >= 8 && !NOISE.test(t)) items.push(t);
  }
  rows.forEach(function (r) {
    if (r.type === 'title') { flush(); return; }
    const t = r.text.trim();
    if (!t) return;
    const isHead = NUM_HEAD.test(t) || ZE_HEAD.test(t);
    if (isHead) { flush(); cur = [t.replace(NUM_HEAD, '').replace(ZE_HEAD, '').trim() || t]; return; }
    if (cur === null) cur = [t];
    else cur.push(t);
  });
  flush();
  return items;
}

function stats() {
  const rows = paras();
  const items = splitItems(rows);
  const len = items.map(function (t) { return t.length; });
  const buckets = {};
  [50, 100, 200, 300, 500, 1000].forEach(function (b) { buckets[b] = 0; });
  len.forEach(function (n) {
    for (const b of [50, 100, 200, 300, 500, 1000]) { if (n <= b) { buckets[b]++; break; } }
  });
  console.log('paragraphs:', rows.length, 'items:', items.length);
  console.log('length buckets(<=50/100/200/300/500/1000):', JSON.stringify(buckets));
  console.log('max:', Math.max.apply(null, len), 'min:', Math.min.apply(null, len));
  const short = items.filter(function (t) { return t.length < 20; });
  console.log('too short(<20):', short.length, JSON.stringify(short.slice(0, 8)));
  const long = items.filter(function (t) { return t.length > 600; });
  console.log('too long(>600):', long.length);
  long.slice(0, 3).forEach(function (t) { console.log('  >', JSON.stringify(t.slice(0, 60))); });
  return items;
}

// 去编号行 + 压掉多余空行，得到正文
function cleanBody(t) {
  return t.split(NL).map(function (s) { return s.replace(NUM_HEAD, '').replace(ZE_HEAD, '').trim(); })
    .filter(function (s) { return s && !/^\d{1,3}[.、)）]?$/.test(s); })
    .join(NL).replace(/\s*\n\s*/g, NL).trim();
}

// 内容红线：低俗与政治/灾难相关直接丢弃（小程序审核友好）
const DIRTY = /妓|强奸|做爱|性爱|高潮|射精|避孕套|一夜情|约炮|三级片|乳房|阴道|阴茎|裸聊|卖淫|嫖|自慰|屎|尿|屁眼|肛|痰|经血|尸体|地震|灾难|死亡|癌|自杀|领导|书记|政府|党委|官员|税务|总理|人大|政协|人民大会堂|两会|裸|脱光|脱掉外衣|衣服全脱|坐我床|一丝不挂|内裤/;

function candidates() {
  return splitItems(paras()).map(cleanBody).filter(function (t) { return t.length >= 18; });
}

// 分类标签（一条可同时命中多个）：分配时按「稀有类优先」取位，避免某个页签空戒
const CAT_PAT = {
  homophone: /谐音|同音|名字|外号|真名|姓|叫.{1,4}[呀啊呢]/,
  cold: /冷|冰|雪|企鹅|冰箱|凉/,
  coder: /程序|代码|bug|Bug|电脑|手机|微信|QQ|短信|邮件|网站|WiFi|wifi|网络|键盘|鼠标|互联网|机器人|人工智能|朋友圈|微博|斗地主|游戏|面试|外卖/,
  campus: /老师|同学|考试|课堂|作业|学校|班主任|上课|宿舍|校长|寝室|军训|论文|毕业|课|同桌|班/,
  daily: /老婆|老公|妈妈|爸爸|儿子|女儿|夫妻|相亲|吃饭|上班|工资|老板|同事|丈母娘|媳妇|孩子|婚|饭|钱|车|超市/,
  classic: null
};
function tagsOf(text) {
  const out = [];
  ['homophone', 'cold', 'coder', 'campus', 'daily'].forEach(function (c) {
    if (CAT_PAT[c].test(text)) out.push(c);
  });
  if (text.length < 90 && /冷/.test(text) && out.indexOf('cold') < 0) out.push('cold');
  out.push('classic');
  return out;
}

function scan() {
  const list = candidates();
  const clean = list.filter(function (t) { return !DIRTY.test(t); });
  const byCat = {};
  clean.forEach(function (t) { tagsOf(t).forEach(function (c) { byCat[c] = (byCat[c] || 0) + 1; }); });
  console.log('raw:', list.length, 'after dirty filter:', clean.length, 'dropped:', list.length - clean.length);
  console.log('tagHits:', JSON.stringify(byCat));
  const lens = clean.map(function (t) { return t.length; });
  console.log('len min', Math.min.apply(null, lens), 'max', Math.max.apply(null, lens));
  console.log('<=60:', lens.filter(function (n) { return n <= 60; }).length, '61-140:', lens.filter(function (n) { return n > 60 && n <= 140; }).length, '141-260:', lens.filter(function (n) { return n > 140 && n <= 260; }).length, '>260:', lens.filter(function (n) { return n > 260; }).length);
  console.log('multi-line items:', clean.filter(function (t) { return t.indexOf(NL) >= 0; }).length);
  console.log('dup title check:', (function () { const s = {}; let d = 0; clean.forEach(function (t) { const k = t.slice(0, 24); if (s[k]) d++; s[k] = 1; }); return d; })());
  return clean;
}

function dump(from, count) {
  const items = candidates();
  console.log('items:', items.length);
  items.slice(from, from + count).forEach(function (t, i) {
    console.log('---- item ' + (from + i) + ' len ' + t.length + ' tags ' + tagsOf(t).join('/'));
    console.log(t);
  });
}

function dumpDirty(from, count) {
  const list = candidates().filter(function (t) { return DIRTY.test(t); });
  console.log('dirty items:', list.length);
  list.slice(from, from + count).forEach(function (t, i) {
    console.log('---- dirty ' + (from + i) + ' len ' + t.length + ' hit ' + JSON.stringify((DIRTY.exec(t) || [])[0]));
    console.log(t.slice(0, 160));
  });
}

const CATS = [
  { id: 'classic', name: '经典', quota: 22 },
  { id: 'campus', name: '校园', quota: 16 },
  { id: 'daily', name: '生活', quota: 16 },
  { id: 'coder', name: '程序与网络', quota: 12 },
  { id: 'homophone', name: '谐音梗', quota: 8 },
  { id: 'cold', name: '冷笑话', quota: 6 }
];
const TARGET = CATS.reduce(function (s, c) { return s + c.quota; }, 0); // 80

// 选条打分：短小、有对白、带反转的最适合手机上阅读
const TURN = /结果|没想到|然后|于是|以为|他说|她说|顿时|瞬间|淡定|无语|石化|当场|反而/;
function score(t) {
  const n = t.length;
  let s = 0;
  if (n >= 40 && n <= 140) s += 3; else if (n <= 220) s += 2; else if (n <= 300) s += 1; else s -= 2;
  const lines = t.split(NL).length;
  s += Math.min(3, Math.max(0, lines - 1));
  if (lines > 10) s -= 2;
  let turns = 0;
  for (let i = 0; i < 6 && turns < 3; i++) { if (TURN.test(t.slice(i * 40, i * 40 + 40))) turns++; }
  s += turns;
  if (/[?？]/.test(t)) s += 1;
  if (/[{“"」].*[」”"]/.test(t)) s += 1;
  return s;
}

function write() {
  const clean = candidates().filter(function (t) { return !DIRTY.test(t) && t.length <= 320; });
  // 每条预先打分并记录它能归属的所有分类
  const pool = clean.map(function (t) { return { text: t, s: score(t), tags: tagsOf(t), taken: false }; });
  pool.sort(function (a, b) { return b.s - a.s || a.text.length - b.text.length; });
  const seen = {};
  const picked = [];
  // 取位顺序：先满足候选最少的稀有页签，再回填大盘，否则高分段子会被经典类先吃掉
  const PICK_ORDER = ['homophone', 'cold', 'coder', 'campus', 'daily', 'classic'];
  PICK_ORDER.forEach(function (cid) {
    const quota = (CATS.filter(function (c) { return c.id === cid; })[0] || {}).quota || 0;
    const name = (CATS.filter(function (c) { return c.id === cid; })[0] || {}).name || cid;
    let n = 0;
    for (let i = 0; i < pool.length && n < quota; i++) {
      const x = pool[i];
      if (x.taken || x.tags.indexOf(cid) < 0) continue;
      const key = x.text.slice(0, 20);
      if (seen[key]) continue;
      seen[key] = 1;
      x.taken = true;
      picked.push({ cat: cid, text: x.text });
      n++;
    }
    if (n < quota) console.log('!! 分类 ' + name + ' 候选只有 ' + n + '/' + quota);
  });
  // 仍不够目标数时，按高分补齐到经典类
  for (let i = 0; i < pool.length && picked.length < TARGET; i++) {
    const x = pool[i];
    if (x.taken) continue;
    const key = x.text.slice(0, 20);
    if (seen[key]) continue;
    seen[key] = 1;
    x.taken = true;
    picked.push({ cat: 'classic', text: x.text });
  }
  let seq = 0;
  const lines = [];
  lines.push('// 笑话大全内置笑话库：从根目录《这些年,微信流传的微笑话.epub》精选 80 条（tools-test/extract-jokes-epub.js write 生成），纯文本内置零网络请求。');
  lines.push('// 结构：categories 分类页签；jokes 每条 { id, cat, text }，id 前缀 j 与用户自定义的 u 前缀区分；text 里的换行就是对话分行。');
  lines.push('// 重新生成：node tools-test/extract-jokes-epub.js write');
  lines.push('module.exports = {');
  lines.push('  categories: ' + JSON.stringify(CATS.map(function (c) { return { id: c.id, name: c.name }; })) + ',');
  const arr = [];
  CATS.forEach(function (c) {
    const rows = picked.filter(function (p) { return p.cat === c.id; });
    arr.push('    // ---------- ' + c.name + '（' + rows.length + ' 条） ----------');
    rows.forEach(function (p) {
      seq++;
      arr.push('    { id: ' + JSON.stringify('j' + String(seq).padStart(3, '0')) + ', cat: ' + JSON.stringify(c.id) + ', text: ' + JSON.stringify(p.text) + ' },');
    });
  });
  arr[arr.length - 1] = arr[arr.length - 1].replace(/,$/, '');
  lines.push('  jokes: [');
  lines.push(arr.join(NL));
  lines.push('  ]');
  lines.push('};');
  fs.writeFileSync(OUT, lines.join(NL) + NL, 'utf8');
  console.log('written', 'total', seq);
  return seq;
}

const mode = process.argv[2];
if (mode === 'dump') dump(Number(process.argv[3] || 0), Number(process.argv[4] || 12));
else if (mode === 'dirty') dumpDirty(Number(process.argv[3] || 0), Number(process.argv[4] || 15));
else if (mode === 'write') write();
else scan();
