// 常用文书生成回归：桩接 Page 与 wx，驱动「选文书 → 填字段 → 成文 → 要件」与抬头簿全流程。
// 覆盖：必填计数、示例填入、金额大写、催款语气分档与违约金、排版语义类、税号校验、两种复制形态、本地存取与清除。
let errs = 0;
function ok(cond, msg) { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) errs++; }

const NL = String.fromCharCode(10);
const MEM = {};
global.wx = {
  showToast() {}, showModal(o) { o && o.success && o.success({ confirm: true }); },
  setClipboardData(o) { MEM.__clip = o.data; o.success && o.success(); },
  getStorageSync(k) { return MEM[k] === undefined ? '' : MEM[k]; },
  setStorageSync(k, v) { MEM[k] = v; }, removeStorageSync(k) { delete MEM[k]; },
  env: { USER_DATA_PATH: '/tmp' }
};
global.Page = function (cfg) { global.__pageCfg = cfg; };

require('../pkg-doc/pages/doc-tpl/doc-tpl');
const cfg = global.__pageCfg;
const p = Object.create(null);
Object.keys(cfg).forEach((k) => { p[k] = cfg[k]; });
p.data = JSON.parse(JSON.stringify(cfg.data || {}));
p.setData = function (patch) { Object.keys(patch).forEach((k) => { p.data[k] = patch[k]; }); };
p.onLoad();

function setField(k, v) { p.onField({ currentTarget: { dataset: { k: k } }, detail: { value: v } }); }
function preview() { return p.data.out.preview; }
const LIB = require('../pkg-doc/pages/doc-tpl/doc-tpl-data');
const CK = require('../config/app-config').storageKeys.toolCachePrefix + 'doc-tpl';

// ---------- 1. 入口与必填计数 ----------
ok(p.data.doc && p.data.doc.name === '请假条', '默认选中第一类文书「' + (p.data.doc || {}).name + '」');
const reqLeave = LIB.docs[0].fields.filter((f) => f.r).length;
ok(p.data.out.hero.big === reqLeave && p.data.out.hero.state === 'late', '空表时结论给出「还差 ' + reqLeave + ' 项必填」（实际 ' + p.data.out.hero.big + '）');
ok(p.data.out.miss.length === reqLeave && p.data.out.miss.indexOf('请假事由') >= 0, '待填清单点名到具体字段（' + p.data.out.miss.join('、') + '）');
ok(preview().split(NL).length === LIB.docs[0].body.length, '正文行数与模板一致');
ok(preview().indexOf('＿＿＿＿') >= 0, '未填处以下划线占位，可直接打印手填');

// ---------- 2. 示例填入 ----------
p.fillExample();
ok(p.data.out.hero.big === '可直接提交' && p.data.out.hero.state === 'run', '填示例后结论翻转为「可直接提交」');
ok(preview().indexOf('＿＿＿＿') < 0, '示例填入后正文无残留占位');
ok(preview().indexOf('张三') >= 0 && preview().indexOf('王经理') >= 0, '字段值进入正文');
const rows = p.data.out.rows;
ok(rows[rows.length - 1].c === 'sign' && /申请日期/.test(rows[rows.length - 1].t), '落款日期行靠右排（class=' + rows[rows.length - 1].c + '）');
ok(rows.filter((r) => r.c === 'hang').length >= 1, '称呼行顶格（尊敬的…：）');
p.clearDoc();
ok(preview().indexOf('张三') < 0 && p.data.out.hero.state === 'late', '清空后回到待填状态');

// ---------- 3. 金额大写与催款语气 ----------
p.pickDoc({ currentTarget: { dataset: { id: 'demand' } } });
ok(p.data.activeCat === '金钱往来', '跨分类直达选中项会同步高亮分类（' + p.data.activeCat + '）');
setField('amount', '50000');
ok(/伍万/.test(preview()), '金额自动生成中文大写（' + (preview().match(/伍万[^，。]*/g) || [''])[0] + '）');
setField('late', '5');
ok(/友情提醒/.test(preview()), '逾期 5 天用友情提醒语气');
setField('late', '30');
ok(/正式函告/.test(preview()), '逾期 30 天升级为正式函告');
ok(/违约金约 450\.00 元/.test(p.data.out.note), '逾期 30 天按日万分之三估算违约金（' + p.data.out.note + '）');
setField('late', '95');
ok(/法务|诉讼/.test(preview()), '逾期 95 天进入法务/诉讼口径');
setField('amount', '5万');
ok(/金额格式有误/.test(preview()), '非法金额给出可读提示而不是空白');

// ---------- 4. 快捷选项 chip ----------
p.pickDoc({ currentTarget: { dataset: { id: 'leave' } } });
p.useChip({ currentTarget: { dataset: { k: 'kind', val: '病假' } } });
ok(preview().indexOf('病假') >= 0, '点快捷选项直接写入（假期类型=病假）');
p.useChip({ currentTarget: { dataset: { k: 'kind', val: '病假' } } });
ok(preview().indexOf('病假') < 0, '再点同一选项退回空值');

// ---------- 5. 抬头：税号校验与两种形态 ----------
p.setTab({ currentTarget: { dataset: { tab: 'invoice' } } });
const input = (k, v) => p.onInv({ currentTarget: { dataset: { k: k } }, detail: { value: v } });
ok(p.data.invHero.state === 'late' && p.data.invHero.big === '差 1 项', '空抬头时结论为「差 1 项」');
input('name', 'XX 科技有限公司');
ok(p.data.invHero.big === '差 1 项' && /纳税人识别号/.test(p.data.invHero.label), '有名称缺税号仍提示补税号');
input('tax', '91110000MA01AB2C3');
ok(/应为 18 位/.test(p.data.invHero.label), '税号 17 位时报位数不足（' + p.data.invHero.big + '）');
input('tax', '91110000MA01AB2C3D');
ok(p.data.invHero.big === '可开普票' && p.data.invHero.state === 'warn' && /缺专票所需 2 项/.test(p.data.invHero.label), '税号合法但缺地址/开户行 → 只能开普票');
input('addr', 'XX 市 XX 路 8 号 010-88886666');
input('bank', '工行 XX 支行 0200001209000012345');
ok(p.data.invHero.big === '专票信息齐' && p.data.invHero.state === 'run', '四项齐全 → 专票信息齐');
ok(p.data.invPreview.split(NL).length >= 4, '四行版按行展示（' + p.data.invPreview.split(NL).length + ' 行）');
p.setInvMode({ currentTarget: { dataset: { mode: 'line' } } });
ok(p.data.invPreview.indexOf(NL) < 0 && p.data.invPreview.indexOf('税号') >= 0, '一行版压成一段，适合微信直接发');
p.copyInvoice();
ok(MEM.__clip === p.data.invPreview, '复制按钮写入剪贴板');
input('name', '');
ok(p.data.invHero.big === '差 1 项', '清空名称后结论回到待补');

// ---------- 6. 抬头簿本地存取 ----------
input('name', 'XX 科技有限公司'); input('tax', '91110000MA01AB2C3D'); input('alias', '总公司');
p.saveInvoice();
ok(p.data.invoices.length === 1 && p.data.invoices[0].alias === '总公司', '存入抬头簿并按备注名显示');
ok(MEM[CK] && MEM[CK].invoices.length === 1, '已写入本地缓存（重启不丢）');
input('name', '另一家公司'); input('alias', '');
p.saveInvoice();
ok(p.data.invoices[0].alias === '另一家公司', '未填备注名时用名称兜底');
p.useInvoice({ currentTarget: { dataset: { id: p.data.invoices[1].id } } });
ok(p.data.inv.name === 'XX 科技有限公司' && p.data.inv.alias === '总公司', '点列表项载入对应抬头');
p.copyOne({ currentTarget: { dataset: { id: p.data.invoices[1].id } } });
ok(MEM.__clip.indexOf('XX 科技有限公司') >= 0 && p.data.invMode === 'line', '列表内直接复制不改变当前形态');
p.delInvoice({ currentTarget: { dataset: { id: p.data.invoices[0].id } } });
ok(p.data.invoices.length === 1, '删除单条');
p.clearInvAll();
ok(p.data.invoices.length === 0 && p.data.inv.name === '' && MEM[CK].invoices.length === 0, '一键清除同时清掉输入与缓存');

// ---------- 7. 旧缓存兼容与分享 ----------
MEM[CK] = { invoices: [{ id: 'old1', name: '老数据公司', tax: 'X', addr: '', bank: '' }] };
p.loadInvoices();
ok(p.data.invoices.length === 1 && p.data.invoices[0].alias === '老数据公司' && p.data.invoices[0].type === 'company', '旧结构缓存可读（备注名与类型有兜底）');
const share = p.onShareAppMessage();
ok(share.path === '/pkg-doc/pages/doc-tpl/doc-tpl' && share.title.indexOf('藏宝侠') >= 0, '分享卡片指向分包页面（' + share.title + '）');

console.log(errs ? 'DOC-TPL FAILED: ' + errs : 'ALL CHECKS PASSED');
process.exit(errs ? 1 : 0);
