// 人民币金额大写转换（从 rmb-calc 页面抽出供借条收据等复用）：
// 阿拉伯数字 → 中文大写（元角分厘毫，支持负数、最多 4 位小数）。
// 采用「四位分节 + 万/亿/万亿节标 + 组间补零」标准财务算法。
const NUMS = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'];
const UNITS4 = ['', '拾', '佰', '仟'];
const SECTIONS = ['', '万', '亿', '万亿'];

// 四位分节内的转换；全 0 返回空串
function fourToChinese(g) {
  let out = '';
  let zero = false;
  const len = g.length;
  for (let i = 0; i < len; i++) {
    const n = Number(g[i]);
    const u = UNITS4[len - 1 - i];
    if (n === 0) { if (out !== '') zero = true; }
    else {
      if (zero) { out += '零'; zero = false; }
      out += NUMS[n] + u;
    }
  }
  return out;
}

// 整数部分（纯数字串）→ 中文大写；处理组间补零与全零
function intToChinese(numStr) {
  const groups = [];
  let s = numStr;
  while (s.length > 4) { groups.unshift(s.slice(-4)); s = s.slice(0, -4); }
  groups.unshift(s);

  let out = '';
  let pendingZero = false;
  for (let k = 0; k < groups.length; k++) {
    const g = groups[k];
    const unit = SECTIONS[groups.length - 1 - k] || '';
    const secStr = fourToChinese(g);
    if (secStr === '') { if (out !== '') pendingZero = true; continue; }
    const leadingZero = g.charAt(0) === '0';
    if (out !== '' && (pendingZero || leadingZero)) out += '零';
    pendingZero = false;
    out += secStr + unit;
  }
  return out;
}

// 千分位分组（元及以上部分），用于反向核对
function groupSep(intStr) {
  return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

// 小数部分（角分厘毫四位数字串）→ 大写
function decToChinese(ds) {
  const UN = ['角', '分', '厘', '毫'];
  let out = ''; let zero = false; let started = false;
  for (let i = 0; i < 4; i++) {
    const n = Number(ds[i]);
    if (n === 0) { if (started) zero = true; continue; }
    if (started && zero) { out += '零'; zero = false; }
    out += NUMS[n] + UN[i]; started = true;
  }
  return out;
}

// 主转换：返回 { upper, error }
function toUpper(input) {
  const raw = String(input == null ? '' : input).trim().replace(/,/g, '').replace(/\s/g, '');
  if (raw === '') return { upper: '', error: '请输入金额' };
  const m = /^(-?)(\d+)(?:\.(\d{1,4}))?$/.exec(raw);
  if (!m) return { upper: '', error: '金额格式不正确（最多四位小数）' };
  const neg = m[1] === '-';
  const intPart = m[2].replace(/^0+(?=\d)/, '');
  const decPart = (m[3] || '').padEnd(4, '0');

  let res = neg ? '负' : '';
  const intAllZero = /^0+$/.test(intPart);
  const intCn = intAllZero ? '零' : intToChinese(intPart);
  const decCn = decToChinese(decPart);

  if (decCn === '') {
    res += intCn + '元整';
  } else if (intAllZero) {
    res += decCn;
  } else {
    res += intCn + '元' + (decPart.charAt(0) === '0' ? '零' : '') + decCn;
  }
  return { upper: res, error: '' };
}

module.exports = { toUpper, groupSep };
