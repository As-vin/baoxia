// 批量核验引擎：把「一条一条问 AI 太慢、粘给 AI 会算错」的号码/代码类数据，用固定算法逐条判定。
// 全部是格式 + 校验位级判定（国标权重与模运算），不靠网络、不靠码库；属于确定性算法工具（规范 1.1 第 4 问）。
// 每条输出三态：ok 合规 / warn 能用但得人眼看一眼 / bad 不合规（msg 说清第几位为什么不对）。
// 诚实边界写在各 kind 的 scope 里：归属地、发卡行 BIN、车牌号段这些需要官方大表的只做格式，不断言业务有效。

const PROVINCES = '11 12 13 14 15 21 22 23 31 32 33 34 35 36 37 41 42 43 44 45 46 50 51 52 53 54 61 62 63 64 65 71 81 82'.split(' ');
const ID_W = [7, 9, 10, 5, 8, 4, 2, 1, 6, 3, 7, 9, 10, 5, 8, 4, 2];
const ID_C = ['1', '0', 'X', '9', '8', '7', '6', '5', '4', '3', '2'];   // sum % 11 → 校验位
// GB 32100-2015：字符集 31 个（A-Z 去掉 I O Z S V），权重 12 位循环模 31
const USCC_CHARS = '0123456789ABCDEFGHJKLMNPQRTUWXY';
const USCC_W = [1, 3, 9, 27, 19, 26, 16, 17, 20, 29, 25, 13, 8, 24, 10, 30, 28];
// GB/T 11714 组织机构代码：8 位本体 + 1 位校验，模 11，10 用 X 表示
const ORG_CHARS = USCC_CHARS;
const ORG_W = [3, 7, 9, 10, 5, 8, 4, 2];
const PLATE_PROV = '京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼使领';
// 运营商号段（三位前缀常见分配）：仅供参考，实际以工信部最新分配为准，因此只出提示不断错
const SEG_CARRIER = [
  { name: '移动', segs: '134 135 136 137 138 139 147 148 150 151 152 157 158 159 165 172 178 182 183 184 187 188 195 197 198'.split(' ') },
  { name: '联通', segs: '130 131 132 145 146 155 156 166 171 175 176 185 186 196'.split(' ') },
  { name: '电信', segs: '133 149 153 173 174 177 180 181 189 190 191 193 199'.split(' ') },
  { name: '广电', segs: '192'.split(' ') }
];
// 常见邮箱域名拼错→纠正（只收录错得多的写法，避免把正常域名改坏）
const DOMAIN_FIX = {
  gmial: 'gmail', gmai: 'gmail', gmaill: 'gmail', gnail: 'gmail', hotmial: 'hotmail', hotmall: 'hotmail',
  hotnail: 'hotmail', outlok: 'outlook', outloo: 'outlook', yhaoo: 'yahoo', yaho: 'yahoo',
  1633: '163', 1226: '126', qqo: 'qq', icloude: 'icloud', qry: 'qq'
};

const KINDS = [
  { id: 'idcard', name: '身份证号', unit: '个号码', example: '11010519750110003X',
    rule: 'GB 11643：18 位 + 校验位（MOD 11-2）、省级区划码、出生日期、顺序码奇偶定性别',
    scope: '校验位、区划、日期均为硬校验；出生年份与性别为推断，不做人事核验' },
  { id: 'phone', name: '手机号', unit: '个号码', example: '13800138000',
    rule: '11 位、1[3-9] 开头；自动剔去 +86 / 0086 / 空格 / 连字符',
    scope: '号段到运营商仅供归档参考（以工信部最新分配为准），不判号码在用与否' },
  { id: 'qq', name: 'QQ 号', unit: '个号码', example: '123456789',
    rule: '5–11 位纯数字且不以 0 开头；自动剔去 QQ: 前缀与空格',
    scope: '只做号段格式，不查账号是否在册、不查是否被封' },
  { id: 'credit', name: '银行卡号', unit: '个卡号', example: '6222021001111234560',
    rule: 'Luhn 模 10 校验 + 长度 12–19 + 卡组织前缀识别',
    scope: 'Luhn 能拦住抄错的一位数字；不校验卡是否真实存在（那需要发卡行 BIN 库）' },
  { id: 'uscc', name: '统一社会信用代码', unit: '个代码', example: '91110108MA01K6R877',
    rule: 'GB 32100-2015：18 位、31 字符集（不含 I O Z S V）、加权模 31 校验位',
    scope: '硬校验格式与校验位；不判企业是否在册（需工商库接口）' },
  { id: 'org', name: '组织机构代码', unit: '个代码', example: '12345678-8',
    rule: 'GB/T 11714：8 位本体 + 连字符 + 1 位校验（模 11，10 记 X）',
    scope: '已合并进统一社会信用代码，旧代码仍可校验格式' },
  { id: 'email', name: '邮箱地址', unit: '个地址', example: 'name@example.com',
    rule: '本地部分/域名/顶级域结构，另拦连续点、首尾点、域名非法字符',
    scope: '不发包、不验证收件人存在；常见域名拼错会给纠正建议' },
  { id: 'isbn', name: '书号 ISBN', unit: '个书号', example: '978-7-115-54539-8',
    rule: 'ISBN-10（模 11，校验位可为 X）与 ISBN-13（权重 1/3 模 10）自动识别',
    scope: '只校验校验位与前缀 978/979；不查书名' },
  { id: 'net', name: '网络地址', unit: '条地址', example: '192.168.1.1 / AC:2B:6E:0F:1D:3C / 2001:db8::1',
    rule: '自动判别 IPv4（四段 0–255）、MAC（六组十六进制，兼容 - 与三点式）、IPv6（含 :: 缩写与内嵌 IPv4）',
    scope: 'IPv4 不判能否路由，MAC 不查 OUI 厂商，IPv6 只验缩写合法性' },
  { id: 'postcode', name: '邮政编码', unit: '个邮编', example: '100000 / 050000',
    rule: '6 位纯数字；首位 0–8 对应国内邮区（河北山西内蒙古以 0 开头），9 与字母不合法',
    scope: '只做位数与号段格式，不校验具体投递局是否存在' },
  { id: 'plate', name: '车牌号', unit: '个车牌', example: '京A12345 / 京AD12345',
    rule: '省份简称 + 发牌机关字母（不含 I O）+ 5 位普通号或 6 位新能源号（D/F 打头或收尾）',
    scope: '格式级校验，不含 GA 36 校验位与号牌发放库，不判车牌是否在用' },
  { id: 'imei', name: '手机 IMEI', unit: '个串号', example: '356938035643809',
    rule: '15 位 + Luhn 模 10 校验位；自动剔去 IMEI: 前缀与空格',
    scope: '16 位为 IMEISV（含软件版本）只作提示；不查是否串号、不查进网许可' },
  { id: 'vin', name: '车架号 VIN', unit: '个车架', example: 'LSVAM418322012345',
    rule: '固定 17 位（不含 I O Q）+ 第 9 位 ISO 3779 加权模 11 校验位 + 第 10 位年份码 + WMI 产地',
    scope: '校验位不符只标「待核」不判错：部分国产车型出厂未写校验位；不查是否盗抢车' },
  { id: 'url', name: '网址链接', unit: '条链接', example: 'https://example.com/a?b=1',
    rule: '协议/主机/端口/路径结构逐级校验，域名标签规则与邮箱共用；缺前缀时自动补 https://',
    scope: '不发请求，不判是否 404、是否有跳转或被封' },
  { id: 'coord', name: '经纬度坐标', unit: '组坐标', example: '39.908722, 116.397470',
    rule: '纬度 ±90 / 经度 ±180 硬边界，支持度分秒与南纬西经写法，并判是否落在中国境内',
    scope: '不区分 WGS84 / GCJ-02 / BD-09 坐标系，偏差 50–500 米需自行确认来源' }
];

function findKind(id) { for (let i = 0; i < KINDS.length; i++) { if (KINDS[i].id === id) return KINDS[i]; } return null; }

// 全角→半角（中文输入法下粘进来的数据常见），并把各种分隔符当作拆行依据
function halfWidth(s) {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c === 0x3000) out += ' ';
    else if (c >= 0xFF10 && c <= 0xFF19) out += String.fromCharCode(c - 0xFF10 + 48);
    else if (c >= 0xFF21 && c <= 0xFF5A) out += String.fromCharCode(c - 0xFF21 + 65);
    else if (c >= 0xFF41 && c <= 0xFF7A) out += String.fromCharCode(c - 0xFF41 + 97);
    else out += s.charAt(i);
  }
  return out;
}

// 输入拆分：换行、逗号、分号、顿号、制表均为分隔符（各类号码自身都不含这些字符，所以能直接切）。
// mode='line' 供经纬度这类「一格内是一组数据」的类别使用：只按行/分号/制表切，逗号留给组内解析。
function splitInput(text, mode) {
  const re = mode === 'line' ? /[\n\r;；\t]+/ : /[\n\r,，;；\t]+/;
  return String(text || '').split(re).map((s) => s.trim()).filter(Boolean);
}

function luhnOk(digits) {
  let sum = 0, alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48;
    if (n < 0 || n > 9) return false;
    if (alt) { n *= 2; if (n > 9) n -= 9; }
    sum += n; alt = !alt;
  }
  return sum % 10 === 0;
}

// 身份证校验位：前 17 位加权模 11 查表
function idCheckCode(first17) {
  let sum = 0;
  for (let i = 0; i < 17; i++) sum += (first17.charCodeAt(i) - 48) * ID_W[i];
  return ID_C[sum % 11];
}

// 15 位旧证转 18 位：年份补 19 世纪位，末尾重算校验位
function id15to18(v15) { return v15.slice(0, 6) + '19' + v15.slice(6) + idCheckCode(v15.slice(0, 6) + '19' + v15.slice(6)); }

function validDate(yyyymmdd) {
  const y = +yyyymmdd.slice(0, 4), m = +yyyymmdd.slice(4, 6), d = +yyyymmdd.slice(6, 8);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return false;
  const now = new Date();
  if (y < 1900 || dt > now) return false;
  return (now.getFullYear() - y) < 130;
}

function usccCheck(code) {
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    const v = USCC_CHARS.indexOf(code.charAt(i));
    if (v < 0) return { ok: false, pos: i + 1, ch: code.charAt(i) };
    sum += v * USCC_W[i];
  }
  const tail = USCC_CHARS.indexOf(code.charAt(17));
  return { ok: (31 - (sum % 31)) % 31 === tail, expect: USCC_CHARS[(31 - (sum % 31)) % 31], got: code.charAt(17) };
}

function orgCheck(body, tail) {
  let sum = 0;
  for (let i = 0; i < 8; i++) {
    const v = ORG_CHARS.indexOf(body.charAt(i));
    if (v < 0) return { ok: false, pos: i + 1, ch: body.charAt(i) };
    sum += v * ORG_W[i];
  }
  const r = 11 - (sum % 11);
  const expect = r === 11 ? '0' : (r === 10 ? 'X' : String(r));
  return { ok: expect === tail, expect: expect, got: tail };
}

function isbn10(v) {
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += (v.charCodeAt(i) - 48) * (10 - i);
  const r = (11 - (sum % 11)) % 11;
  const expect = r === 10 ? 'X' : String(r);
  return { ok: expect === v.charAt(9), expect: expect, got: v.charAt(9) };
}
function isbn13(v) {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += (v.charCodeAt(i) - 48) * (i % 2 ? 3 : 1);
  const expect = String((10 - (sum % 10)) % 10);
  return { ok: expect === v.charAt(12), expect: expect, got: v.charAt(12) };
}

// 按 kind 剔去前后缀与排版噪声；返回送去判定的规整串（原始串由页面另行保留，便于回溯）
function normalize(kind, raw) {
  let s = halfWidth(String(raw == null ? '' : raw)).trim();
  switch (kind) {
    case 'idcard':
      return s.replace(/[\s-]/g, '').toUpperCase();
    case 'phone':
      return s.replace(/\D+/g, '').replace(/^(?:00)?86(?=1\d{10}$)/, '');
    case 'credit':
    case 'imei':
      return s.replace(/^\s*(?:imei|卡号|银行卡号?)\s*[:：]?\s*/i, '').replace(/[\s-]/g, '');
    case 'uscc':
      return s.replace(/\s+/g, '').toUpperCase();
    case 'org': {
      const t = s.replace(/[\s]/g, '').toUpperCase();
      return /^[0-9A-Z]{9}$/.test(t) ? t.slice(0, 8) + '-' + t.charAt(8) : t;
    }
    case 'email':
      return s.replace(/^mailto:/i, '').replace(/[\s'"，。、]/g, '');
    case 'isbn':
      return s.replace(/^\s*isbn(?:-1[03])?\s*[:：]?/i, '').replace(/[\s-]/g, '').toUpperCase();
    case 'net':
      return s.replace(/[\s]/g, '');
    case 'postcode':
      return s.replace(/[\s-]/g, '');
    case 'plate':
      return s.replace(/[\s.·*]/g, '').toUpperCase();
    case 'vin':
      return s.replace(/^\s*(?:vin|车架号?)\s*[:：]?\s*/i, '').replace(/[\s-]/g, '').toUpperCase();
    case 'url':
      return s.replace(/^\s*(?:网址|链接)\s*[:：]?\s*/i, '').replace(/[\s'"，。、<>]/g, '');
    case 'coord':
      return s.replace(/^\s*(?:坐标|经纬度)\s*[:：]?\s*/i, '');
    case 'qq':
      return s.replace(/^\s*(?:qq号?|号码?)\s*[:：]?\s*/i, '').replace(/[\s-]/g, '');
    default:
      return s;
  }
}

/* ================= 判定层：每类返回 { status, msg, hint, value? } ================= */
function good(hint) { return { status: 'ok', msg: '', hint: hint || '' }; }
function warn(msg, hint) { return { status: 'warn', msg: msg, hint: hint || '' }; }
function bad(msg, hint) { return { status: 'bad', msg: msg, hint: hint || '' }; }
function withValue(r, v) { r.value = v; return r; }
function digitErr(s, at) { return bad('第 ' + (at + 1) + ' 位「' + s.charAt(at) + '」不是数字'); }

// 由前 n-1 位反推 Luhn 校验位（与 luhnOk 同一套权重，仅把校验位自身置空）
function luhnDigit(body) {
  let sum = 0, alt = true;
  for (let i = body.length - 1; i >= 0; i--) {
    let n = body.charCodeAt(i) - 48;
    if (n < 0 || n > 9) return '?';
    if (alt) { n *= 2; if (n > 9) n -= 9; }
    sum += n; alt = !alt;
  }
  return String((10 - (sum % 10)) % 10);
}

const BRANDS = [
  { name: '银联', re: /^62/ },
  { name: 'Visa', re: /^4/ },
  { name: 'Mastercard', re: /^(5[1-5]|2[2-7])/ },
  { name: 'American Express', re: /^3[47]/ },
  { name: 'JCB', re: /^35/ },
  { name: 'Discover', re: /^(6011|64[4-9]|65)/ }
];
const DEPT = { '1': '机构编制', '5': '民政', '9': '工商', 'Y': '其他组织' };
const VIN_T = { A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8, J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9, S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9 };
const VIN_W = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];
const VIN_YEAR = 'ABCDEFGHJKLMNPRSTVWXY';        // 2010 起，年份码不含 I O Q U Z，30 年一轮
const WMI = { L: '中国', J: '日本', K: '韩国', S: '英国', W: '德国', Z: '意大利', V: '法国或西班牙', '1': '美国', '4': '美国', '5': '美国', '2': '巴西/加拿大等', '3': '墨西哥/加拿大等', '9': '澳洲/南非等' };
const CN_BOX = [73.5, 135.1, 18.0, 53.6];       // 中国陆地经纬度外包框（含南海诸岛陆域则偏大，此处取大陆范围）

function netScope(v) {
  const a = +v.split('.')[0], b = +v.split('.')[1];
  if (a === 10) return '私有地址（10/8）';
  if (a === 172 && b >= 16 && b <= 31) return '私有地址（172.16/12）';
  if (a === 192 && b === 168) return '私有地址（192.168/16）';
  if (a === 127) return '回环地址，不可对外分配';
  if (a === 169 && b === 254) return '链路本地（未拿到 DHCP）';
  if (a === 0) return '全零/默认路由，不是主机地址';
  if (a === 100 && b >= 64 && b <= 127) return '运营商级 NAT（100.64/10）';
  if (a >= 224 && a <= 239) return '组播地址';
  if (a >= 240) return '保留地址';
  return '公网单播';
}

function checkIdcard(v) {
  if (v.length === 15) {
    const p15 = v.search(/\D/);
    if (p15 >= 0) return digitErr(v, p15);
    if (PROVINCES.indexOf(v.slice(0, 2)) < 0) return bad('地区码 ' + v.slice(0, 2) + ' 不是省级区划');
    if (!validDate('19' + v.slice(6, 12))) return bad('出生日期 ' + v.slice(6, 12) + ' 不存在或超出合理范围');
    return warn('15 位为一代证号段，2011 年起全面停用', '升位后：' + id15to18(v));
  }
  if (v.length !== 18) return bad('长度 ' + v.length + '，身份证号应为 18 位（一代证 15 位）');
  const p = v.slice(0, 17).search(/\D/);
  if (p >= 0) return digitErr(v, p);
  if (!/^[0-9X]$/.test(v.charAt(17))) return bad('末位「' + v.charAt(17) + '」既不是数字也不是校验位 X');
  if (PROVINCES.indexOf(v.slice(0, 2)) < 0) return bad('前两位 ' + v.slice(0, 2) + ' 不是已分配的省级区划代码');
  if (!validDate(v.slice(6, 14))) return bad('出生日期 ' + v.slice(6, 14) + ' 不存在或超出合理范围');
  const expect = idCheckCode(v.slice(0, 17));
  if (expect !== v.charAt(17)) return bad('校验位应为 ' + expect + '，实为 ' + v.charAt(17), '末位由前 17 位加权模 11 得出，抄错一位就能查出');
  return good(idBirthHint(v));
}
function idBirthHint(v) {
  const y = +v.slice(6, 10), m = +v.slice(10, 12), d = +v.slice(12, 14);
  const now = new Date();
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age--;
  if (age < 0) age = 0;
  return y + '-' + v.slice(10, 12) + '-' + v.slice(12, 14) + ' 生 · ' + (+v.charAt(16) % 2 ? '男' : '女') + ' · ' + age + ' 岁';
}

function checkPhone(v) {
  const p = nonDigitAt(v);
  if (p >= 0) return digitErr(v, p);
  if (v.length !== 11) return bad('长度 ' + v.length + '，手机号应为 11 位' + (v.length > 11 ? '（多出来的往往是区号或备注）' : ''));
  if (v.charAt(0) !== '1') return bad('首位为 ' + v.charAt(0) + '，手机号应以 1 开头');
  if ('012'.indexOf(v.charAt(1)) >= 0) return bad('号段 ' + v.slice(0, 3) + ' 未分配（10/11/12 开头不存在移动号段）');
  const p3 = v.slice(0, 3);
  if (p3 === '170' || p3 === '171' || p3 === '162') return good('虚拟运营商号段 · ' + p3);
  for (let i = 0; i < SEG_CARRIER.length; i++) {
    if (SEG_CARRIER[i].segs.indexOf(p3) >= 0) return good(SEG_CARRIER[i].name + ' · ' + p3);
  }
  return warn('号段 ' + p3 + ' 不在常见分配表内', '可能是新指配号段或卫星/专网号段，需人工核对');
}
function nonDigitAt(s) { return s.search(/\D/); }

function checkCredit(v) {
  const p = nonDigitAt(v);
  if (p >= 0) return digitErr(v, p);
  if (v.length < 12 || v.length > 19) return bad('长度 ' + v.length + '，银行卡号一般为 12–19 位');
  if (!luhnOk(v)) return bad('Luhn 校验不通过，末位应为 ' + luhnDigit(v.slice(0, -1)) + '，实为 ' + v.charAt(v.length - 1), '相邻两位写反或漏一位最典型');
  let b = '';
  for (let i = 0; i < BRANDS.length; i++) { if (BRANDS[i].re.test(v)) { b = BRANDS[i].name; break; } }
  if (!b) return warn('前缀未匹配到已知卡组织', '行业卡/自有卡有可能，发卡行需人工核对');
  return good(b + ' · ' + v.length + ' 位');
}

function checkUscc(v) {
  if (v.length !== 18) return bad('长度 ' + v.length + '，统一社会信用代码固定 18 位');
  for (let i = 0; i < 18; i++) {
    if (USCC_CHARS.indexOf(v.charAt(i)) < 0) {
      return bad('第 ' + (i + 1) + ' 位「' + v.charAt(i) + '」不在字符集内', 'GB 32100 不含 I O Z S V，常见是把 0 读成 O 或 1 读成 I');
    }
  }
  const res = usccCheck(v);
  if (res.pos) return bad('第 ' + res.pos + ' 位「' + res.ch + '」非法');
  if (!res.ok) return bad('校验位应为 ' + res.expect + '，实为 ' + res.got);
  const dep = DEPT[v.charAt(0)];
  if (!dep) return warn('首位 ' + v.charAt(0) + ' 非常见登记管理部门代码（1 机构编制 / 5 民政 / 9 工商 / Y 其他）');
  if (PROVINCES.indexOf(v.slice(2, 4)) < 0) return warn('行政区划码 ' + v.slice(2, 4) + ' 不是省级区划', '军队与部分中央单位代码例外，需人眼确认');
  return good(dep + ' · 行政区划 ' + v.slice(2, 4));
}

function checkOrg(v) {
  if (v.length !== 10 || v.charAt(8) !== '-') return bad('应形如 12345678-9（8 位本体 + 连字符 + 1 位校验）');
  const body = v.slice(0, 8), tail = v.charAt(9);
  const r = orgCheck(body, tail);
  if (r.pos) return bad('本体第 ' + r.pos + ' 位「' + r.ch + '」不在字符集内');
  if (!r.ok) return bad('校验位应为 ' + r.expect + '，实为 ' + r.got);
  return good('本体 ' + body + ' · 该代码已并入统一社会信用代码');
}

// 域名标签规则：邮箱与网址共用，避免两处写法不一致
function checkHost(host) {
  if (!host) return bad('域名部分为空');
  const h = host.toLowerCase();
  if (h.charAt(0) === '.' || h.charAt(h.length - 1) === '.') return bad('域名首尾出现「.」');
  if (h.indexOf('..') >= 0) return bad('域名出现连续「.」');
  const p = h.search(/[^a-z0-9.-]/);
  if (p >= 0) return bad('域名第 ' + (p + 1) + ' 位「' + h.charAt(p) + '」为非法字符（下划线不被域名允许）');
  const labels = h.split('.');
  if (labels.length < 2) return bad('只有主机名没有顶级域，内网名称无法直接使用');
  for (let i = 0; i < labels.length; i++) {
    const s = labels[i];
    if (!s) return bad('域名出现空标签');
    if (/^-/.test(s) || /-$/.test(s)) return bad('标签 ' + s + ' 以连字符开头或结尾');
    if (s.length > 63) return bad('标签 ' + s + ' 超过 63 字符');
  }
  const tld = labels[labels.length - 1];
  if (/^\d+$/.test(tld)) return bad('顶级域 ' + tld + ' 为纯数字，不是合法 TLD');
  if (tld.length < 2) return bad('顶级域「' + tld + '」不足 2 位');
  return { ok: true, labels: labels, h: h };
}

function checkEmail(v) {
  if (v.indexOf('@') < 0) return bad('缺少 @ 符号');
  if (v.indexOf('@') !== v.lastIndexOf('@')) return bad('出现多个 @');
  const at = v.indexOf('@');
  const local = v.slice(0, at);
  if (!local) return bad('@ 前本地部分为空');
  if (local.charAt(0) === '.' || local.charAt(local.length - 1) === '.') return bad('本地部分首尾出现「.」');
  if (local.indexOf('..') >= 0) return bad('本地部分出现连续「.」');
  const lp = local.search(/[^A-Za-z0-9._%+-]/);
  if (lp >= 0) return bad('本地部分第 ' + (lp + 1) + ' 位「' + local.charAt(lp) + '」是不允许的字符');
  if (local.length > 64) return warn('本地部分 ' + local.length + ' 位，超过 64 位会被部分网关拒收');
  const host = checkHost(v.slice(at + 1));
  if (host.ok !== true) return host;
  const sld = host.labels.length > 2 ? host.labels[host.labels.length - 2] : host.labels[0];
  if (DOMAIN_FIX[sld]) return warn('域名 ' + host.h + ' 疑似拼错', '常见写法：' + local + '@' + host.h.replace(sld, DOMAIN_FIX[sld]));
  if (local.indexOf('+') >= 0) return warn('含「+」别名后缀', '部分网站与登记系统不接受带 + 的地址');
  return good(host.h);
}

function checkIsbn(v) {
  if (v.length === 10) {
    if (!/^[0-9]{9}[0-9X]$/.test(v)) return bad('ISBN-10 前 9 位须为数字、末位可为 X');
    const r = isbn10(v);
    if (!r.ok) return bad('校验位应为 ' + r.expect + '，实为 ' + r.got);
    return good('ISBN-10 · 可转 13 位：978' + v.slice(0, 9) + '（需重算校验位）');
  }
  if (v.length === 13) {
    if (/\D/.test(v)) return digitErr(v, v.search(/\D/));
    if (v.slice(0, 3) !== '978' && v.slice(0, 3) !== '979') return warn('前缀 ' + v.slice(0, 3) + ' 不是 978/979 图书产品码', '可能是期刊 ISSN 或商品条码，需确认是否为书号');
    const r = isbn13(v);
    if (!r.ok) return bad('校验位应为 ' + r.expect + '，实为 ' + r.got);
    return good('ISBN-13 · GS1 前缀 ' + v.slice(0, 3));
  }
  return bad('长度 ' + v.length + '，ISBN 应为 10 位或 13 位（带连字符也可以）');
}

function macCheck(plain) {
  const raw = plain.toUpperCase();
  const out = [];
  for (let i = 0; i < 12; i += 2) out.push(raw.slice(i, i + 2));
  const text = out.join(':');
  if (raw === 'FFFFFFFFFFFF') return withValue(warn('全 F 是广播地址，不是网卡地址'), text);
  if (raw.slice(0, 6) === '01005E') return withValue(warn('IPv4 组播 MAC（01:00:5E 前缀）'), text);
  if (raw.slice(0, 4) === '3333') return withValue(warn('IPv6 组播 MAC（33:33 前缀）'), text);
  const local = parseInt(raw.charAt(1), 16) % 2 === 1;
  return withValue(good(local ? '本地管理地址（非厂商烧录 OUI）' : '厂商 OUI 地址 · ' + raw.slice(0, 6)), text);
}
function v4Check(v) {
  const seg = v.split('.');
  for (let i = 0; i < 4; i++) {
    if (+seg[i] > 255) return bad('第 ' + (i + 1) + ' 段 ' + seg[i] + ' 超过 255');
  }
  for (let i = 0; i < 4; i++) {
    if (seg[i].length > 1 && seg[i].charAt(0) === '0') {
      return warn('第 ' + (i + 1) + ' 段「' + seg[i] + '」有前导零', '命令行与部分系统把前导零段按八进制解析，010 会变成 8');
    }
  }
  return good(netScope(v));
}
function v6Check(v) {
  const s = v.toLowerCase();
  const p = s.search(/[^0-9a-f:.]/);
  if (p >= 0) return bad('第 ' + (p + 1) + ' 位「' + s.charAt(p) + '」不是 IPv6 字符');
  const parts = s.split('::');
  if (parts.length > 2) return bad('出现多个「::」，一个地址只能压缩一次');
  let groups;
  if (parts.length === 2) {
    groups = (parts[0] ? parts[0].split(':') : []).concat(parts[1] ? parts[1].split(':') : []);
    if (groups.length > 8) return bad('压缩后仍有 ' + groups.length + ' 组，超过 8 组上限');
  } else {
    groups = s.split(':');
    if (groups.length !== 8) return bad('共 ' + groups.length + ' 组，完整写法应为 8 组，零组需用 :: 压缩');
  }
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i];
    if (!g) return bad('第 ' + (i + 1) + ' 组为空，不在 :: 压缩位置上');
    if (/^\d+(\.\d+){3}$/.test(g)) {
      if (i !== groups.length - 1) return bad('内嵌 IPv4 只能写在最后一段');
      if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(g)) return bad('内嵌 IPv4「' + g + '」四段需各不超过 255');
      continue;
    }
    if (!/^[0-9a-f]{1,4}$/.test(g)) return bad('第 ' + (i + 1) + ' 组「' + g + '」不是 1–4 位十六进制');
  }
  let tag = '全球单播地址';
  if (s === '::1') tag = '回环地址';
  else if (s === '::') tag = '未指定地址（全零）';
  else if (/^fe80/.test(s)) tag = '链路本地地址';
  else if (/^f[cd]00/.test(s)) tag = '唯一本地地址（ULA）';
  else if (/^ff/.test(s)) tag = '组播地址';
  else if (/^2001:0?db8/.test(s)) tag = '文档示例地址，不公网路由';
  else if (/^::f?fff?/.test(s)) tag = 'IPv4 转换地址';
  return withValue(good(tag), s);
}
function checkNet(v) {
  const noSep = v.replace(/[:.\-]/g, '');
  if (/^[0-9A-Fa-f]{12}$/.test(noSep) && (v.indexOf(':') >= 0 || v.indexOf('-') >= 0 || /[A-Fa-f]/.test(v))) return macCheck(noSep);
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(v)) return v4Check(v);
  if (v.indexOf(':') >= 0) return v6Check(v);
  return bad('既不是 IPv4、MAC 也不是 IPv6', '示例：192.168.1.1 / AC:2B:6E:0F:1D:3C / 2001:db8::1');
}

function checkPostcode(v) {
  if (/\D/.test(v)) return digitErr(v, v.search(/\D/));
  if (v.length !== 6) return bad('长度 ' + v.length + '，国内邮编固定 6 位数字');
  if (v.charAt(0) === '9') return warn('首位 9 不是国内常见邮编号段', '国内以 0–8 开头，需核对是否漏位或错抄');
  return good('邮区 ' + v.slice(0, 2) + '××××（后三位定到投递局）');
}

function checkPlate(v) {
  if (v.length < 6 || v.length > 8) return bad('长度 ' + v.length + '，车牌应为 7 位（新能源 8 位，挂车牌 6 位）');
  const prov = v.charAt(0);
  if (PLATE_PROV.indexOf(prov) < 0) return bad('首位「' + prov + '」不是省份简称或使/领字样');
  const letter = v.charAt(1);
  if (!/[A-Z]/.test(letter)) return bad('第 2 位「' + letter + '」不是发牌机关字母');
  if (letter === 'I' || letter === 'O') return bad('发牌机关字母不用 I、O（避免与 1、0 混淆）');
  const body = v.slice(2);
  const tailSpec = body.charAt(body.length - 1);
  if ('警学港澳挂'.indexOf(tailSpec) >= 0) {
    const mid = body.slice(0, body.length - 1);
    if (!/^[0-9A-Z]+$/.test(mid)) return bad('特种号牌主体部分含非法字符');
    return good(prov + letter + ' · ' + tailSpec + '牌');
  }
  const bp = nonAlnumAt(body);
  if (bp >= 0) return bad('第 ' + (bp + 3) + ' 位「' + body.charAt(bp) + '」不是数字或字母');
  if (body.indexOf('I') >= 0 || body.indexOf('O') >= 0) return bad('号牌字母不使用 I、O');
  if (/^[A-Z]{5,6}$/.test(body)) return bad('序号全为字母，不符合号牌编码规则');
  if (v.length === 8) {
    const first = body.charAt(0), last = body.charAt(body.length - 1);
    let rest = '';
    let desc = '';
    if (first === 'D' || first === 'F') { rest = body.slice(1); desc = '小型新能源 · ' + (first === 'D' ? '纯电动' : '非纯电'); }
    else if (last === 'D' || last === 'F') { rest = body.slice(0, 5); desc = '大型新能源 · ' + (last === 'D' ? '纯电动' : '非纯电'); }
    else return bad('新能源牌需 D/F 开头（小型）或 D/F 收尾（大型）', 'D 为纯电，F 为插混/燃料电池');
    if (!/^\d{5}$/.test(rest)) return warn('新能源号牌内层出现字母（' + body + '），编码规则需人工核对', '常规写法为 D/F + 5 位数字（小型）或 5 位数字 + D/F（大型）');
    return good(desc + ' · ' + prov + letter);
  }
  if (/^\d{5}$/.test(body)) return good('普通小型汽车号牌 · ' + prov + letter);
  return warn('后 5 位含字母（' + body + '），仅部分号段采用', '与发牌机关确认，多数地区普通牌为纯数字');
}
function nonAlnumAt(s) { return s.search(/[^0-9A-Z]/); }

function checkImei(v) {
  const p = nonDigitAt(v);
  if (p >= 0) return digitErr(v, p);
  if (v.length === 16) return warn('16 位为 IMEISV（含 2 位软件版本号）', '登记与保修一般用 15 位 IMEI，去掉末两位即可');
  if (v.length !== 15) return bad('长度 ' + v.length + '，IMEI 固定 15 位');
  if (!luhnOk(v)) return bad('Luhn 校验不通过，末位应为 ' + luhnDigit(v.slice(0, 14)) + '，实为 ' + v.charAt(14));
  return good('TAC ' + v.slice(0, 8) + ' 为型号核准码');
}

function checkVin(v) {
  if (v.length !== 17) return bad('长度 ' + v.length + '，VIN 车架号固定 17 位');
  const p = v.search(/[IOQ]/);
  if (p >= 0) return bad('第 ' + (p + 1) + ' 位「' + v.charAt(p) + '」不会出现在车架号中', 'VIN 不含 I O Q，常见是把数字 1 读成了 I');
  if (/[^0-9A-Z]/.test(v)) { const q = v.search(/[^0-9A-Z]/); return bad('第 ' + (q + 1) + ' 位「' + v.charAt(q) + '」不是字母或数字'); }
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    const c = v.charAt(i);
    if (i === 8) continue;
    sum += (/\d/.test(c) ? +c : VIN_T[c]) * VIN_W[i];
  }
  const r = sum % 11;
  const expect = r === 10 ? 'X' : String(r);
  const yr = vinYear(v.charAt(9));
  if (expect !== v.charAt(8)) {
    return warn('第 9 位校验位应为 ' + expect + '，实为 ' + v.charAt(8), '部分国产车型出厂未写校验位，需对照铭牌');
  }
  return good((WMI[v.charAt(0)] || '产地首字母 ' + v.charAt(0)) + (yr ? ' · 年款 ' + yr : ''));
}
function vinYear(ch) {
  if (/\d/.test(ch)) return ch === '0' ? '' : String(2000 + (+ch));   // 1–9 对应 2001–2009
  const i = VIN_YEAR.indexOf(ch);
  return i < 0 ? '' : String(2010 + i);
}

function checkUrl(v) {
  const m = v.match(/^(https?|ftp):\/\/([^/?#]*)([^?]*)(\?[^#]*)?(#.*)?$/i);
  if (!m) {
    const h = checkHost(v.replace(/^\/\//, '').split(/[/?#]/)[0]);
    if (h.ok !== true) return h;
    return withValue(warn('缺 http(s):// 前缀，部分系统不会把它当作链接', '补全为：https://' + v), 'https://' + v);
  }
  let authority = m[2];
  if (!authority) return bad('协议后主机名为空');
  if (authority.indexOf('@') >= 0) return warn('链接里含账号密码信息（user:pass@）', '对外发送前需去掉，否则会泄露凭证');
  const hostPart = authority;
  let port = '';
  const colon = hostPart.lastIndexOf(':');
  let host = hostPart;
  if (colon >= 0 && hostPart.indexOf(']') < 0) {
    host = hostPart.slice(0, colon);
    port = hostPart.slice(colon + 1);
  }
  if (port && (!/^\d{1,5}$/.test(port) || +port < 1 || +port > 65535)) return bad('端口「' + port + '」不在 1–65535 范围');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    for (let i = 0; i < 4; i++) if (+host.split('.')[i] > 255) return bad('主机部分 IP 第 ' + (i + 1) + ' 段超过 255');
  } else if (/^\[/.test(host)) {
    if (!/^\[[0-9a-f:.]+\]$/i.test(host)) return bad('方括号内的 IPv6 字面量格式不对');
  } else {
    const h = checkHost(host);
    if (h.ok !== true) return h;
    const sld = h.labels.length > 2 ? h.labels[h.labels.length - 2] : h.labels[0];
    if (DOMAIN_FIX[sld]) return warn('域名 ' + host + ' 疑似拼错', '常见写法：' + v.replace(sld, DOMAIN_FIX[sld]));
  }
  if (v.length > 2000) return warn('链接长度 ' + v.length + '，超过 2000 字符部分网关会截断');
  if (/^http:/i.test(v)) return good('明文协议 http（能打开，但可能被劫持）');
  return good((port ? '端口 ' + port + ' · ' : '') + (v.indexOf('?') >= 0 ? '带查询参数' : '无查询参数'));
}

// 坐标单值解析：支持小数、度分秒、N/S/E/W 与中文方位后缀；无法解析时返回 null
function parseNum(tok) {
  const s = String(tok).trim();
  let mag;
  const dms = s.match(/(\d{1,3})\D+(\d{1,2})\D+(\d{1,4}(?:\.\d+)?)/);
  if (/[°'′分度]/.test(s) && dms) mag = +dms[1] + (+dms[2] + +dms[3] / 60) / 60;
  else {
    const nm = s.replace(/[^\d.\-+]/g, '');
    if (!/^[+-]?\d+(\.\d+)?$/.test(nm)) return null;
    mag = Math.abs(parseFloat(nm));
  }
  if (isNaN(mag)) return null;
  const neg = /^\s*-/.test(s) || /S|W/.test(s.toUpperCase()) || /南纬|西经/.test(s);
  return { v: neg ? -mag : mag };
}
function checkCoord(v) {
  const toks = v.split(/[;,，、]|\s{2,}/).filter(Boolean);
  if (toks.length !== 2) {
    const sp = v.split(/\s+/).filter(Boolean);
    if (sp.length === 2) return checkCoord(sp.join(';'));
    return bad('需要「纬度, 经度」两组数，当前拆出 ' + toks.length + ' 组', '例：39.908722, 116.397470');
  }
  const a = parseNum(toks[0]), b = parseNum(toks[1]);
  if (!a || !b) return bad('无法解析为数字（检查是否多粘了文字或小数点位置不对）');
  if (Math.abs(a.v) > 180 || Math.abs(b.v) > 180) return bad('数值超出 ±180，坐标不可能成立');
  if (Math.abs(a.v) > 90 && Math.abs(b.v) <= 90) {
    return warn('第一组 ' + a.v + ' 超出纬度范围 ±90，疑似经纬度写反', '对调后：' + b.v + ', ' + a.v);
  }
  if (Math.abs(a.v) > 90) return bad('纬度 ' + a.v + ' 超出 ±90');
  if (Math.abs(a.v) < 1 && Math.abs(b.v) < 1) return warn('两组都接近 0（赤道与本初子午线交点），多为缺省值', '需核对是否漏填');
  const inCn = b.v >= CN_BOX[0] && b.v <= CN_BOX[1] && a.v >= CN_BOX[2] && a.v <= CN_BOX[3];
  return good((inCn ? '落在中国陆域范围' : '不在中国陆域范围') + ' · ' + a.v.toFixed(6) + ', ' + b.v.toFixed(6));
}

function checkQq(v) {
  const p = nonDigitAt(v);
  if (p >= 0) return digitErr(v, p);
  if (v.length < 5) return bad('长度 ' + v.length + '，QQ 号至少 5 位');
  if (v.length > 11) return bad('长度 ' + v.length + '，QQ 号目前不超过 11 位');
  if (v.charAt(0) === '0') return bad('首位为 0，QQ 号不以 0 开头');
  if (+v <= 10000) return warn('号段偏小，多为早期账号', '需核对是否把昵称当成了号码');
  return good(v.length + ' 位');
}

const CHECK = {
  idcard: checkIdcard, phone: checkPhone, credit: checkCredit, uscc: checkUscc, org: checkOrg,
  email: checkEmail, isbn: checkIsbn, net: checkNet, postcode: checkPostcode, plate: checkPlate,
  imei: checkImei, vin: checkVin, url: checkUrl, coord: checkCoord, qq: checkQq
};
function checkUnknown() { return bad('未定义该核验类别'); }

function checkOne(kind, raw) {
  const input = String(raw == null ? '' : raw).trim();
  if (!input) return { input: '', value: '', status: 'bad', msg: '空行', hint: '' };
  const value = normalize(kind, input);
  if (!value) return { input: input, value: '', status: 'bad', msg: '去掉空格与前缀后为空', hint: '' };
  const r = (CHECK[kind] || checkUnknown)(value);
  return { input: input, value: r.value || value, status: r.status, msg: r.msg || '', hint: r.hint || '' };
}

// 批量判定：重复值不判错、只标「待核」并回指首次出现的行号（名单去重是这类工具最常见的真实需求）
function checkList(kind, list) {
  const rows = [], seen = {};
  for (let i = 0; i < list.length; i++) {
    const r = checkOne(kind, list[i]);
    if (r.status !== 'bad' && r.value) {
      if (seen[r.value]) {
        r.status = 'warn';
        r.msg = '与第 ' + seen[r.value] + ' 条重复';
      } else {
        seen[r.value] = i + 1;
      }
    }
    rows.push(r);
  }
  return rows;
}

function stats(rows) {
  const s = { total: rows.length, ok: 0, warn: 0, bad: 0 };
  for (let i = 0; i < rows.length; i++) s[rows[i].status]++;
  return s;
}

const LABEL = { ok: '合规', warn: '待核', bad: '不合规' };
function csvCell(s) {
  const v = String(s == null ? '' : s);
  return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
}
// 导出：判定列直接用中文状态，不合规原因单独成列，Excel/WPS 打开可一键筛选
function toCsv(kind, rows, onlyBad) {
  const meta = findKind(kind) || { name: '' };
  const lines = ['序号,原始输入,规整后,判定,不符合规范的原因,建议'];
  const st = stats(rows);
  let n = 0;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (onlyBad && r.status === 'ok') continue;
    n++;
    lines.push([n, csvCell(r.input), csvCell(r.value), LABEL[r.status], csvCell(r.msg || '—'), csvCell(r.hint)].join(','));
  }
  lines.push(csvCell('# 核验类别：' + meta.name + ' · 共 ' + st.total + ' 条 · 合规 ' + st.ok + ' · 待核 ' + st.warn + ' · 不合规 ' + st.bad + '（判定为格式与校验位级，不代表业务真实有效）'));
  return '\ufeff' + lines.join('\r\n') + '\r\n';
}

module.exports = {
  KINDS: KINDS, findKind: findKind, splitInput: splitInput, normalize: normalize,
  checkOne: checkOne, checkList: checkList, stats: stats, toCsv: toCsv
};
