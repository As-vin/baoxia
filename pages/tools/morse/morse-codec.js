// 摩尔斯电码编解码模块（页内专用）：国际摩尔斯码表、双向转换、罗马数字映射与发报序列拆分。
// 纯本机查表实现，无网络依赖；罗马数字按阿拉伯数值逐位取数字电码（规则在界面同步注明）。

/* ---------- 国际摩尔斯电码表 ---------- */
const MORSE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---',
  K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-',
  U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-', '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
  '.': '.-.-.-', ',': '--..--', '?': '..--..', '!': '-.-.--', "'": '.----.', '/': '-..-.', '(': '-.--.', ')': '-.--.-',
  '&': '.-...', ':': '---...', ';': '-.-.-.', '=': '-....-', '+': '.-.-.', '-': '----...', '_': '..--.-', '"': '.-..-.', '@': '.--.-.'
};
// 反查表：电码 → 字符
const MORSE_REV = {};
Object.keys(MORSE).forEach((k) => { MORSE_REV[MORSE[k]] = k; });

/* ---------- 罗马数字 ---------- */
// 单个罗马字母对应的阿拉伯数值；发报时把罗马数字换成阿拉伯数字后逐位取数字电码
const ROMAN = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
const ROMAN_RE = /^M{0,3}(?:CM|CD|D?C{0,3})(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3})$/;

// 标准减记法求值；非法或空串返回 0
function romanToNumber(word) {
  const s = String(word || '').toUpperCase();
  if (!s || !ROMAN_RE.test(s)) return 0;
  let sum = 0;
  for (let i = 0; i < s.length; i++) {
    const v = ROMAN[s[i]];
    const next = ROMAN[s[i + 1]] || 0;
    sum += next > v ? -v : v;
  }
  return sum;
}

// 是否为「按罗马数字发报」的词：连续 2 个以上罗马字母且构成合法罗马数字。
// 单个罗马字母（I/V/X/L/C/D/M）与拉丁字母重合，一律按字母发报，避免歧义。
function isRomanWord(word) {
  const s = String(word || '').toUpperCase();
  if (s.length < 2) return false;
  for (let i = 0; i < s.length; i++) { if (!ROMAN[s[i]]) return false; }
  return romanToNumber(s) > 0;
}

/* ---------- 双向转换 ---------- */
// 文本 → 摩尔斯：字母间单空格，单词间 " / "
function textToMorse(text) {
  const s = String(text || '').trim();
  if (!s) return '';
  return s.toUpperCase().split(/\s+/).map((word) => {
    return word.split('').map((ch) => MORSE[ch] || '').filter((x) => x !== '').join(' ');
  }).filter((w) => w !== '').join(' / ');
}
// 摩尔斯 → 文本：先按 " / " 分词，词内按空格分码
function morseToText(code) {
  const s = String(code || '').trim();
  if (!s) return { text: '', unknown: [] };
  const unknown = [];
  const words = s.split(/[/|]+/).map((word) => {
    return word.trim().split(/\s+/).map((c) => {
      if (!c) return '';
      const ch = MORSE_REV[c];
      if (!ch) { if (unknown.indexOf(c) === -1) unknown.push(c); return '?'; }
      return ch;
    }).join('');
  });
  return { text: words.join(' '), unknown };
}

// 发报序列：把明文拆成逐个符号，供自动发报/训练按标准时序驱动灯光与音效。
// 返回 [{ ch, code }]：code 为 '.'/'-' 串；ch === ' ' 表示词间停顿（code 为空串）。
// opts.romanAsNumber = true 时，罗马数字词整体换成阿拉伯数字逐位发。
function codesOf(text, opts) {
  const o = opts || {};
  const upper = String(text || '').toUpperCase();
  const out = [];
  let i = 0;
  while (i < upper.length) {
    const ch = upper[i];
    if (ch === ' ' || ch === '\n' || ch === '\t') {
      if (out.length && out[out.length - 1].ch !== ' ') out.push({ ch: ' ', code: '' });
      i++;
      continue;
    }
    // 连续字母段：先尝试按罗马数字整体识别
    if (ROMAN[ch]) {
      let j = i;
      while (j < upper.length && ROMAN[upper[j]]) j++;
      const word = upper.slice(i, j);
      if (o.romanAsNumber && isRomanWord(word)) {
        const digits = String(romanToNumber(word));
        for (let k = 0; k < digits.length; k++) out.push({ ch: digits[k], code: MORSE[digits[k]] });
        i = j;
        continue;
      }
    }
    const code = MORSE[ch];
    if (code) out.push({ ch: ch, code: code });
    i++;
  }
  return out;
}

module.exports = {
  MORSE: MORSE,
  MORSE_REV: MORSE_REV,
  ROMAN: ROMAN,
  romanToNumber: romanToNumber,
  isRomanWord: isRomanWord,
  textToMorse: textToMorse,
  morseToText: morseToText,
  codesOf: codesOf
};
