// 分组排班助手逻辑回归：桩接 Page 与 wx，在 node 里驱动分组与三种排班规则。
// 覆盖：均分分组、组数越界、随机打乱不丢不重、顺序轮转、随机抽班一轮不重复、
//       均衡补差不连值且最大差 ≤1、起始日期与跳过周末、换一批改变结果、复制内容含值班次数。
let errs = 0;
function ok(cond, msg) { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) errs++; }

const NL = String.fromCharCode(10);
let clip = '';
global.wx = {
  showToast() {}, setStorageSync() {}, getStorageSync() { return ''; },
  setClipboardData(o) { clip = o.data; if (o.success) o.success(); }
};
global.Page = function (cfg) { global.__pageCfg = cfg; };

require('../pages/tools/group-tool/group-tool');
const cfg = global.__pageCfg;
const p = Object.create(null);
Object.keys(cfg).forEach((k) => { p[k] = cfg[k]; });
p.data = JSON.parse(JSON.stringify(cfg.data || {}));
// setData 回调要跑：导出链路靠它等画布尺寸落地，不跑回调就跟不了真机路径
p.setData = function (patch, cb) { Object.keys(patch).forEach((k) => { p.data[k] = patch[k]; }); if (typeof cb === 'function') cb(); };

const NAMES = ['张三', '李四', '王五', '赵六', '钱七', '孙八', '周九', '吴十'];
// 统一入口：改参数 → 重算（等价真机输入即算）
function go(patch, tab) {
  Object.keys(patch || {}).forEach((k) => { p.data[k] = patch[k]; });
  if (tab && tab !== p.data.tab) p.setTab({ currentTarget: { dataset: { tab: tab } } });
  else p.run();
}
function daily() { return p.data.shift.map((r) => r.text.split('、')); }
function flat() { return daily().reduce((a, b) => a.concat(b), []); }

// ---------- 0. 名单分组 ----------
p.onLoad();
go({ names: NAMES.join(NL), groupMode: 'size', limit: '3' });
ok(p.data.tab === 'group' && p.data.groups.length === 3, '默认按每组上限 3 分成 3 组');
ok(p.data.groups.map((g) => g.members.length).join(',') === '3,3,2', '8 人分 3 组为 3/3/2，不留空组');
ok(p.data.groups[0].text === '张三、李四、王五', '顺序均分第一组取前三人');
ok(p.data.groupNote.indexOf('共 8 人分 3 组') >= 0 && p.data.groupNote.indexOf('每组 2~3 人') >= 0, '概览给出人数/组数/每组区间：' + p.data.groupNote);

go({ groupMode: 'count', groupCount: '4' });
ok(p.data.groups.length === 4 && p.data.groups.map((g) => g.members.length).join(',') === '2,2,2,2', '按组数 4 均分为 2/2/2/2');
go({ groupCount: '3' });
ok(p.data.groups.map((g) => g.members.length).join(',') === '3,3,2', '按组数 3 均分为 3/3/2');
go({ groupCount: '9' });
ok(p.data.groups.length === 0 && p.data.error.indexOf('组数不能大于人数') >= 0, '组数大于人数时报错');
go({ groupMode: 'size', limit: '0' });
ok(p.data.error === '每组上限需为正整数', '每组上限非正整数时报错');
go({ limit: '3', names: '' });
ok(p.data.error.indexOf('请填写名单') >= 0, '空名单时报错');

go({ names: NAMES.join(NL), groupMode: 'size', limit: '3', groupShuffle: true, seed: 8888 });
ok(p.data.groups.length === 3, '随机打乱后仍分 3 组');
ok(flatSort().join(',') === NAMES.slice().sort().join(','), '随机打乱不丢人、不重复');
function flatSort() { return p.data.groups.reduce((a, g) => a.concat(g.members), []).sort(); }
ok(p.data.groups[0].text !== '张三、李四、王五', '随机打乱确实改变了顺序');
const beforeShuffle = p.data.groups.map((g) => g.text).join('|');
p.reshuffle();
ok(p.data.groups.map((g) => g.text).join('|') !== beforeShuffle, '换一批会重新洗牌');

// ---------- 1. 顺序轮转 ----------
go({ tab: 'shift', rule: 'seq', perDay: '1', days: '7', startDate: '', skipWeekend: false, seed: 1 });
ok(p.data.shift.length === 7, '顺序轮转排 7 天得 7 行');
ok(daily().map((d) => d[0]).join('、') === '张三、李四、王五、赵六、钱七、孙八、周九', '严格按名单顺序轮转');
ok(p.data.hero.state === 'run' && p.data.hero.big === '均匀', '7 天 8 人判定为均匀：' + p.data.hero.label);
ok(p.data.duty.length === 8 && p.data.duty.filter((d) => d.name === '吴十')[0].n === 0, '没轮到的人次数记 0');

go({ perDay: '2', days: '4' });
ok(daily().map((d) => d.join(',')).join(' / ') === '张三,李四 / 王五,赵六 / 钱七,孙八 / 周九,吴十', '每天 2 人时按名单连续推进');
ok(p.data.duty.every((d) => d.n === 1), '8 班 8 人各 1 班');
go({ perDay: '2', days: '5' });
ok(p.data.hero.state === 'warn' && p.data.hero.big === '差 1 班' || p.data.hero.big === '均匀', '轮转跨轮时给出差距结论：' + p.data.hero.big);
go({ perDay: '9', days: '3' });
ok(p.data.error.indexOf('每天值班人数不能大于总人数') >= 0, '每天人数大于总人数时报错');
go({ perDay: '1', days: '400' });
ok(p.data.error.indexOf('366') >= 0, '超过 366 天时报错');

// ---------- 2. 随机抽班 ----------
go({ perDay: '1', days: '16', rule: 'random', seed: 1 });
ok(p.data.shift.length === 16, '随机抽班排 16 天');
ok(new Set(daily().slice(0, 8).map((d) => d[0])).size === 8, '第一个 8 天一轮内不重复');
ok(new Set(daily().slice(8, 16).map((d) => d[0])).size === 8, '第二个 8 天重新洗牌后仍一轮不重复');
go({ perDay: '3', days: '3' });
ok(daily().every((d) => d.length === 3), '每天 3 人时不因人少而缺位');
ok(flat().length === 9 && new Set(flat()).size <= 8, '9 人次全部落在名单内');
const seqSeed1 = daily().map((d) => d.join(',')).join('|');
go({ perDay: '3', days: '3', seed: 777 });
ok(daily().map((d) => d.join(',')).join('|') !== seqSeed1, '不同种子得到不同班表');

// ---------- 3. 均衡补差 ----------
go({ rule: 'balance', perDay: '1', days: '8', seed: 1 });
ok(p.data.duty.every((d) => d.n === 1), '8 天 8 人均衡后每人恰好 1 班');
ok(p.data.hero.big === '均匀' && p.data.hero.state === 'run', '均衡补差结论为均匀：' + p.data.hero.label);
go({ perDay: '1', days: '16' });
ok(p.data.duty.every((d) => d.n === 2), '16 天均衡后每人 2 班');
let repeat = 0;
daily().forEach((d, i) => { if (i > 0 && d[0] === daily()[i - 1][0]) repeat++; });
ok(repeat === 0, '均衡补差不安排昨天刚值过的人（连值次数=' + repeat + '）');
go({ perDay: '3', days: '6' });
ok(p.data.duty.map((d) => d.n).sort().join(',') === '2,2,2,2,2,2,3,3', '18 人次均衡分配为 2/2/…/3/3');
ok(Math.max.apply(null, p.data.duty.map((d) => d.n)) - Math.min.apply(null, p.data.duty.map((d) => d.n)) <= 1, '最大差距不超过 1 班');
ok(p.data.hero.state === 'run', '差距 ≤1 时结论仍为均匀');

// ---------- 4. 日期与周末 ----------
go({ rule: 'seq', perDay: '1', days: '5', startDate: '2026-11-02' });
ok(p.data.shift[0].title === '2026-11-02 周一', '选了起始日期后每行落到具体日期与周几：' + p.data.shift[0].title);
ok(p.data.shift[4].title === '2026-11-06 周五', '第 5 行为 11 月 6 日周五：' + p.data.shift[4].title);
go({ startDate: '2026-10-30', days: '3', skipWeekend: true });
ok(p.data.shift.length === 3, '跳过周末仍排满 3 天');
ok(p.data.shift.map((r) => r.title).join(' | ') === '2026-10-30 周五 | 2026-11-02 周一 | 2026-11-03 周二', '周六日被跳过：' + p.data.shift.map((r) => r.title).join(' / '));
p.clearDate();
ok(p.data.startDate === '' && p.data.shift[0].title === '第 1 天', '清除日期后回到第 N 天');

// ---------- 5. 复制 ----------
go({ startDate: '2026-11-02', days: '3', rule: 'seq' });
clip = '';
p.copyAll();
const lines = clip.split(NL);
ok(lines.length === 3 + 1 + 8, '排班复制含 3 行班表 + 分隔 + 8 人次数（实际 ' + lines.length + '）');
ok(lines[3].indexOf('值班次数') >= 0, '复制内容带值班次数小节');
ok(lines[4] === '张三 1 班', '次数行给出具体班数：' + lines[4]);
go({ tab: 'group' });
clip = '';
p.copyAll();
ok(clip.indexOf('值班次数') < 0 && clip.split(NL).length === p.data.groups.length, '分组复制只给分组结果');

// ---------- 6. 展示与入口 ----------
ok(typeof p.setGroupMode === 'function' && typeof p.setRule === 'function' && typeof p.toggleShuffle === 'function'
  && typeof p.toggleSkip === 'function' && typeof p.reshuffle === 'function' && typeof p.onDate === 'function'
  && typeof p.clearDate === 'function' && typeof p.copyAll === 'function', '新增交互方法齐全');

// ---------- 7. 存为图片：导出链路（真机上「点了没反应」与「画布未就绪」都出在这里） ----------
// 桩接一个可用的 canvas 2d：能测宽、能记录画上去的文字，转文件/写相册都可人为置失败；
// EXP.legacy 控制旧式 canvas-id 接口给不给得出，用来验「2d 节点拿不到」的机型能不能退路走通。
let loads = 0, hides = 0, toasts = [], albumPaths = [], tmpCalls = 0, modals = 0;
let tmpOpts = null, legacyCalls = 0, legacyDrawn = [];
const EXP = { node: null, qEmpty: false, tmp: 'ok', album: 'ok', legacy: true };
function makeCanvas() {
  const drawn = [];
  const ctx = {
    font: '', fillStyle: '', strokeStyle: '', lineWidth: 1, textBaseline: '', textAlign: '',
    setTransform() {}, fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
    measureText(t) { return { width: String(t).length * 10 }; },
    fillText(t) { drawn.push(String(t)); }
  };
  return { width: 0, height: 0, ctx: ctx, drawn: drawn, getContext: () => ctx };
}
global.wx.createSelectorQuery = function () {
  return {
    in() { return this; },
    select() { return this; },
    fields() { return this; },
    exec(cb) { setTimeout(() => cb(EXP.qEmpty ? [] : [{ node: EXP.node, width: 690, height: 700 }]), 0); }
  };
};
global.wx.createCanvasContext = function (id) {
  legacyCalls++;
  if (!EXP.legacy || id !== 'exportLegacy') return null;
  return {
    setFontSize() {}, setFillStyle() {}, setStrokeStyle() {}, setLineWidth() {},
    setTextAlign() {}, setTextBaseline() {},
    fillText(t) { legacyDrawn.push(String(t)); }, fillRect() {},
    beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
    measureText(t) { return { width: String(t).length * 10 }; },
    draw(reserve, done) { if (done) done(); }
  };
};
global.wx.getSystemInfoSync = () => ({ pixelRatio: 2 });
global.wx.showLoading = () => { loads++; };
global.wx.hideLoading = () => { hides++; };
global.wx.showToast = (o) => { toasts.push((o && o.title) || ''); };
global.wx.vibrateShort = () => {};
global.wx.showModal = (o) => { modals++; if (o && o.success) o.success({ confirm: false }); };
global.wx.openSetting = () => {};
global.wx.canvasToTempFilePath = (o) => {
  tmpCalls++; tmpOpts = o;
  setTimeout(() => {
    if (EXP.tmp === 'ok') o.success({ tempFilePath: '/tmp/shift.png' });
    else o.fail({ errMsg: 'canvasToTempFilePath:fail out of memory' });
  }, 0);
};
global.wx.saveImageToPhotosAlbum = (o) => {
  setTimeout(() => {
    if (EXP.album === 'ok') { albumPaths.push(o.filePath); o.success(); }
    else o.fail({ errMsg: EXP.album });
  }, 0);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function resetExp() {
  loads = 0; hides = 0; toasts = []; albumPaths = []; tmpCalls = 0; modals = 0;
  tmpOpts = null; legacyCalls = 0; legacyDrawn = [];
  EXP.qEmpty = false; EXP.tmp = 'ok'; EXP.album = 'ok'; EXP.legacy = true;
}

async function exportChecks() {
  go({ tab: 'shift', rule: 'seq', perDay: '1', days: '3' });
  // ① 正常链路：loading → 按 dpr 画布 → 转临时文件 → 写相册 → 成功 toast
  resetExp(); EXP.node = makeCanvas();
  p.saveImage();
  await wait(90);
  ok(loads === 1 && hides === 1, '存为图片：全程挂 loading 且结束时收起');
  ok(tmpCalls === 1 && albumPaths.length === 1, '存为图片：转文件 → 写相册链路走通');
  ok(EXP.node.width === 1380 && EXP.node.height > 0 && p.data.cvH > 0, '存为图片：画布按 dpr 放大且高度按内容实测（css ' + p.data.cvH + '）');
  ok(EXP.node.drawn.length > 5 && EXP.node.drawn.join('|').indexOf('张三') >= 0, '存为图片：名单真的画到了画布上（' + EXP.node.drawn.length + ' 段文字）');
  ok(toasts[toasts.length - 1] === '已保存到相册', '存为图片：成功给出明确提示');
  ok(p._exporting === false, '导出完成后解开连点保护');
  ok(p._exportTimer === 0, '存为图片：成功后清掉兜底计时（不会过十几秒凭空冒出超时提示）');
  // ② 转文件失败：原因要说出来，不能写相册、不能没反应
  resetExp(); EXP.node = makeCanvas(); EXP.tmp = 'fail';
  p.saveImage();
  await wait(90);
  ok(tmpCalls === 1 && albumPaths.length === 0 && hides === 1 && /生成图片失败/.test(toasts.join('|')), '转文件失败：收起 loading 并给带原因的提示');
  // ③ 相册权限被拒：走授权引导弹框
  resetExp(); EXP.node = makeCanvas(); EXP.album = 'saveImageToPhotosAlbum:fail auth deny';
  p.saveImage();
  await wait(90);
  ok(modals === 1 && albumPaths.length === 0 && hides === 1, '相册无权限：走「去设置」引导弹框而不是静默失败');
  // ④ 2d 节点查不到（真机上的「画布未就绪」）：重试几次后自己退到 canvas-id 旧接口，照样出一张图
  resetExp(); EXP.qEmpty = true; EXP.node = makeCanvas();
  p.saveImage();
  await wait(500);
  ok(tmpCalls === 1 && legacyCalls === 1 && tmpOpts && tmpOpts.canvasId === 'exportLegacy' && albumPaths.length === 1,
    '查不到 2d 节点：退到 canvas-id 旧接口仍然成图（tmp ' + tmpCalls + ' 次，退路 ' + legacyCalls + ' 次）');
  ok(legacyDrawn.join('|').indexOf('张三') >= 0, '退路链路也把名单画进了图里（' + legacyDrawn.length + ' 段文字）');
  ok(hides === 1 && p._exporting === false, '退路走完同样收起 loading、解开连点保护');
  // ⑤ 两条链路都拿不到画布：必须把原因说出来，不再只报「画布未就绪」就没下文
  resetExp(); EXP.qEmpty = true; EXP.legacy = false; EXP.node = makeCanvas();
  p.saveImage();
  await wait(500);
  ok(tmpCalls === 0 && hides === 1 && toasts.join('|').indexOf('画布不可用') >= 0, '2d 与旧接口都不可用：提示带原因的 toast（' + toasts.join('/') + '）');
  ok(p._exporting === false, '失败后解开连点保护（可以马上重试）');
  // ⑥ 无结果时不开工
  resetExp(); EXP.node = makeCanvas();
  go({ tab: 'group', names: '' });
  p.saveImage();
  await wait(20);
  ok(tmpCalls === 0 && loads === 0, '没结果时直接提示先生成结果（不启动导出）');
  go({ tab: 'group', names: NAMES.join(NL), groupMode: 'size', limit: '3' });
  p.onUnload();
}

exportChecks().then(() => {
  console.log(errs ? errs + ' CHECKS FAILED' : 'ALL CHECKS PASSED');
  process.exit(errs ? 1 : 0);
}).catch((e) => { console.log('HARNESS ERROR: ' + ((e && e.stack) || e)); process.exit(1); });
