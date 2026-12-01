// 扫码采集的纯函数层：条目结构、去重计数、状态标记、导入解析、CSV 导出、出图行数据。
// 单独成模块是因为「重复有没有算成两条」「导入有没有把表头当数据」这类错，只有断言能钉住；
// 页面只做交互与绘制。零依赖，可在 node 直接 require。
const KIND_NAME = { qr: '二维码', bar: '条码', datamatrix: 'DataMatrix', pdf417: 'PDF417' };
const ST_NAME = { ok: '已核', bad: '异常', '': '未核' };

/* 码制枚举：wx.scanCode 的 scanType 只认下面四个值（写成 'qr' / 'bar' 是无效枚举，
   真机上表现为“什么码都认不出来”，只能多等一次失败）；
   而成功回调里的 res.scanType 又是另一套大写值，所以入库前统一换回内部 key。 */
const SCAN_TYPES = [
  { key: 'qr', label: '二维码', wx: 'qrCode', res: 'QR' },
  { key: 'bar', label: '条形码', wx: 'barCode', res: 'BARCODE' },
  { key: 'datamatrix', label: 'DataMatrix', wx: 'datamatrix', res: 'DATAMATRIX' },
  { key: 'pdf417', label: 'PDF417', wx: 'pdf417', res: 'PDF417' }
];
// 把用户勾选的内部 key 换成微信要的枚举（不勾 = 全开，保持旧行为）
function wxTypes(keys) {
  const list = (keys && keys.length) ? keys : SCAN_TYPES.map((t) => t.key);
  return SCAN_TYPES.filter((t) => list.indexOf(t.key) >= 0).map((t) => t.wx);
}
// 识别结果里的码制 → 内部 key（拿不到就按内容长度猜：短数字串多为条形码）
function kindOf(resScanType, content) {
  const s = String(resScanType || '').toUpperCase();
  const hit = SCAN_TYPES.filter((t) => t.res === s || t.wx.toUpperCase() === s)[0];
  if (hit) return hit.key;
  const c = String(content || '');
  return /^[\d\s\-]{5,}$/.test(c) ? 'bar' : 'qr';
}

// 内容形态猜测：便于清单里一眼看出扫到的是链接、纯编号还是别的
function guess(content) {
  const s = String(content || '');
  if (/^[a-zA-Z][a-zA-Z0-9+.\-]*:\/\//.test(s)) return '链接';
  if (/^[\dA-Za-z\-_]{6,}$/.test(s)) return '编号';
  if (/[\u4e00-\u9fa5]/.test(s)) return '含中文';
  return '文本';
}

// 一条扫码结果落进清单：命中已有内容则次数 +1 并更新末次时间，否则新增
// items 会被复制返回（不改原数组），方便页面 setData
function push(items, code, kind, ts) {
  const c = String(code || '').trim();
  if (!c) return { items: items || [], index: -1, dup: false };
  const list = (items || []).slice();
  const i = list.findIndex((x) => x.code === c);
  if (i >= 0) {
    list[i] = Object.assign({}, list[i], { n: list[i].n + 1, t1: ts });
    return { items: list, index: i, dup: true };
  }
  list.push({ code: c, kind: kind || 'qr', n: 1, t0: ts, t1: ts, st: '', tag: guess(c) });
  return { items: list, index: list.length - 1, dup: false };
}

// 批量并入（手动粘贴、文件导入）：逐条走 push，重复自然累计
function merge(items, codes, kind, ts) {
  let list = items || [];
  let added = 0, dup = 0;
  (codes || []).forEach((c) => {
    const before = list.length;
    const r = push(list, c, kind, ts);
    list = r.items;
    if (r.dup) dup++;
    else if (list.length > before) added++;
  });
  return { items: list, added, dup };
}

function stats(items) {
  let n = 0, ok = 0, bad = 0, dup = 0;
  (items || []).forEach((x) => {
    n += x.n;
    if (x.n > 1) dup += x.n - 1;
    if (x.st === 'ok') ok++;
    else if (x.st === 'bad') bad++;
  });
  const total = (items || []).length;
  return { total, sum: n, ok, bad, dup, idle: total - ok - bad };
}

// 筛选：全部 / 重复 / 已核 / 异常 / 未核（返回下标数组，页面按下标渲染才不会改坏原顺序）
function filter(items, mode) {
  const list = items || [];
  const out = [];
  list.forEach((x, i) => {
    if (mode === 'all') out.push(i);
    else if (mode === 'dup') { if (x.n > 1) out.push(i); }
    else if (mode === 'idle') { if (!x.st) out.push(i); }
    else if (x.st === mode) out.push(i);
  });
  return out;
}

// 状态三态轮转：未核 → 已核 → 异常 → 未核（清点时一路点下去就行，不用选）
function nextSt(st) { return st === '' ? 'ok' : st === 'ok' ? 'bad' : ''; }

function fmtTime(ts) {
  const d = new Date(Number(ts) || 0);
  const p = (n) => (n < 10 ? '0' + n : '' + n);
  return p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}

// 导入解析：CSV/TSV/TXT 都能吃。跳过开头的表头行（最多前 3 行：没数字且命中常见列名），
// 带引号的字段还原，空行与统计行丢弃，内容列按表头定位。
// 只在前几行里跳，不把正文里的纯文本码误当表头吞掉。
const HEADER_RE = /内容|编码|码值|条码|二维码|编号|序号|名称|清单|content|code|text|value|no\.?|item/i;
/* 内容列：默认取每行第一列；命中表头时按列名定位（很多导出件是「序号,内容」，
   不定位列就会把 1234 这种序号当码值采进来） */
const CONTENT_RE = /内容|编码|码值|条码|二维码|编号|code|content|text|value/i;
function splitCells(line) { return String(line).split(/[,，\t]/); }
function clean(v) {
  const s = String(v === undefined || v === null ? '' : (v || '').trim());
  const m = /^"([\s\S]*)"$/.exec(s);
  return (m ? m[1] : s).replace(/^'+|'+$/g, '').trim();
}
function cellOf(line, col) {
  const cells = splitCells(line);
  const c = cells[col > 0 ? col : 0];
  return clean(c === undefined ? cells[0] : c);
}
function parseImport(text) {
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r\n|\r|\n/);
  const codes = [];
  let col = 0;
  lines.forEach((line, i) => {
    const s = line.trim();
    if (!s) return;
    const cells = splitCells(s);
    if (/^(小计|合计|总计|清单：)/.test(clean(cells[0]))) return;   // 自己导出的 CSV 再导回来时不把统计行/标题行当数据
    if (i < 3 && !/\d/.test(s) && HEADER_RE.test(s)) {          // 开头的标题行 / 表头行
      const hit = cells.map(clean).findIndex((c) => CONTENT_RE.test(c));
      if (hit > 0) col = hit;
      return;
    }
    const c = cellOf(s, col);
    if (c) codes.push(c);
  });
  return codes;
}

/* ---------- 导出 ---------- */
function cell(v) {
  const s = String(v === null || v === undefined ? '' : v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
// onlyMarked：只导异常/待处理（清点完给对方看差异行）
function toCsv(name, items, mode) {
  const head = ['序号', '采集内容', '形态', '类型', '次数', '状态', '首次时间', '末次时间'];
  const rows = filter(items, mode || 'all').map((i) => {
    const x = items[i];
    return [i + 1, x.code, x.tag || guess(x.code), KIND_NAME[x.kind] || x.kind, x.n, ST_NAME[x.st] || '未核',
      fmtTime(x.t0), fmtTime(x.t1)];
  });
  const st = stats(items);
  const out = [];
  out.push('\ufeff' + [cell('清单：' + (name || '未命名')), '', '', '', '', '', '', ''].join(','));
  out.push(head.map(cell).join(','));
  rows.forEach((r) => out.push(r.map(cell).join(',')));
  out.push('');
  out.push(['小计', '去重 ' + st.total + ' 项', '累计 ' + st.sum + ' 次', '重复 ' + st.dup + ' 次',
    '已核 ' + st.ok, '异常 ' + st.bad, '未核 ' + st.idle, ''].map(cell).join(','));
  return out.join('\r\n');
}
function listText(items, mode) {
  return filter(items, mode || 'all').map((i) => {
    const x = items[i];
    return (i + 1) + '\t' + x.code + '\t' + (ST_NAME[x.st] || '未核') + (x.n > 1 ? '\t×' + x.n : '');
  }).join('\n');
}

/* ---------- 历史清单 ---------- */
// 只留最近 KEEP 份，按保存时间从新到旧；份数封顶是防止用户把本机缓存写爆
const KEEP = 8;
function archive(bundles, item) {
  const list = (bundles || []).slice();
  list.unshift(item);
  return list.slice(0, KEEP);
}

/* ---------- 存为图片：先把表格排版算完（纯函数，方便断言列宽与截断） ---------- */
// 六列定宽（CSS px），内容列最宽；行高 44，超过 MAX_ROWS 行截断并补一行提示（画布不封顶会把真机内存吃穿）
const COLS = [
  { k: 'no', w: 54, t: '#', align: 'center' },
  { k: 'code', w: 322, t: '采集内容', align: 'left' },
  { k: 'tag', w: 82, t: '形态', align: 'left' },
  { k: 'n', w: 58, t: '次数', align: 'center' },
  { k: 'st', w: 80, t: '状态', align: 'center' },
  { k: 'time', w: 128, t: '首次', align: 'left' }
];
const FONT = 22, ROW_H = 44, PAD = 20;
const MAX_ROWS = 60;

// 显示宽度按「汉字 = 1 格、半角 = 0.55 格」折算，够列宽就不断
function units(s) {
  let u = 0;
  const str = String(s);
  for (let i = 0; i < str.length; i++) u += /[\u4e00-\u9fa5\uFF00-\uFFEF\u3000-\u303F]/.test(str[i]) ? 1 : 0.55;
  return u;
}
function clipTo(s, avail) {
  const str = String(s);
  if (units(str) <= avail) return str;
  let out = '', u = 0;
  for (let i = 0; i < str.length; i++) {
    const w = /[\u4e00-\u9fa5\uFF00-\uFFEF\u3000-\u303F]/.test(str[i]) ? 1 : 0.55;
    if (u + w > avail - 1) break;
    out += str[i];
    u += w;
  }
  return out + '…';
}
function cellOf2(x, k) {
  if (k === 'no') return String(x.i + 1);
  if (k === 'code') return x.code;
  if (k === 'tag') return x.tag || guess(x.code);
  if (k === 'n') return x.n > 1 ? '×' + x.n : '1';
  if (k === 'st') return ST_NAME[x.st] || '未核';
  return fmtTime(x.t0).slice(0, 14);
}
// model = { W, H, title, sub, bands:[{x,y,h,bg}], texts:[{t,x,y,w,align,bold}] }，页面只负责把 model 刷到画布上
function tableModel(name, items, mode) {
  const idx = filter(items, mode);
  const st = stats(items);
  const shown = idx.slice(0, MAX_ROWS);
  const cut = idx.length - shown.length;
  const W = PAD * 2 + COLS.reduce((a, c) => a + c.w, 0);
  const headY = 118;
  const bodyH = shown.length * ROW_H + (cut ? ROW_H : 0);
  const H = headY + 40 + bodyH + 44;
  const model = {
    W, H, font: FONT,
    title: clipTo(String(name || '未命名清单'), (W - PAD * 2) / FONT),
    sub: '去重 ' + st.total + ' 项 · 累计 ' + st.sum + ' 次 · 重复 ' + st.dup + ' · 已核 ' + st.ok + ' · 异常 ' + st.bad + ' · 未核 ' + st.idle,
    bands: [{ x: PAD, y: headY, w: W - PAD * 2, h: 36, bg: '#EEF1F6' }],
    texts: []
  };
  let x = PAD;
  COLS.forEach((c) => {
    model.texts.push({ t: c.t, x, w: c.w, align: c.align, y: headY + 24, bold: true });
    x += c.w;
  });
  let y = headY + 36;
  shown.forEach((i, r) => {
    const row = Object.assign({}, items[i], { i });
    if (r % 2 === 1) model.bands.push({ x: PAD, y, w: W - PAD * 2, h: ROW_H, bg: '#F7F8FB' });
    let cx = PAD;
    COLS.forEach((c) => {
      const raw = cellOf2(row, c.k);
      model.texts.push({ t: clipTo(raw, (c.w - 12) / FONT), x: cx, w: c.w, align: c.align, y: y + 29, bold: false });
      cx += c.w;
    });
    y += ROW_H;
  });
  if (cut) {
    model.texts.push({ t: '还有 ' + cut + ' 条未画入图片，请用「导出 CSV」或「复制全部」取完整清单', x: PAD, w: W - PAD * 2, align: 'left', y, bold: false });
    y += ROW_H;
  }
  model.texts.push({ t: '采集时间 ' + fmtTime(stampOf(items)) + ' · 本清单只在本机生成', x: PAD, w: W - PAD * 2, align: 'left', y: H - 24, bold: false });
  return model;
}
function stampOf(items) {
  let t = 0;
  (items || []).forEach((x) => { if (x.t1 > t) t = x.t1; });
  return t;
}

module.exports = {
  KIND_NAME, ST_NAME, KEEP, SCAN_TYPES,
  wxTypes, kindOf,
  guess, push, merge, stats, filter, nextSt, fmtTime, parseImport, cellOf,
  toCsv, listText, archive,
  COLS, FONT, ROW_H, MAX_ROWS, units, clipTo, tableModel, stampOf
};
