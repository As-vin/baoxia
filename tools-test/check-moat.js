// 五问体检：按代码实际用到的能力，给 data/tools.js 的每个入口打四类标签，
// 再把统计结果与《开发设计规范》1.1 里写下的数字对齐。
// 为什么要脚本化：规范里那句「留存来自沉淀，不来自覆盖」一旦数字漂了就变成口号，
// 跑一次就能知道哪些工具其实是零沉淀的纯清单。跑法：node tools-test/check-moat.js
const fs = require('fs');
const path = require('path');
const tools = require('../data/tools');

let errs = 0;
function ok(cond, msg) { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) errs++; }

// 一个工具的页内 js + 同目录其余 js 一起看（引擎常拆在同目录的 -spec / -data 文件里）
// 多页工具（一个入口背后好几页）只看入口页会把它误判成「一条不占的纯清单」，
// 所以在这里把该入口真正会走到的页与包内引擎一并列入扫描；只增不改既有单页工具的口径。
const EXTRA_DIRS = {
  'class-plan': ['pkg-teach/pages/plan-setup', 'pkg-teach/pages/plan-board', 'pkg-teach/pages/plan-students', 'pkg-teach/utils']
};
function pageSource(t) {
  const dir = path.dirname(t.path);
  const dirs = [dir].concat(EXTRA_DIRS[t.id] || []);
  let src = '';
  dirs.forEach((d) => {
    try {
      fs.readdirSync(d).filter((f) => f.endsWith('.js')).forEach((f) => { src += fs.readFileSync(path.join(d, f), 'utf8'); });
    } catch (e) { /* 目录不存在的条目由 check-batch 负责报错 */ }
  });
  return src;
}
// 口径要窄：收藏按钮每个页面都有，不能算「沉淀本机」；查画布节点也不算「用设备」。
// 只抓真正产生用户数据 / 需要硬件的那几个 API。「出成品」包括存相册、生成图、写文件与发文件。
const PROBE = {
  persist: /getToolCache|setToolCache/,
  file: /chooseMessageFile|readFile/,
  output: /canvasToTempFilePath|saveImageToPhotosAlbum|shareFileMessage|openDocument/,
  device: /wx\.scanCode|wx\.addPhone(?:Repeat)?Calendar|wx\.choose(?:Media|Image)|makePhoneCall|vibrateShort|setKeepScreenOn|wx\.(?:createCameraContext|getRecorderManager)/
};
const rows = tools.map((t) => {
  const src = pageSource(t);
  const tags = Object.keys(PROBE).filter((k) => PROBE[k].test(src));
  return { id: t.id, name: t.name, tags };
});
const tally = { persist: 0, file: 0, output: 0, device: 0, none: 0 };
rows.forEach((r) => {
  Object.keys(PROBE).forEach((k) => { if (r.tags.indexOf(k) >= 0) tally[k]++; });
  if (!r.tags.length) tally.none++;
});
console.log('入口总数=' + rows.length + ' | 沉淀本机=' + tally.persist + ' | 吃文件=' + tally.file +
  ' | 出成品=' + tally.output + ' | 用设备=' + tally.device + ' | 一条不占=' + tally.none);
console.log('一条不占的入口: ' + rows.filter((r) => !r.tags.length).map((r) => r.id).join(', '));
Object.keys(PROBE).forEach((k) => {
  console.log('· ' + k + ': ' + rows.filter((r) => r.tags.indexOf(k) >= 0).map((r) => r.id).join(', '));
});

// 文档里的数字必须等于实测口径（写了旧数字不算通过，规范不能漂着写）
const specDoc = fs.readFileSync('开发设计规范.md', 'utf8');
const m = specDoc.match(/的 (\d+) 个入口中[\s\S]{0,160}?沉淀本机 (\d+) 个、吃文件 (\d+) 个、出成品（图或文件） (\d+) 个、用设备 API (\d+) 个，而\*\*一条都不占的纯静态清单 (\d+) 个/);
ok(!!m, '规范 1.1 里有可复算的五问口径');
if (m) {
  ok(Number(m[1]) === tools.length, '规范按当前 ' + tools.length + ' 个入口记账（文档写 ' + m[1] + '）');
  ok(Number(m[2]) === tally.persist, '规范「沉淀本机」=' + m[2] + ' 与实测一致（实测 ' + tally.persist + '）');
  ok(Number(m[3]) === tally.file, '规范「吃文件」=' + m[3] + ' 与实测一致（实测 ' + tally.file + '）');
  ok(Number(m[4]) === tally.output, '规范「出成品」=' + m[4] + ' 与实测一致（实测 ' + tally.output + '）');
  ok(Number(m[5]) === tally.device, '规范「用设备 API」=' + m[5] + ' 与实测一致（实测 ' + tally.device + '）');
  ok(Number(m[6]) === tally.none, '规范「一条不占」=' + m[6] + ' 与实测一致（实测 ' + tally.none + '）');
}
// 五问本体与三档名单都在文档里（缺一个就退化成「觉得有用就做」）
ok(/立项五问/.test(specDoc) && /A 档/.test(specDoc) && /B 档/.test(specDoc) && /C 档/.test(specDoc), '规范含五问 + A/B/C 三档');
ok(/停止扩充|不新增、不扩充/.test(specDoc), '规范写明 C 档停扩口径');
// 已下线的 lang-ref 不能再混在三档名单的「现有条目」里（名单要跟目录同步）
ok(!/lang-ref/.test(specDoc) || /lang-ref[^\n]{0,60}(已下线|已删)/.test(specDoc), 'C 档名单里的 lang-ref 已标注下线状态');

console.log(errs ? 'ERRORS: ' + errs : 'ALL CHECKS PASSED');
process.exit(errs ? 1 : 0);
