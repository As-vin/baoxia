// 书签管理器接入四件套 + 全量注册校验
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');

let errors = 0;
const fail = m => { console.log('ERROR:', m); errors++; };
const ok = (c, m) => { if (!c) fail(m); };

// 1. 页面四件套存在且合法
const pageDir = 'pages/tools/bookmark-manager';
['js', 'wxml', 'wxss', 'json'].forEach(ext => {
  const f = path.join(root, pageDir, 'bookmark-manager.' + ext);
  if (!fs.existsSync(f)) return fail('missing file ' + ext);
  if (fs.statSync(f).size === 0) return fail('empty file ' + ext);
});
try { JSON.parse(read(pageDir + '/bookmark-manager.json')); } catch (e) { fail('json invalid: ' + e.message); }
try { new Function(read(pageDir + '/bookmark-manager.js').replace(/require\([^)]*\)/g, '{}')); } catch (e) { fail('js syntax: ' + e.message); }

// 2. app.json 注册
const app = JSON.parse(read('app.json'));
if (!app.pages.includes('pages/tools/bookmark-manager/bookmark-manager')) fail('app.json missing page');

// 3. data/tools.js 条目
const toolsSrc = read('data/tools.js');
if (!/id:\s*'bookmark-manager'/.test(toolsSrc)) fail('tools.js missing entry');

// 4. icon-config 图标：直接加载模块校验键存在（icon-config 已改为「分类色系 + ITEMS 表」生成，
//    不再是 'key': {...} 字面量，正则匹配源码会误报）
const icons = require('../config/icon-config');
if (!icons['bookmark-manager']) fail('icon-config missing bookmark-manager');

// 5. 主密码闸门：直接驱动页面逻辑，逐条验锁的语义与「账号密码管理」一致
//   只存 sha256(密码+盐) 摘要、退出页面就重新上锁、忘记密码只能连带书签重置
const hash = require('../utils/crypto-hash');
const SALT = '::baoxia-bookmark-manager';
const KEY = require('../config/app-config').storageKeys.toolCachePrefix + 'bookmark-manager';
const bmFile = path.join(root, pageDir, 'bookmark-manager.js');
const store = {};
let captured = null;
global.wx = {
  getStorageSync: k => store[k],
  setStorageSync: (k, v) => { store[k] = JSON.parse(JSON.stringify(v)); },
  removeStorageSync: k => { delete store[k]; },
  showToast() {}, showLoading() {}, hideLoading() {}, pageScrollTo() {}, navigateBack() {},
  setClipboardData(o) { if (o.success) o.success(); },
  showModal(o) { if (o.success) o.success({ confirm: true }); }
};
global.Page = cfg => { captured = cfg; };

// 每次重新加载页面模块，等价于「退出再进入」：data 与模块级状态都是全新的
function newPage() {
  delete require.cache[bmFile];
  captured = null;
  require(bmFile);
  const p = captured;
  p.setData = function (patch, cb) {
    Object.keys(patch).forEach(k => { p.data[k] = patch[k]; });
    if (cb) cb();
  };
  p.onLoad();
  return p;
}
const DIGEST = hash.sha256('1234' + SALT);
const BM_A = { url: 'https://a.com', title: 'Alpha', folder: 'work', addDate: 0, tags: '' };
const BM_B = { url: 'https://b.com', title: 'Beta', folder: 'play/tools', addDate: 0, tags: '' };

let p = newPage();
ok(p.data.locked === true, '锁：进入页面默认上锁');
ok(p.data.firstTime === true, '锁：没有主密码摘要时是首次设置态');
p.onPwdInput({ detail: { value: '123' } });
p.submitPwd();
ok(p.data.locked === true && p.data.pwdError === '主密码至少 4 位', '锁：少于 4 位拒绝并提示');
ok(!store[KEY], '锁：短密码被拒时不写缓存');
p.onPwdInput({ detail: { value: '1234' } });
p.submitPwd();
ok(p.data.locked === false && p.data.pwdError === '', '锁：设置成功后解锁进入');
ok(store[KEY] && store[KEY].pwdHash === DIGEST, '锁：落盘的是 sha256(密码+盐) 摘要');
ok(JSON.stringify(store[KEY] || {}).indexOf('1234') < 0, '锁：主密码原文绝不落盘');

p.mergeItems([BM_A, BM_A]);
p.rebuild();
ok(p.data.totalCount === 1, '导入：同 URL 去重后只算一条');
p.lock();
ok(p.data.locked === true && p.data.treeOpen === false, '锁：手动上锁同时收起目录抽屉');

p = newPage();
ok(p.data.locked === true && p.data.firstTime === false, '锁：退出再进仍需解锁，且不再走首次设置');
ok(p.data.totalCount === 1, '锁：锁着也保留了已导入书签（解锁后可见）');
p.onPwdInput({ detail: { value: '4321' } });
p.submitPwd();
ok(p.data.locked === true && p.data.pwdError === '主密码不正确', '锁：错误密码拒绝并提示');
p.onPwdInput({ detail: { value: '1234' } });
p.submitPwd();
ok(p.data.locked === false && p.data.pwdInput === '', '锁：正确密码解锁并清空输入框');
ok(p.mergeItems([BM_B]) === 1, '导入：解锁后可继续追加');
ok(store[KEY].pwdHash === DIGEST && store[KEY].items.length === 2, '导入：重新导入不洗掉主密码摘要');

p.clearAll();
ok(p._items.length === 0 && store[KEY].items.length === 0, '清空：本机书签全部删除');
ok(store[KEY].pwdHash === DIGEST, '清空：保留主密码，不会退回首次设置');
p = newPage();
ok(p.data.firstTime === false && p.data.locked === true, '清空：重新进入仍是「解锁」而非「设置」文案');

p.mergeItems([BM_A]);
p.rebuild();
p.resetVault();
ok(p.data.locked === true && p.data.firstTime === true, '重置：忘记主密码后回到首次设置并上锁');
ok(!store[KEY] && p._items.length === 0 && !p._hash, '重置：书签与摘要一并清空');

const bmWxml = read(pageDir + '/bookmark-manager.wxml');
const bmWxss = read(pageDir + '/bookmark-manager.wxss');
ok(bmWxml.indexOf('wx:if="{{locked}}"') >= 0, '模板：锁屏卡排在最前');
ok(bmWxml.indexOf('wx:if="{{locked}}"') < bmWxml.indexOf('wx:elif="{{!loaded}}"'), '模板：锁屏 → 未导入 → 列表三段链顺序正确');
ok(bmWxml.indexOf('wx:else') < bmWxml.indexOf('wx:for="{{cards}}"'), '模板：书签卡片位于列表分支内，未解锁不渲染');
['onPwdInput', 'submitPwd', 'resetVault', 'lock'].forEach(h => ok(bmWxml.indexOf(h) >= 0, '模板：锁相关事件 ' + h + ' 已接上'));
ok(/lock-card/.test(bmWxss), '样式：锁屏卡有专属样式');
ok(bmWxss.indexOf('.lock-card') < bmWxss.indexOf('.unlock-btn') && /\.reset-line/.test(bmWxss), '样式：解锁按钮与重置行样式齐备');

// 6. 引擎语法 + 工具总数
require('../utils/bookmark-parser');
const m = toolsSrc.match(/id: '[a-z0-9-]+'/g) || [];
console.log('tools declared:', m.length);
console.log('app.json pages:', app.pages.length);
console.log('errors:', errors);
process.exit(errors ? 1 : 0);
