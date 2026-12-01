// 轻量 YAML 子集解析/生成：仅服务「YAML ↔ JSON」工具页，零依赖。
// 支持范围：块映射(key: value)、块序列(- item)、缩进嵌套、行内流式数组[..]与对象{..}、
// 基础标量(字符串/数字/布尔/null)、# 注释。不支持多行折叠标量(| >)、锚点引用等高级语法。
// parse 出错时抛带行号的 Error，供页面展示「第 N 行」提示。

// 去掉行尾注释（忽略引号内的 #），返回有效内容
function stripComment(line) {
  let out = '';
  let q = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { out += c; if (c === q) q = null; continue; }
    if (c === '"' || c === "'") { q = c; out += c; continue; }
    if (c === '#' && (i === 0 || /\s/.test(line[i - 1]))) break;
    out += c;
  }
  return out.replace(/\s+$/, '');
}

// 预处理：拆行、计算缩进、去注释、跳过空行/整行注释
function toLines(src) {
  const raw = (src || '').replace(/\r\n?/g, '\n').split('\n');
  const lines = [];
  for (let i = 0; i < raw.length; i++) {
    const no = i + 1;
    let t = raw[i];
    if (/^\s*#/.test(t)) continue;             // 整行注释
    const indent = t.match(/^ */)[0].length;
    const content = stripComment(t.trim());
    if (!content) continue;                     // 空行
    lines.push({ indent, content, no });
  }
  return lines;
}

// 判断 "key: value" / "key:" 形式（非序列项），返回 [key, value] 或 null
function matchKeyVal(content) {
  if (content.startsWith('- ') || content === '-') return null;
  const idx = content.indexOf(':');
  if (idx < 0) return null;
  // 冒号后必须为行尾或空格，避免误判 http:// 等（子集场景下够用的近似处理）
  const after = content.slice(idx + 1);
  if (after !== '' && !/^\s/.test(after)) {
    // 允许 URL 值 key: http://x —— 仅当冒号不是首个且后无空格时再看；此处要求映射冒号后空格或结尾
    if (!/^[a-zA-Z0-9_.\-]+$/.test(content.slice(0, idx))) return null;
  }
  const key = content.slice(0, idx).trim();
  const val = after.trim();
  if (!key) return null;
  return [unquote(key), val];
}

function unquote(s) {
  if (s.length >= 2 && ((s[0] === '"' && s[s.length - 1] === '"') || (s[0] === "'" && s[s.length - 1] === "'"))) {
    return s.slice(1, -1);
  }
  return s;
}

// 解析标量：流式数组/对象、引号串、布尔、null、数字、普通串
function parseScalar(val) {
  if (val === '' || val === 'null' || val === '~') return null;
  if (val === 'true') return true;
  if (val === 'false') return false;
  if (val[0] === '[' && val[val.length - 1] === ']') return parseFlowSeq(val);
  if (val[0] === '{' && val[val.length - 1] === '}') return parseFlowMap(val);
  if (val[0] === '"' || val[0] === "'") return unquote(val);
  if (/^-?\d+$/.test(val)) return parseInt(val, 10);
  if (/^-?\d*\.\d+$/.test(val)) return parseFloat(val);
  return val;
}

// 行内数组 [a, b, c]
function parseFlowSeq(val) {
  const inner = val.slice(1, -1).trim();
  if (!inner) return [];
  return splitTopLevel(inner).map(x => parseScalar(x.trim()));
}

// 行内对象 {a: 1, b: 2}
function parseFlowMap(val) {
  const inner = val.slice(1, -1).trim();
  const obj = {};
  if (!inner) return obj;
  splitTopLevel(inner).forEach(pair => {
    const kv = pair.split(':');
    obj[unquote(kv[0].trim())] = parseScalar(kv.slice(1).join(':').trim());
  });
  return obj;
}

// 按逗号切分，忽略引号与嵌套括号内的逗号
function splitTopLevel(s) {
  const parts = [];
  let depth = 0, q = null, cur = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { cur += c; if (c === q) q = null; continue; }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (c === '[' || c === '{') depth++;
    if (c === ']' || c === '}') depth--;
    if (c === ',' && depth === 0) { parts.push(cur); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim()) parts.push(cur);
  return parts;
}

function parse(src) {
  const lines = toLines(src);
  if (!lines.length) return null;
  let i = 0;
  const peek = () => lines[i];

  function node(indent) {
    const l = peek();
    if (!l || l.indent < indent) return null;
    if (l.content === '-' || l.content.startsWith('- ')) return sequence(indent);
    return mapping(indent);
  }

  function mapping(indent) {
    const obj = {};
    while (i < lines.length && lines[i].indent === indent) {
      const kv = matchKeyVal(lines[i].content);
      if (!kv) { i++; continue; }
      const [key, val] = kv;
      i++;
      if (val !== '') { obj[key] = parseScalar(val); }
      else {
        const next = peek();
        if (next && next.indent > indent) obj[key] = node(next.indent);
        else obj[key] = null;
      }
    }
    return obj;
  }

  function sequence(indent) {
    const arr = [];
    while (i < lines.length && lines[i].indent === indent && (lines[i].content === '-' || lines[i].content.startsWith('- '))) {
      const rest = lines[i].content === '-' ? '' : lines[i].content.slice(2).trim();
      const itemIndent = indent + 2;
      if (rest === '') {
        i++;
        const next = peek();
        arr.push(next && next.indent > indent ? node(next.indent) : null);
      } else if (matchKeyVal(rest)) {
        // "- key: val"：把该行改写为 itemIndent 处的映射首行，交由 mapping 处理其及后续同缩进兄弟键
        lines[i] = { indent: itemIndent, content: rest, no: lines[i].no };
        arr.push(mapping(itemIndent));
      } else {
        i++;
        arr.push(parseScalar(rest));
      }
    }
    return arr;
  }

  const root = node(peek().indent);
  if (i < lines.length) {
    throw new Error('第 ' + lines[i].no + ' 行附近存在无法解析的内容');
  }
  return root;
}

/* ---------- 反向生成：对象/数组 → YAML 文本 ---------- */

// 判断裸字符串是否需要加引号：为空、以结构字符开头、含冒号+空格/井号、或形似布尔/数字/null 关键字
function needsQuote(s) {
  if (s === '') return true;
  if (/^[\s\-?:,\[\]{}#&*!|>'"%@`]/.test(s)) return true;
  if (/\s$/.test(s) || /: /.test(s) || / #/.test(s)) return true;
  if (/^(true|false|null|~|yes|no|on|off)$/i.test(s)) return true;
  if (/^-?\d+(\.\d+)?$/.test(s)) return true;
  return false;
}

function scalar(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  const s = String(v);
  return needsQuote(s) ? JSON.stringify(s) : s;
}

function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }

// 序列输出：元素为标量则同行 "- x"，为对象/数组则换行缩进展开
function dumpSeq(arr, indent, lines) {
  arr.forEach(item => {
    if (Array.isArray(item) || isObj(item)) {
      if ((Array.isArray(item) && !item.length) || (isObj(item) && !Object.keys(item).length)) {
        lines.push(sp(indent) + '- ' + (isObj(item) ? '{}' : '[]'));
      } else {
        lines.push(sp(indent) + '-');
        if (isObj(item)) dumpBlock(item, indent + 2, lines);
        else dumpSeq(item, indent + 2, lines);
      }
    } else {
      lines.push(sp(indent) + '- ' + scalar(item));
    }
  });
}

function dumpBlock(obj, indent, lines) {
  Object.keys(obj).forEach(k => {
    const val = obj[k];
    if (isObj(val)) {
      if (!Object.keys(val).length) lines.push(sp(indent) + k + ': {}');
      else { lines.push(sp(indent) + k + ':'); dumpBlock(val, indent + 2, lines); }
    } else if (Array.isArray(val)) {
      if (!val.length) lines.push(sp(indent) + k + ': []');
      else { lines.push(sp(indent) + k + ':'); dumpSeq(val, indent + 2, lines); }
    } else {
      lines.push(sp(indent) + k + ': ' + scalar(val));
    }
  });
}

function sp(n) { return ' '.repeat(n); }

function stringify(obj) {
  if (obj === null || obj === undefined) return 'null\n';
  const lines = [];
  if (Array.isArray(obj)) dumpSeq(obj, 0, lines);
  else if (isObj(obj)) dumpBlock(obj, 0, lines);
  else return scalar(obj) + '\n';
  return lines.join('\n') + '\n';
}

module.exports = { parse, stringify };
