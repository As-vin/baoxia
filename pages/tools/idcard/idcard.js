// 身份证号模拟器：选择姓名/性别/城市/出生日期，生成 18 位格式合法的身份证号（含正确校验位）。
// 用途：项目开发、表单/接口测试时填充占位数据；生成的是“算法合法”号码，并非真实公民号段。
// 校验位遵循 GB 11643 的 ISO 7064 MOD 11-2；性别由顺序码末位奇偶决定（男奇女偶）。
const storage = require('../../../utils/storage');
const { REGIONS, SURNAMES, GIVEN } = require('./idcard-data');

const TOOL_ID = 'idcard';

// 前 17 位加权因子与校验码映射表（MOD 11-2）
const WEIGHTS = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
const CHECK_MAP = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2'];

function randInt(n) { return Math.floor(Math.random() * n); }
function pick(arr) { return arr[randInt(arr.length)]; }

// 依据前 17 位数字计算校验位（返回 '0'-'9' 或 'X'）
function checksum(body17) {
  let sum = 0;
  for (let i = 0; i < 17; i++) sum += parseInt(body17.charAt(i), 10) * WEIGHTS[i];
  return CHECK_MAP[sum % 11];
}

// 组装 18 位号码：地址码(6) + 出生日期(8) + 顺序码(3，末位奇偶=性别) + 校验位(1)
function buildId(addressCode, birthYMD, gender) {
  // 顺序码前两位随机，末位按性别取奇(男)或偶(女)
  const seqHead = String(randInt(100)).padStart(2, '0');
  const last = gender === 'M' ? (randInt(5) * 2 + 1) : (randInt(5) * 2);
  const body = addressCode + birthYMD + seqHead + String(last);
  return body + checksum(body);
}

// 反解号码：地址/出生日期/顺序码/性别/校验位/年龄
function parseId(id) {
  const addressCode = id.slice(0, 6);
  const birthText = id.slice(6, 10) + '-' + id.slice(10, 12) + '-' + id.slice(12, 14);
  const seq = id.slice(14, 17);
  const genderDigit = parseInt(id.charAt(16), 10);
  // 校验位比对，标出是否自洽
  const calc = checksum(id.slice(0, 17));
  const valid = calc === id.charAt(17).toUpperCase();
  // 按区划码在数据表中查城市名（找不到则仅显示区划码）
  let regionName = '';
  for (const p of REGIONS) {
    const hit = p.cities.find(c => c.code === addressCode);
    if (hit) { regionName = p.name + ' · ' + hit.name; break; }
  }
  const now = new Date();
  const by = parseInt(id.slice(6, 10), 10);
  let age = now.getFullYear() - by;
  const bd = new Date(parseInt(id.slice(6, 10), 10), parseInt(id.slice(10, 12), 10) - 1, parseInt(id.slice(12, 14), 10));
  if (now < new Date(now.getFullYear(), bd.getMonth(), bd.getDate())) age -= 1;
  return {
    addressCode, regionName, birthText, seq,
    gender: genderDigit % 2 === 1 ? '男' : '女',
    check: id.charAt(17), valid, age: age >= 0 ? age : '—'
  };
}

// 随机出生日期字符串 'YYYY-MM-DD'（年龄 10~70 岁之间）
function randBirthday() {
  const now = new Date();
  const year = now.getFullYear() - (10 + randInt(61));
  const month = 1 + randInt(12);
  const day = 1 + randInt(28); // 避免月末非法组合
  return year + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
}

Page({
  data: {
    isFavorite: false,
    name: '',
    gender: 'M',                        // M 男 / F 女
    birthday: '',                       // 'YYYY-MM-DD'
    // 城市选择：两列（省 / 市）级联
    regionRange: [REGIONS.map(p => p.name), REGIONS[0].cities.map(c => c.name)],
    regionIndex: [0, 0],
    regionText: REGIONS[0].name + ' · ' + REGIONS[0].cities[0].name,
    idNumber: '',
    parsed: null,
    copied: false
  },

  onLoad() {
    this.refreshFavorite();
    // 初始给一组默认值，进页面即可直接生成
    const p = REGIONS[0], c = p.cities[0];
    this.setData({ birthday: randBirthday() });
    this.generate({ addressCode: c.code });
  },
  onShow() { this.refreshFavorite(); },
  onUnload() { /* 模拟数据不持久化；仅保留收藏 */ },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  /* ---------- 表单交互 ---------- */

  onNameInput(e) { this.setData({ name: e.detail.value }); },
  setGender(e) { this.setData({ gender: e.currentTarget.dataset.g }); this.generate(); },
  onBirthChange(e) { this.setData({ birthday: e.detail.value }); this.generate(); },

  // 级列选择：第一列（省）变化时刷新第二列（市）选项并把市索引归 0
  onRegionColumnChange(e) {
    const { column, value } = e.detail;
    if (column === 0) {
      const cities = REGIONS[value].cities.map(c => c.name);
      this.setData({ regionRange: [this.data.regionRange[0], cities], regionIndex: [value, 0] });
    }
  },
  onRegionChange(e) {
    const [pi, ci] = e.detail.value;
    const p = REGIONS[pi], c = p.cities[ci];
    this.setData({ regionIndex: [pi, ci], regionText: p.name + ' · ' + c.name });
    this.generate({ addressCode: c.code });
  },

  /* ---------- 生成 / 随机 ---------- */

  // 依当前选择生成号码；override 可临时指定地址码（避免 setData 异步未更新时取旧值）
  generate(override) {
    const pi = this.data.regionIndex[0], ci = this.data.regionIndex[1];
    const addressCode = (override && override.addressCode) || REGIONS[pi].cities[ci].code;
    const ymd = (this.data.birthday || randBirthday()).replace(/-/g, '');
    const id = buildId(addressCode, ymd, this.data.gender);
    this.setData({ idNumber: id, parsed: parseId(id) });
  },

  // 随机生成：姓名/性别/城市/生日全部随机，再刷新号码
  randomAll() {
    const pi = randInt(REGIONS.length);
    const p = REGIONS[pi];
    const ci = randInt(p.cities.length);
    const c = p.cities[ci];
    const name = pick(SURNAMES) + pick(GIVEN) + (Math.random() < 0.5 ? pick(GIVEN) : '');
    const gender = Math.random() < 0.5 ? 'M' : 'F';
    const birthday = randBirthday();
    this.setData({
      name, gender, birthday,
      regionIndex: [pi, ci],
      regionText: p.name + ' · ' + c.name,
      regionRange: [this.data.regionRange[0], p.cities.map(x => x.name)]
    });
    this.generate({ addressCode: c.code });
    wx.showToast({ title: '已随机生成', icon: 'none' });
  },

  copyId() {
    if (!this.data.idNumber) { wx.showToast({ title: '请先生成', icon: 'none' }); return; }
    storage.copyAndFlash(this.data.idNumber, this, 'copied');
  }
});
