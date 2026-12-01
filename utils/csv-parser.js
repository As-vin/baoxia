// csv-parser：RFC4180 CSV 解析 + Chrome/Edge 密码导出表头映射，供账号密码管理导入使用，node 可直测。
// 支持：双引号包裹字段、"" 转义、引号内逗号与换行、CRLF/LF 混用、空行过滤。

function parseCsv(text) {
  const rows = [];
  let row = [], cur = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    if (inQ) {
      if (c === '"') {
        if (text.charAt(i + 1) === '"') { cur += '"'; i++; }
        else inQ = false;
      } else cur += c;
      continue;
    }
    if (c === '"') { inQ = true; continue; }
    if (c === ',') { row.push(cur); cur = ''; continue; }
    if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; continue; }
    if (c === '\r') continue;
    cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(function (r) { return r.some(function (v) { return v.trim() !== ''; }); });
}

// 表头→列号映射：兼容 Chrome(name,url,username,password,note) 与 Edge(含中文表头) 等变体
function mapColumns(headerRow) {
  const idx = { title: -1, url: -1, username: -1, password: -1, note: -1 };
  headerRow.forEach(function (h, i) {
    const s = String(h).toLowerCase().trim();
    if (idx.url < 0 && (s === 'url' || s === 'origin' || s.indexOf('网站') >= 0 || s.indexOf('网址') >= 0)) idx.url = i;
    else if (idx.username < 0 && (s === 'username' || s === 'user' || s === 'account' || s.indexOf('账号') >= 0 || s.indexOf('用户名') >= 0)) idx.username = i;
    else if (idx.password < 0 && (s === 'password' || s.indexOf('密码') >= 0)) idx.password = i;
    else if (idx.note < 0 && (s === 'note' || s.indexOf('备注') >= 0)) idx.note = i;
    else if (idx.title < 0 && (s === 'name' || s === 'title' || s.indexOf('名称') >= 0 || s.indexOf('站点') >= 0)) idx.title = i;
  });
  if (idx.password < 0) idx.title = 0; // 表头未识别：交由调用方按默认列序兜底
  return idx;
}

module.exports = { parseCsv: parseCsv, mapColumns: mapColumns };
