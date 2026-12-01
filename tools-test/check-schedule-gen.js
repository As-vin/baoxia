// 活动流程时间轴回归：重点校验「模板高亮与条目同进同退」与新的时段强度分布。
// 覆盖：模板直接切换（不再拦覆盖确认）、改过才问一次是否保存该模板、保存后下次载入带出修改、
//       旧裸数组缓存兼容、时段分桶与强度词、空档与时间回跳的结论态、条目不足两条不出图、
//       两 Tab 缓存互不污染、复制行数、时间用 picker 选。
let errs = 0;
function ok(cond, msg) { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) errs++; }

const NL = String.fromCharCode(10);
const MEM = {};
let clip = '';
let modalCalls = [];
global.__confirm = true;
global.wx = {
  showToast() {},
  setClipboardData(o) { clip = o.data; if (o.success) o.success(); },
  getStorageSync(k) { return MEM[k] === undefined ? '' : MEM[k]; },
  setStorageSync(k, v) { MEM[k] = v; },
  removeStorageSync(k) { delete MEM[k]; },
  showModal(o) { modalCalls.push(o.title); if (o.success) o.success({ confirm: global.__confirm }); }
};
global.Page = function (cfg) { global.__pageCfg = cfg; };

require('../pages/tools/schedule-gen/schedule-gen');
const CK = require('../config/app-config').storageKeys.toolCachePrefix + 'schedule-gen';
const cfg = global.__pageCfg;
const p = Object.create(null);
Object.keys(cfg).forEach((k) => { p[k] = cfg[k]; });
p.data = JSON.parse(JSON.stringify(cfg.data || {}));
p.setData = function (patch) {
  Object.keys(patch).forEach((k) => {
    // 支持 setData 的路径写法：rows[2].time
    const m = /^(\w+)\[(\d+)\]\.(\w+)$/.exec(k);
    if (m) { p.data[m[1]][parseInt(m[2], 10)][m[3]] = patch[k]; return; }
    p.data[k] = patch[k];
  });
};

function preset(name) { const x = p.data.presets.filter((i) => i[0] === name)[0]; return x ? x[1] : ''; }
function loadPreset(name) { p.loadPreset({ currentTarget: { dataset: { key: preset(name) } } }); }
function tab(name) { p.setTab({ currentTarget: { dataset: { tab: name } } }); }
function row(index, field, value) { p.onRow({ currentTarget: { dataset: { index, field } }, detail: { value } }); }
function hours() { return p.data.hours; }
function at(label) { return hours().filter((h) => h.label === label)[0]; }

// ---------- 0. 默认态与分布图 ----------
p.onLoad();
ok(p.data.tab === 'event' && p.data.currentPreset === 'wedding' && p.data.rows.length === 10, '默认活动流程 + 婚礼模板 10 条');
ok(hours().length === 9 && hours()[0].label === '08:00' && hours()[8].label === '16:00', '婚礼流程按小时分 9 桶（08:00–16:00）');
ok(at('09:00').n === 0 && at('15:00').n === 0, '婚礼 09 点与 15 点是空档');
ok(p.data.hero.big === '8 小时' && p.data.hero.state === 'warn', '跨度结论：' + p.data.hero.big + ' / ' + p.data.hero.state);
ok(p.data.hero.label === '共 10 项 · 最忙 12:00–12:59（2 项）', '最忙时段口径：' + p.data.hero.label);
ok(at('19:00') === undefined, '桶只在实际跨度范围内生成，不铺满全天');
ok(at('13:00').n === 2 && at('13:00').level === '中' && at('16:00').level === '松', '强度词按项数分档：2 项中、1 项松');

// ---------- 1. 模板切换与持久化（原 bug：高亮停在婚礼、时间轴却是生日） ----------
loadPreset('生日派对');
ok(p.data.currentPreset === 'birthday' && p.data.rows.length === 7, '载入生日派对后条目与高亮同时切换');
ok(hours().length === 4 && at('19:00').n === 3 && at('19:00').level === '挤', '生日 19:00 时段 3 项标为挤');
ok(p.data.hero.big === '3 小时' && p.data.hero.state === 'run', '生日流程跨度 3 小时：' + p.data.hero.label);
p.initTab('event');   // 等价于退出重进
ok(p.data.currentPreset === 'birthday' && p.data.rows[0].time === '17:30', '重进后模板与时间轴一致（不再回落到婚礼）');
MEM[CK] = { event: [{ time: '08:00', text: '旧结构裸数组' }], school: [] };
p.initTab('event');
ok(p.data.rows.length === 1 && p.data.currentPreset === 'wedding', '旧版裸数组缓存仍可读，高亮回落到默认模板');
p.save();
ok(MEM[CK].event && MEM[CK].event.rows && MEM[CK].event.preset === 'wedding', '写回的缓存升级为 {rows,preset} 结构');

// ---------- 2. 切模板直接生效，改过才问一次「是否保存」 ----------
modalCalls = [];
loadPreset('婚礼流程');
ok(p.data.rows.length === 10 && modalCalls.length === 0, '点已选中的模板且未改动 = 直接重置回模板，不弹确认');
row(0, 'text', '我自己改过的环节');
global.__confirm = false;
modalCalls = [];
loadPreset('会议议程');
ok(modalCalls.length === 1 && modalCalls[0].indexOf('保存模板修改') >= 0, '改过内容时切模板只问一次是否保存');
ok(p.data.currentPreset === 'meeting' && p.data.rows[0].text === '签到入场', '无论保不保存都直接切过去，不再拦在覆盖确认上');
ok(!MEM[CK].event.custom || !MEM[CK].event.custom.wedding, '选「不保存」则婚礼的改动不被记住');
row(0, 'time', '09:45');
global.__confirm = true;
modalCalls = [];
loadPreset('团建拓展');
ok(modalCalls.length === 1 && p.data.currentPreset === 'teambuilding', '再次改动后切模板同样先问一次再切');
ok(MEM[CK].event.custom && MEM[CK].event.custom.meeting && MEM[CK].event.custom.meeting[0].time === '09:45', '选「保存」把修改写进该模板的自定义内容');
modalCalls = [];
loadPreset('会议议程');
ok(modalCalls.length === 0 && p.data.rows[0].time === '09:45' && p.data.rows.length === 7, '切回已保存修改的模板：不再打扰，直接带出修改');
ok(p.data.rows.length === 7 && hours().length === 3, '会议议程 09–11 点共 3 桶');
ok(at('09:00').n === 3 && at('09:00').level === '挤' && at('11:00').n === 2, '签到/开场/汇报集中在 09 点，强度可分辨');

// ---------- 3. 两个 Tab 的缓存与结论 ----------
tab('school');
ok(p.data.tab === 'school' && p.data.currentPreset === 'school' && p.data.rows.length === 11, '作息 Tab 用自己的模板与缓存');
ok(MEM[CK].event.rows.length === 7 && MEM[CK].event.preset === 'meeting', '切 Tab 不动另一侧缓存');
row(0, 'text', '到校 / 早读');
ok(MEM[CK].school && MEM[CK].school.preset === 'school' && MEM[CK].school.rows.length === 11, '作息条目写入 school 命名空间');
ok(p.data.hero.state === 'warn' && p.data.busyNote.indexOf('空了 2 个整点') >= 0, '11 点与 13 点无安排 → 空档提示：' + p.data.busyNote);
ok(at('11:00').n === 0 && at('11:00').level === '空' && at('08:00').n === 2, '空档桶仍出现在图里并标为「空」');
row(0, 'time', '17:00');
ok(p.data.hero.state === 'late' && p.data.busyNote.indexOf('比上一行更早') >= 0, '时间回跳给出更醒目的结论态：' + p.data.busyNote);
row(0, 'time', '07:50');
ok(p.data.hero.state === 'warn', '改回后回到空档提示，不再报回跳');
tab('event');
ok(p.data.currentPreset === 'meeting' && p.data.rows[0].text === '签到入场', '切回活动 Tab 恢复会议议程，两条线互不干扰');

// ---------- 4. 条目不足与清空 ----------
modalCalls = [];
global.__confirm = true;
p.clearAllRows();
ok(p.data.rows.length === 0 && p.data.hero === null && hours().length === 0, '清空后不出分布图');
ok(p.data.busyNote.indexOf('填上时间') >= 0, '空表提示怎么开始：' + p.data.busyNote);
ok(MEM[CK].event.rows.length === 0, '清空结果被记住，重进不会被模板覆盖');
p.initTab('event');
ok(p.data.rows.length === 0, '重进仍是空表');
p.addRow();
row(0, 'time', '09:00'); row(0, 'text', '签到');
ok(p.data.busyNote.indexOf('至少两个带时间的条目') >= 0, '只有一条带时间时说明门槛');
p.addRow();
row(1, 'time', '8:5');
ok(hours().length === 0, '非法时间不进图（8:5 不视为 08:05）');
row(1, 'time', '08:05'); row(1, 'text', '布置');
ok(hours().length === 2 && hours()[0].label === '08:00' && at('09:00').n === 1, '08:05 与 09:00 分落两个小时桶');
ok(p.data.hero.big === '55 分' && p.data.hero.state === 'late', '跨度不足 1 小时只写分钟，首行时间更晚仍报回跳：' + p.data.hero.big);

// ---------- 5. 复制 ----------
clip = '';
p.copyText();
ok(clip.split(NL).length === 2 && clip.indexOf('09:00') === 0, '复制按行输出且保留原顺序：' + JSON.stringify(clip));
row(1, 'time', ''); row(1, 'text', '');
clip = '';
p.copyText();
ok(clip.split(NL).length === 1, '空条目不进复制结果');
clip = 'x';
p.clearAllRows();
p.copyText();
ok(clip === 'x', '空表复制不写剪贴板');

// ---------- 6. 展示层 ----------
const fs = require('fs');
const wxml = fs.readFileSync('pages/tools/schedule-gen/schedule-gen.wxml', 'utf8');
const src = fs.readFileSync('pages/tools/schedule-gen/schedule-gen.js', 'utf8');
ok(wxml.indexOf('时段强度分布') >= 0 && wxml.indexOf('hr-fill') >= 0, 'wxml 渲染分布柱');
ok(wxml.indexOf('hr-level') >= 0 && wxml.indexOf('{{busyNote}}') >= 0, '强度词与脚注都有落点');
ok(wxml.indexOf('hero-line') >= 0, '结论行复用全局 hero 骨架');
ok(wxml.indexOf('mode="time"') >= 0 && wxml.indexOf('bindchange="onRow"') >= 0, '时间改成 picker 选择，不再手动输入');
ok(wxml.indexOf('<input class="col-time') < 0, '时间列已没有手打 input');
ok(src.indexOf('当前列表已不是该模板的内容') < 0 && /guardDirty/.test(src) && /_custom/.test(src), '旧的「覆盖载入」确认已消失，只问是否保存修改');

console.log(errs ? errs + ' CHECKS FAILED' : 'ALL CHECKS PASSED');
process.exit(errs ? 1 : 0);
