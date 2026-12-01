// ASCII 码表工具：整串文本 ↔ 码值互转、单字符全写法详情、0-127 分类码表（分批渲染）。
// 数据全部在本机即时生成；控制字符给出缩写名与中文含义，可打印字符直接显示符号本身。
const storage = require('../../../utils/storage');

const TOOL_ID = 'ascii';
const NL = String.fromCharCode(10);
const BATCH = 64;      // 码表每批渲染条数（一屏约 4 行 × 4 列 × 若干）
const SHOW_CHARS = 64; // 逐字对照表最多渲染多少个字符（完整序列走复制）

// 控制字符与 127 的可读名称
const CTRL_NAMES = {
  0: 'NUL', 1: 'SOH', 2: 'STX', 3: 'ETX', 4: 'EOT', 5: 'ENQ', 6: 'ACK', 7: 'BEL',
  8: 'BS', 9: 'TAB', 10: 'LF', 11: 'VT', 12: 'FF', 13: 'CR', 14: 'SO', 15: 'SI',
  16: 'DLE', 17: 'DC1', 18: 'DC2', 19: 'DC3', 20: 'DC4', 21: 'NAK', 22: 'SYN', 23: 'ETB',
  24: 'CAN', 25: 'EM', 26: 'SUB', 27: 'ESC', 28: 'FS', 29: 'GS', 30: 'RS', 31: 'US', 127: 'DEL'
};

// 控制字符的中文含义：只给缩写名等于没给，得说清它是干什么的
const CTRL_DESC = {
  0: '空字符，字符串结束标记', 1: '标题开始，报文头起始', 2: '正文开始，报文正文起始',
  3: '正文结束，常见于文件末尾', 4: '传输结束', 5: '询问，请求对方应答',
  6: '应答，收到确认', 7: '响铃，终端会发出提示音', 8: '退格，光标左移一格',
  9: '制表符，跳到下一个制表位', 10: '换行（Linux/网页多用）', 11: '垂直制表',
  12: '换页，打印走纸一页', 13: '回车（老式 Mac 换行用）', 14: '移位输出，切换备用字符集',
  15: '移位输入，切回主字符集', 16: '数据链路转义，后面跟控制指令', 17: '设备控制 1：常作 XON 恢复发送',
  18: '设备控制 2：常作 XOFF 暂停发送', 19: '设备控制 3：常作 Stop', 20: '设备控制 4：常作 Quit',
  21: '未收到，否定应答', 22: '同步空闲', 23: '传输块结束', 24: '取消，中止当前指令',
  25: '介质结束', 26: '替换字符，DOS 下 Ctrl+Z 当文件尾', 27: '转义开始，终端指令前缀',
  28: '文件分隔符', 29: '组分隔符', 30: '记录分隔符', 31: '单元分隔符', 127: '删除（Backspace 发出的码值）'
};

// 控制字符名称 → 码值（用于“NUL”反查回 0）
const NAME_TO_CODE = {};
Object.keys(CTRL_NAMES).forEach(k => { NAME_TO_CODE[CTRL_NAMES[k]] = Number(k); });

// 必记锚点：ASCII 真正需要背下来的只有这几个，其余靠推算
const ANCHORS = [
  { code: 0, tip: 'NUL 空' }, { code: 9, tip: 'TAB 制表' }, { code: 10, tip: 'LF 换行' },
  { code: 13, tip: 'CR 回车' }, { code: 27, tip: 'ESC 转义' }, { code: 32, tip: '空格' },
  { code: 48, tip: "'0' 数字起点" }, { code: 65, tip: "'A' 大写起点" }, { code: 97, tip: "'a' 小写起点" },
  { code: 127, tip: 'DEL 删除' }
];

// 依据码值归类
function category(code) {
  if (code <= 31 || code === 127) return 'ctrl';
  if (code === 32) return 'space';
  if (code >= 48 && code <= 57) return 'digit';
  if (code >= 65 && code <= 90) return 'upper';
  if (code >= 97 && code <= 122) return 'lower';
  return 'punct';
}

function hex2(code) { return code.toString(16).toUpperCase().padStart(2, '0'); }
function binOf(code) { return code.toString(2).padStart(8, '0'); }
// 基元环境不一定有 fromCodePoint，增补平面（emoji）退化为占位，不能抛错打断页面
function fromCp(cp) {
  if (String.fromCodePoint) { try { return String.fromCodePoint(cp); } catch (e) { return '?'; } }
  return cp <= 0xFFFF ? String.fromCharCode(cp) : '?';
}

// 单元格展示名：空格用 ␣，控制字符用缩写名，其余显示字符本身
function showCh(code) {
  if (code === 32) return '␣';
  return CTRL_NAMES[code] || fromCp(code);
}

// 生成完整码表（0-127）
function buildTable() {
  const rows = [];
  for (let code = 0; code <= 127; code++) {
    rows.push({
      dec: code,
      hex: hex2(code),
      bin: binOf(code),
      ch: showCh(code),
      isName: !!CTRL_NAMES[code] || code === 32,
      cat: category(code),
      // 控制字符带中文含义，过滤时也能按“换行”搜到 LF
      desc: CTRL_DESC[code] || ''
    });
  }
  return rows;
}

const CATEGORIES = [
  { id: 'all', name: '全部' },
  { id: 'ctrl', name: '控制' },
  { id: 'digit', name: '数字' },
  { id: 'upper', name: '大写' },
  { id: 'lower', name: '小写' },
  { id: 'punct', name: '符号' },
  { id: 'space', name: '空白' }
];

/* ---------- UTF-8 字节：超出 127 时给出真实字节序列，方便看懂“为什么中文不是 ASCII” ---------- */
function utf8Bytes(cp) {
  if (cp < 0x80) return [cp];
  if (cp < 0x800) return [0xC0 | (cp >> 6), 0x80 | (cp & 0x3F)];
  if (cp < 0x10000) return [0xE0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3F), 0x80 | (cp & 0x3F)];
  return [0xF0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3F), 0x80 | ((cp >> 6) & 0x3F), 0x80 | (cp & 0x3F)];
}

// 取某位起始的码点（合并代理对，emoji 才不会拆成两个乱码）
function cpAt(str, i) {
  const c = str.charCodeAt(i);
  if (c >= 0xD800 && c <= 0xDBFF && i + 1 < str.length) {
    const c2 = str.charCodeAt(i + 1);
    if (c2 >= 0xDC00 && c2 <= 0xDFFF) return { cp: 0x10000 + ((c - 0xD800) << 10) + (c2 - 0xDC00), len: 2 };
  }
  return { cp: c, len: 1 };
}

Page({
  data: {
    isFavorite: false,
    rows: [],
    matched: 128,
    categories: CATEGORIES,
    activeCat: 'all',
    radix: 'dec',           // 码表数值显示进制：dec / hex / bin
    radixText: 'DEC',
    anchors: ANCHORS,
    search: '',
    // 文本 ↔ 码值
    convMode: 't2c',
    text: '',
    conv: null,             // { list:[{ch,dec,hex,ascii}], dec, hex, esc, url }
    codeText: '',
    decoded: '',
    decodedNote: '',
    // 单字符详情
    query: '',
    detail: null,
    copiedField: '',
    copiedTable: false
  },

  onLoad() {
    this.refreshFavorite();
    this._all = buildTable();
    this._renderCount = BATCH;
    this.applyFilter('all', '');
  },
  onShow() { this.refreshFavorite(); },
  onUnload() { this._all = null; this._renderCount = BATCH; },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  /* ---------- 码表：分类 + 关键词过滤 + 分批渲染 ---------- */

  toggleRadix() {
    const next = this.data.radix === 'dec' ? 'hex' : (this.data.radix === 'hex' ? 'bin' : 'dec');
    this.setData({ radix: next, radixText: next === 'dec' ? 'DEC' : (next === 'hex' ? 'HEX' : 'BIN') });
  },

  applyFilter(cat, search) {
    let list = this._all;
    if (cat !== 'all') list = list.filter(r => r.cat === cat);
    const kw = (search || '').trim().toLowerCase();
    if (kw) {
      list = list.filter(r =>
        String(r.dec).indexOf(kw) >= 0 ||
        r.hex.toLowerCase().indexOf(kw) >= 0 ||
        r.bin.indexOf(kw) >= 0 ||
        r.ch.toLowerCase() === kw ||
        r.desc.indexOf(kw) >= 0
      );
    }
    this._filtered = list;
    this._renderCount = Math.min(BATCH, Math.max(list.length, BATCH));
    this.applyBatch();
  },

  applyBatch() {
    const list = this._filtered || [];
    this.setData({ rows: list.slice(0, this._renderCount), matched: list.length });
  },

  // 页面滚到底再追加下一批，避免 128 个格子一次性进渲染层
  onReachBottom() {
    const total = this._filtered ? this._filtered.length : 0;
    if (this._renderCount >= total) return;
    this._renderCount = Math.min(this._renderCount + BATCH, total);
    this.applyBatch();
  },

  onCategory(e) {
    const cat = e.currentTarget.dataset.cat;
    this.setData({ activeCat: cat });
    this.applyFilter(cat, this.data.search);
  },
  onSearch(e) {
    this.setData({ search: e.detail.value });
    this.applyFilter(this.data.activeCat, e.detail.value);
  },
  clearSearch() {
    this.setData({ search: '' });
    this.applyFilter(this.data.activeCat, '');
  },

  /* ---------- 整串文本 → 码值 ---------- */

  setConvMode(e) {
    this.setData({ convMode: e.currentTarget.dataset.mode });
  },
  onText(e) {
    this.setData({ text: e.detail.value });
    this.encodeText(e.detail.value);
  },
  encodeText(text) {
    const s = String(text || '');
    if (!s) { this._convList = null; this.setData({ conv: null }); return; }
    const list = [];
    const decs = [];
    const hexs = [];
    const escs = [];
    const urls = [];
    let over = 0;
    for (let i = 0; i < s.length;) {
      const c = cpAt(s, i);
      i += c.len;
      const cp = c.cp;
      if (cp > 127) over++;
      const ch = s[i - c.len];
      const hx = cp < 0x100 ? hex2(cp) : cp.toString(16).toUpperCase();
      list.push({
        cp,
        ch: cp === 32 ? '␣' : (CTRL_NAMES[cp] || ch),
        dec: cp,
        hex: hx,
        ascii: cp <= 127,
        bytes: utf8Bytes(cp).map(hex2).join(' ')
      });
      decs.push(cp);
      hexs.push(hx);
      escs.push('\\x' + hx);
      urls.push('%' + hx);
    }
    this._convList = list;
    this.setData({
      conv: {
        list: list.slice(0, SHOW_CHARS),
        total: list.length,
        dec: decs.join(' '),
        hex: hexs.join(' '),
        esc: escs.join(''),
        url: urls.join(''),
        note: over ? '其中 ' + over + ' 个字符超出 ASCII(0-127)，按 Unicode 码点给出，可用 UTF-8 字节列核对。' : ''
      }
    });
  },

  /* ---------- 码值 → 文本 ---------- */

  onCodeText(e) {
    this.setData({ codeText: e.detail.value });
    this.decodeCodes(e.detail.value);
  },
  decodeCodes(text) {
    const raw = String(text || '').trim();
    if (!raw) { this.setData({ decoded: '', decodedNote: '' }); return; }
    const parts = raw.split(/[,，、;；\s]+/).filter(Boolean);
    let out = '';
    let bad = 0;
    let over = 0;
    parts.forEach(tok => {
      let n = null;
      if (/^0x[0-9a-fA-F]+$/.test(tok)) n = parseInt(tok.slice(2), 16);
      else if (/^\\x[0-9a-fA-F]{2}$/.test(tok)) n = parseInt(tok.slice(2), 16);
      else if (/^%[0-9a-fA-F]{2}$/.test(tok)) n = parseInt(tok.slice(1), 16);
      else if (/^u\+[0-9a-fA-F]{4,6}$/i.test(tok)) n = parseInt(tok.slice(2), 16);
      else if (/^\d+$/.test(tok)) n = parseInt(tok, 10);
      if (n === null || isNaN(n) || n < 0 || n > 0x10FFFF) { bad++; return; }
      if (n > 127) over++;
      try { out += fromCp(n); } catch (e) { bad++; }
    });
    const notes = [];
    if (bad) notes.push(bad + ' 个无法识别（已跳过，支持十进制 / 0x / \\x / % / U+）');
    if (over) notes.push(over + ' 个超出 ASCII，属于 Unicode 码点');
    this.setData({ decoded: out, decodedNote: notes.join('；') });
  },

  // 复制结果：值来自 dataset，统一入口避免为每种写法写一个 handler
  copyVal(e) {
    const val = e.currentTarget.dataset.val || '';
    if (!val) { wx.showToast({ title: '暂无内容', icon: 'none' }); return; }
    storage.copyAndFlash(val, this, 'copiedField', 1200, val);
  },

  // 逐字对照表复制：字 / 十进制 / 十六进制 / UTF-8 四列，方便粘给同事或写进文档
  copyTable() {
    const src = this._convList || [];
    if (!src.length) { wx.showToast({ title: '先输入要转换的文字', icon: 'none' }); return; }
    const body = src.map(x => x.ch + '\t' + x.dec + '\t' + x.hex + '\t' + x.bytes).join(NL);
    const head = '字符' + '\t' + 'DEC' + '\t' + 'HEX' + '\t' + 'UTF-8' + NL;
    storage.copyAndFlash(head + body, this, 'copiedTable');
  },

  useAsQuery(e) {
    const code = Number(e.currentTarget.dataset.code);
    this.setData({ query: String(code) });
    this.buildDetail(code);
    wx.pageScrollTo({ scrollTop: 0, duration: 260 });
  },

  /* ---------- 单字符 ↔ 码值详情 ---------- */

  onQueryInput(e) {
    this.setData({ query: e.detail.value });
    this.runLookup(e.detail.value);
  },
  runLookup(q) {
    const key = (q || '').trim();
    if (!key) { this.setData({ detail: null }); return; }
    if (/^0x[0-9a-fA-F]+$/.test(key)) return this.buildDetail(parseInt(key.slice(2), 16));
    if (/^\\x[0-9a-fA-F]{2,4}$/.test(key)) return this.buildDetail(parseInt(key.slice(2), 16));
    if (/^%[0-9a-fA-F]{2}$/.test(key)) return this.buildDetail(parseInt(key.slice(1), 16));
    if (/^u\+[0-9a-fA-F]{4,6}$/i.test(key)) return this.buildDetail(parseInt(key.slice(2), 16));
    if (/^\d+$/.test(key)) return this.buildDetail(parseInt(key, 10));
    if (key === '␣' || key.toUpperCase() === 'SP' || key.toUpperCase() === 'SPACE') return this.buildDetail(32);
    if (NAME_TO_CODE[key.toUpperCase()] !== undefined) return this.buildDetail(NAME_TO_CODE[key.toUpperCase()]);
    this.buildDetail(cpAt(key, 0).cp);
  },
  buildDetail(cp) {
    if (cp < 0 || cp > 0x10FFFF) {
      this.setData({ detail: { cp, bad: true, note: '码值超出 Unicode 范围（0-1114111）' } });
      return;
    }
    const ascii = cp <= 127;
    const bytes = utf8Bytes(cp);
    this.setData({
      detail: {
        cp,
        bad: false,
        ascii,
        ch: showCh(cp),
        raw: cp === 32 ? '空格' : (CTRL_NAMES[cp] || fromCp(cp)),
        hex: '0x' + hex2(cp),
        bin: cp <= 255 ? binOf(cp) : cp.toString(2),
        oct: '0' + cp.toString(8),
        esc: '\\x' + hex2(cp),
        unicode: 'U+' + cp.toString(16).toUpperCase().padStart(4, '0'),
        entity: '&#' + cp + ';',
        url: '%' + hex2(cp),
        utf8: bytes.map(hex2).join(' '),
        bytes: bytes.length,
        catName: ascii ? ({ ctrl: '控制字符', space: '空白', digit: '数字', upper: '大写字母', lower: '小写字母', punct: '标点符号' })[category(cp)] : '非 ASCII',
        desc: ascii ? (CTRL_DESC[cp] || defaultDesc(cp)) : '不在 ASCII 内，实际按 Unicode/UTF-8 存储，见码点与字节列。',
        copyable: cp >= 32 && cp <= 126 ? String.fromCharCode(cp) : ''
      }
    });
  },

  /* ---------- 码表单元格交互 ---------- */

  // 单击：只把该码值填入上方详情，不触发复制（避免误触剪贴板）
  tapRow(e) {
    const code = Number(e.currentTarget.dataset.code);
    this.setData({ query: String(code) });
    this.buildDetail(code);
  },

  // 根据码值得到可复制文本：可打印字符复制本身，控制字符复制其名称
  charOfCode(code) {
    if (code >= 32 && code <= 126) return String.fromCharCode(code);
    return CTRL_NAMES[code] || '';
  },
  copyRow(e) {
    const code = Number(e.currentTarget.dataset.code);
    const val = this.charOfCode(code);
    if (!val) return;
    storage.copyAndFlash(val, this, 'copiedField', 1200, val);
  }
});

// 可打印字符的一句话说明（只给常被问到的几组，其余留空）
function defaultDesc(cp) {
  if (cp === 33) return '感叹号';
  if (cp === 34) return '双引号（HTML 属性需转义）';
  if (cp === 35) return '井号，URL 片段前缀';
  if (cp === 38) return 'and 符号，HTML 里必须写成 &amp;';
  if (cp === 39) return '单引号（撇号）';
  if (cp === 43) return '加号，URL 里会被当空格';
  if (cp === 47) return '斜杠，路径分隔符';
  if (cp === 58) return '冒号';
  if (cp === 59) return '分号，HTML 实体结束符';
  if (cp === 60) return '小于号，HTML 标签起始';
  if (cp === 61) return '等号';
  if (cp === 62) return '大于号，HTML 标签结束';
  if (cp === 63) return '问号，URL 查询串起点';
  if (cp === 64) return 'at 符号，邮箱分隔';
  if (cp === 92) return '反斜杠，转义引导符';
  if (cp === 94) return '插入号，正则串首表示取反';
  if (cp === 96) return '反引号，模板字符串定界';
  if (cp === 124) return '竖线，正则或 Shell 的“或”';
  if (cp === 126) return '波浪号，正则量词 / 用户主目录';
  if (cp >= 48 && cp <= 57) return '数字字符 ' + (cp - 48) + '，码值 = 数值 + 48';
  if (cp >= 65 && cp <= 90) return '大写字母 ' + String.fromCharCode(cp);
  if (cp >= 97 && cp <= 122) return '小写字母 ' + String.fromCharCode(cp) + '，比对应大写大 32';
  return '';
}
