// 常用文书生成：选文书 → 填字段 → 正文实时成文，并给出「还差几项必填」的大字结论与生效要件清单。
// 金额字段自动补中文大写；催款函按逾期天数自动分档语气并估算违约金；发票抬头支持多套本地保存与两种复制格式。
// 全程本地计算与本地存储，不上传任何信息；借条/收据请改用「借条收据」工具（可存图）。
const storage = require('../../../utils/storage');
const tools = require('../../../data/tools');
const rmb = require('../../../utils/rmb');
const LIB = require('./doc-tpl-data');

const TOOL_ID = 'doc-tpl';
const NL = String.fromCharCode(10);
const BLANK = '＿＿＿＿';
const TAX_OK = /^[0-9A-HJ-NPQRTUWXY]{18}$/;

function pad2(n) { return n < 10 ? '0' + n : '' + n; }
function dateCn(d) { return d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日'; }
function num(v) { const s = String(v == null ? '' : v).trim(); if (!s) return null; const n = Number(s); return isFinite(n) ? n : null; }
function money(n) { return (Math.round(n * 100) / 100).toFixed(2); }

// 逾期天数 → 催款语气分档（越久越重），措辞直接进正文，不需要用户自己判断该硬还是该软
function toneOf(late) {
  if (late === null) return '请贵方核对账期并安排付款';
  if (late <= 0) return '该笔款项已到期，烦请贵方安排付款';
  if (late <= 7) return '友情提醒贵方留意付款进度，尽快安排';
  if (late <= 30) return '正式函告贵方该笔款项已逾期，请于上述期限内付清';
  if (late <= 60) return '该笔款项逾期已逾一月，请贵方于上述期限内付清并书面说明付款计划';
  return '该笔款项逾期已逾两月，我方拟委托法务处理并保留提起诉讼及主张违约金的权利，请贵方于上述期限内付清';
}

Page({
  data: {
    isFavorite: false,
    tab: 'paper',                       // paper 常用文书 | invoice 发票抬头
    // 文书
    cats: LIB.cats,
    activeCat: LIB.cats[0],
    docList: [],                        // 当前分类下的文书（名称 + 场景说明）
    doc: null,                          // 选中模板（fields 已带 v 值）
    docId: '',
    out: null,                          // { title, lines, preview, hero, miss, note }
    // 抬头簿
    invType: 'company',                 // company 企业单位 | person 个人非企业
    inv: { alias: '', name: '', tax: '', addr: '', bank: '', mail: '' },
    invMode: 'full',                    // full 四行版 | line 一行版
    invHero: null,
    invPreview: '',
    invNote: '',
    invoices: [],
    copiedDoc: false,
    copiedInv: false,
    copiedOne: ''
  },

  onLoad() {
    this.refreshFavorite();
    this.setData({ docList: this.listOf(this.data.activeCat) });
    this.pickDocById(LIB.docs[0].id);
    this.loadInvoices();
    this.checkInv();
  },
  onShow() { this.refreshFavorite(); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = tools.find((item) => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  setTab(e) { this.setData({ tab: e.currentTarget.dataset.tab }); },
  setCat(e) {
    const cat = e.currentTarget.dataset.cat;
    this.setData({ activeCat: cat, docList: this.listOf(cat) });
    const first = this.data.docList[0];
    if (first) this.pickDocById(first.id);
  },
  listOf(cat) {
    return LIB.docs.filter((d) => d.cat === cat).map((d) => ({ id: d.id, name: d.name, use: d.use }));
  },

  /* ---------- 文书：选模板 → 填字段 → 实时成文 ---------- */
  pickDoc(e) { this.pickDocById(e.currentTarget.dataset.id); },
  pickDocById(id) {
    const tpl = LIB.docs.filter((d) => d.id === id)[0];
    if (!tpl) return;
    const doc = {
      id: tpl.id, name: tpl.name, use: tpl.use, checks: tpl.checks,
      fields: tpl.fields.map((f) => ({ k: f.k, l: f.l, p: f.p, r: !!f.r, amt: !!f.amt, chips: f.chips || [], v: '' }))
    };
    this.setData({ docId: id, doc, activeCat: tpl.cat, docList: this.listOf(tpl.cat) });
    this.build();
  },
  onField(e) {
    const k = e.currentTarget.dataset.k;
    const doc = this.data.doc;
    doc.fields.forEach((f) => { if (f.k === k) f.v = e.detail.value; });
    this.setData({ doc });
    this.build();
  },
  useChip(e) {
    const ds = e.currentTarget.dataset;
    const doc = this.data.doc;
    // 再点同一个选项可退回空值，避免“选错了只能手动删”
    doc.fields.forEach((f) => { if (f.k === ds.k) f.v = f.v === ds.val ? '' : ds.val; });
    this.setData({ doc });
    this.build();
  },
  // 填入示例：先看一眼成文长什么样，比读说明快
  fillExample() {
    const doc = this.data.doc;
    doc.fields.forEach((f) => { f.v = f.p; });
    this.setData({ doc });
    this.build();
    wx.showToast({ title: '已填入示例，可直接改成你的内容', icon: 'none' });
  },
  clearDoc() {
    const doc = this.data.doc;
    doc.fields.forEach((f) => { f.v = ''; });
    this.setData({ doc });
    this.build();
  },

  build() {
    const doc = this.data.doc;
    if (!doc) return;
    const vals = {};
    const miss = [];
    doc.fields.forEach((f) => {
      const raw = (f.v || '').trim();
      vals[f.k] = raw || BLANK;
      if (f.amt) {
        const r = raw ? rmb.toUpper(raw) : { error: 'empty' };
        vals[f.k + 'Upper'] = raw ? (r.error ? '（金额格式有误）' : r.upper) : BLANK;
      }
      if (f.r && !raw) miss.push(f.l);
    });
    // 催款函：正文语气与违约金估算由逾期天数决定
    let note = '';
    if (doc.id === 'demand') {
      const late = num(vals.late === BLANK ? '' : (doc.fields.filter((f) => f.k === 'late')[0] || {}).v);
      vals.tone = toneOf(late);
      const amount = num((doc.fields.filter((f) => f.k === 'amount')[0] || {}).v);
      if (late !== null && late > 0 && amount) note = '按日万分之三估算，逾期 ' + late + ' 天违约金约 ' + money(amount * 0.0003 * late) + ' 元；合同另有约定的从其约定。';
      else note = '未逾期时以到期提醒为主，语气可从「友情留意」升级为「正式催告」。';
    } else {
      vals.tone = '';
    }
    const lines = LIB.docs.filter((d) => d.id === doc.id)[0].body.map((ln) => {
      return ln.replace(/\{(\w+)\}/g, (m, k) => (vals[k] !== undefined ? vals[k] : m));
    });
    // 排版语义：首个短行为标题（居中加粗），末尾几行的签字盖章日期行靠右，
    // 以冒号收尾的称呼行顶格，其余正文段落首行缩进两字——看起来像张真文书而不是一堆文本。
    const rows = lines.map((t, i) => {
      let c = 'p';
      if (!t) c = 'gap';
      else if (i === 0 && t.length <= 8 && t.indexOf('：') < 0) c = 'title';
      else if (i >= lines.length - 4 && (/（签|（盖章|日期/.test(t))) c = 'sign';
      else if (/：$/.test(t)) c = 'hang';
      return { t: t, c: c };
    });
    const hero = miss.length
      ? { big: miss.length, label: '处必填还没填', state: 'late' }
      : { big: '可直接提交', label: doc.name + '正文已成形', state: 'run' };
    this.setData({
      out: {
        title: doc.name, rows: rows, preview: lines.join(NL),
        hero: hero, miss: miss, note: note
      }
    });
  },

  copyDoc() {
    const text = this.data.out && this.data.out.preview;
    if (!text) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copiedDoc');
  },

  /* ---------- 发票抬头簿（本地多套保存） ---------- */
  setInvType(e) { this.setData({ invType: e.currentTarget.dataset.type }); this.checkInv(); },
  setInvMode(e) { this.setData({ invMode: e.currentTarget.dataset.mode }); this.checkInv(); },
  onInv(e) {
    const k = e.currentTarget.dataset.k;
    const inv = this.data.inv;
    inv[k] = e.detail.value;
    this.setData({ inv });
    this.checkInv();
  },
  // 抬头结论：缺什么、能不能开专票、税号位数对不对，直接写在卡片顶部
  checkInv() {
    const inv = this.data.inv;
    const name = (inv.name || '').trim();
    const tax = (inv.tax || '').trim().toUpperCase();
    let hero, note;
    if (this.data.invType === 'person') {
      hero = name
        ? { big: '可开普票', label: '个人抬头只需姓名', state: 'run' }
        : { big: '差 1 项', label: '请填写抬头姓名', state: 'late' };
      note = '个人抬头不能开专用发票；报销前先确认单位是否接受抬头为个人的发票，多数只认单位抬头。';
    } else if (!name) {
      hero = { big: '差 1 项', label: '请填写单位名称', state: 'late' };
      note = '普票只需单位名称；专票还需税号、注册地址电话、开户行账号四项齐全。';
    } else if (!tax) {
      hero = { big: '差 1 项', label: '请填写纳税人识别号', state: 'late' };
      note = '没有税号只能开普票。税号是营业执照上 18 位统一社会信用代码。';
    } else if (!TAX_OK.test(tax)) {
      hero = { big: '税号 ' + tax.length + ' 位', label: '应为 18 位，请核对', state: tax.length === 18 ? 'late' : 'warn' };
      note = '统一社会信用代码为 18 位，只用数字与大写字母，不含 I、O、Z、S、V；填错会导致发票无法认证抵扣。';
    } else {
      const lack = [];
      if (!(inv.addr || '').trim()) lack.push('地址电话');
      if (!(inv.bank || '').trim()) lack.push('开户行及账号');
      hero = lack.length
        ? { big: '可开普票', label: '缺专票所需 ' + lack.length + ' 项', state: 'warn' }
        : { big: '专票信息齐', label: '四项完整可开专用发票', state: 'run' };
      note = '注册地址要与营业执照一致，不要用办公地址；' + (lack.length ? '缺 ' + lack.join('、') + '，开专票前补齐。' : '接收邮箱建议一并填写，电子发票直接落到财务邮箱。');
    }
    this.setData({ invNote: note, invHero: hero, invPreview: this.invTextOf() });
  },
  // 两种复制形态：四行版给报销与邮件，一行版方便微信里直接发出去
  invTextOf(item) {
    const it = item || this.data.inv;
    const name = (it.name || '').trim();
    const tax = (it.tax || '').trim().toUpperCase();
    if (this.data.invType === 'person' || !tax) {
      return this.data.invMode === 'line' ? '抬头：' + (name || BLANK)
        : '发票抬头：' + (name || BLANK);
    }
    if (this.data.invMode === 'line') {
      return [name || BLANK, '税号 ' + (tax || BLANK), it.addr ? '地址电话 ' + it.addr : '', it.bank ? '开户行 ' + it.bank : '', it.mail ? '邮箱 ' + it.mail : '']
        .filter(Boolean).join('　');
    }
    return ['名称：' + (name || BLANK), '纳税人识别号：' + tax]
      .concat(it.addr ? ['地址电话：' + it.addr] : [])
      .concat(it.bank ? ['开户行及账号：' + it.bank] : [])
      .concat(it.mail ? ['接收邮箱：' + it.mail] : [])
      .join(NL);
  },
  copyInvoice() {
    const text = this.data.invPreview;
    if (!(this.data.inv.name || '').trim()) { wx.showToast({ title: '请先填写抬头名称', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copiedInv');
  },
  saveInvoice() {
    const inv = this.data.inv;
    if (!(inv.name || '').trim()) { wx.showToast({ title: '请填写抬头名称', icon: 'none' }); return; }
    const list = this.data.invoices.slice();
    const alias = (inv.alias || '').trim() || inv.name;
    // 同一毫秒内连续存入会拿到相同的 Date.now，id 重复会让载入/复制/删除全部错位，补一个自增后缀
    this._seq = (this._seq || 0) + 1;
    list.unshift({
      id: 'i' + Date.now() + '-' + this._seq, alias: alias, type: this.data.invType,
      name: inv.name, tax: inv.tax, addr: inv.addr, bank: inv.bank, mail: inv.mail
    });
    this.setData({ invoices: list });
    this.saveInv(list);
    wx.showToast({ title: '已存进抬头簿', icon: 'success' });
  },
  loadInvoices() {
    const cache = storage.getToolCache(TOOL_ID);
    const list = cache && Array.isArray(cache.invoices) ? cache.invoices.map((x) => ({ alias: x.alias || x.name || '未命名', type: x.type || 'company', name: x.name, tax: x.tax, addr: x.addr, bank: x.bank, mail: x.mail || '', id: x.id })) : [];
    this.setData({ invoices: list });
  },
  saveInv(list) {
    storage.setToolCache(TOOL_ID, Object.assign(storage.getToolCache(TOOL_ID) || {}, { invoices: list }));
  },
  useInvoice(e) {
    const it = this.data.invoices.filter((x) => x.id === e.currentTarget.dataset.id)[0];
    if (!it) return;
    this.setData({ inv: { alias: it.alias, name: it.name, tax: it.tax, addr: it.addr, bank: it.bank, mail: it.mail }, invType: it.type });
    this.checkInv();
    wx.showToast({ title: '已载入「' + it.alias + '」', icon: 'none' });
  },
  // 列表里直接复制某一套，不用先载入再复制
  copyOne(e) {
    const it = this.data.invoices.filter((x) => x.id === e.currentTarget.dataset.id)[0];
    if (!it) return;
    const keep = this.data.invType;
    this.setData({ invType: it.type });
    const text = this.invTextOf(it);
    this.setData({ invType: keep });
    storage.copyAndFlash(text, this, 'copiedOne', 1200, it.id);
  },
  delInvoice(e) {
    const id = e.currentTarget.dataset.id;
    const list = this.data.invoices.filter((x) => x.id !== id);
    this.setData({ invoices: list });
    this.saveInv(list);
  },
  clearInvAll() {
    wx.showModal({
      title: '一键清除',
      content: '将清空抬头输入框并删除全部已保存抬头，本机缓存不可恢复。',
      success: (r) => {
        if (!r.confirm) return;
        this.setData({ inv: { alias: '', name: '', tax: '', addr: '', bank: '', mail: '' }, invoices: [] });
        this.saveInv([]);
        this.checkInv();
        wx.showToast({ title: '已清除', icon: 'none' });
      }
    });
  },

  onShareAppMessage() {
    const doc = this.data.doc;
    const name = this.data.tab === 'invoice' ? '发票抬头簿' : (doc ? doc.name : '常用文书');
    return { title: name + '一键填空成文（藏宝侠）', path: '/pkg-doc/pages/doc-tpl/doc-tpl' };
  }
});
