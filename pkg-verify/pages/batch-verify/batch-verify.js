// 批量核验页：粘贴或导入一列号码 → 逐条用固定算法判定 → 异常行标记 → 可导出 CSV。
// 类别由 check-hub 用 ?kind= 传入，判定全部走 utils/verify-rules（确定性算法）。
// 三条硬约束：① 只判格式与校验位，不判业务真实有效（各类别 scope 写清）；② 数据不出本机，页面零网络请求；
// ③ 输入只存在页面实例里（切类别不丢，退出即清空），不写本机缓存；导出走会话文件，不写相册。
const verify = require('../../utils/verify-rules');
const storage = require('../../../utils/storage');

const TOOL_ID = 'batch-verify';
const CAP = 1000;          // 判定上限：不是算不动，是超过后 setData 会明显卡
const PAGE = 60;           // 首屏渲染条数，其余走「继续显示」增量加载
const DRAFT_CHARS = 4000;  // 页面内每类别草稿的字符上限（只在内存里，防止长会话堆住大段文本）
const KEEP_KINDS = 5;      // 页面内只保留最近使用的 5 个类别草稿
const LABEL = { ok: '合规', warn: '待核', bad: '不合规' };
const HEADER_RE = /姓名|电话|手机|号码|邮箱|身份证|地址|邮编|名称|name|phone|mobile|tel|email|mail|address|id\b/i;

function kindsLite() { return verify.KINDS.map((k) => ({ id: k.id, name: k.name })); }
function pad(n) { return n < 10 ? '0' + n : '' + n; }
function stamp() {
  const d = new Date();
  return '' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes());
}
// 表头行识别：整行没有数字但命中常见列名 → 当作标题跳过，不污染判定结果
function looksHeader(line) { return !/\d/.test(line) && HEADER_RE.test(line); }

Page({
  data: {
    kind: 'idcard', name: '', unit: '', rule: '', scope: '', example: '',
    kinds: [], text: '', mode: 'auto', cap: CAP,
    total: 0, okN: 0, warnN: 0, badN: 0,
    filter: 'all', filtered: 0, list: [], shown: PAGE, moreCount: 0,
    heroClass: 'idle', heroBig: '0', heroLabel: '等待输入',
    busy: false, over: false,
    copiedList: false
  },

  rows: [], picked: [], cache: null, timer: 0, saveTimer: 0,

  onLoad(q) {
    // 缓存里只认「拆分方式」这一项偏好；输入内容一律不落本机，所以不读旧草稿，
    // 并在发现旧版本残留（byKind）时立即覆写清掉（核验的多是身份证、银行卡名单）
    const cache = storage.getToolCache(TOOL_ID) || {};
    this.cache = { cur: '', mode: cache.mode === 'line' ? 'line' : 'auto', order: [], byKind: {} };
    if (Object.prototype.hasOwnProperty.call(cache, 'byKind') || Object.prototype.hasOwnProperty.call(cache, 'cur')) {
      storage.setToolCache(TOOL_ID, { mode: this.cache.mode });
    }
    const asked = (q && q.kind) || '';
    const id = (verify.findKind(asked) && asked) || 'idcard';
    this.setData({ kinds: kindsLite(), mode: this.cache.mode });
    this.applyKind(id, '');
  },

  // 退出即清值：页面实例里的草稿与判定行全部释放，本机只留一项拆分方式偏好
  onUnload() {
    clearTimeout(this.saveTimer);
    const mode = this.cache ? this.cache.mode : 'auto';
    this.rows = [];
    this.picked = [];
    this.cache = null;
    storage.setToolCache(TOOL_ID, { mode: mode });
  },
  onHide() { this.saveNow(); },

  // 切类别：先存回旧类别草稿，再载入新类别草稿
  applyKind(id, text) {
    const k = verify.findKind(id) || verify.findKind('idcard');
    const next = { kind: k.id, name: k.name, unit: k.unit, rule: k.rule, scope: k.scope, example: k.example, text: text || '', filter: 'all', shown: PAGE };
    // 经纬度是「一行一组数」，逗号必须留给组内解析，所以进入该类时强制按行拆
    if (k.id === 'coord') next.mode = 'line';
    this.setData(next);
    wx.setNavigationBarTitle({ title: k.name + '核验' });
    this.run();
  },

  switchKind(e) {
    const id = e.currentTarget.dataset.id;
    if (!id || id === this.data.kind) return;
    this.saveNow();
    this.applyKind(id, this.cache.byKind[id] || '');   // 切走的类别下次切回来还在（同一页面实例内）
  },

  /* ---------- 判定与渲染 ---------- */
  run(textArg) {
    const text = textArg === undefined ? this.data.text : textArg;
    const items = verify.splitInput(text, this.data.mode === 'line' ? 'line' : '');
    const over = items.length > CAP;
    const use = over ? items.slice(0, CAP) : items;
    this.rows = use.length ? verify.checkList(this.data.kind, use) : [];
    const st = verify.stats(this.rows);
    const hero = this.heroOf(st);
    this.setData({
      total: st.total, okN: st.ok, warnN: st.warn, badN: st.bad, over: over,
      shown: PAGE, heroClass: hero.cls, heroBig: hero.big, heroLabel: hero.label
    });
    this.buildView();
  },

  // 结论前置（规范 4.2）：第一眼给“能不能用”，而不是让用户自己数行列
  heroOf(st) {
    if (!st.total) return { cls: 'idle', big: '0', label: '等待输入' };
    if (st.bad) return { cls: 'late', big: String(st.bad), label: '条不合规（共 ' + st.total + ' 条）' };
    if (st.warn) return { cls: 'warn', big: String(st.warn), label: '条待核 · 其余 ' + st.ok + ' 条合规' };
    return { cls: 'run', big: String(st.ok), label: '条全部合规' };
  },

  buildView() {
    const f = this.data.filter;
    const picked = [];
    for (let i = 0; i < this.rows.length; i++) {
      const r = this.rows[i];
      if (f !== 'all' && r.status !== f) continue;
      picked.push({
        no: i + 1, input: r.input, value: r.value, st: r.status, label: LABEL[r.status],
        msg: r.msg, hint: r.hint, diff: r.input !== r.value
      });
    }
    this.picked = picked;
    const n = Math.min(this.data.shown, picked.length);
    this.setData({ filtered: picked.length, list: picked.slice(0, n), moreCount: picked.length - n });
  },

  /* ---------- 输入交互 ---------- */
  onInput(e) {
    this.setData({ text: e.detail.value });
    this.touch();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { this.run(); }, 350);
  },
  onMode(e) {
    const m = e.currentTarget.dataset.m === 'line' ? 'line' : 'auto';
    this.setData({ mode: m });
    this.cache.mode = m;
    this.touch();
    this.run();
  },
  onFilter(e) {
    const f = e.currentTarget.dataset.f;
    if (f === this.data.filter) return;
    this.setData({ filter: f, shown: PAGE });
    this.buildView();
  },
  more() {
    this.setData({ shown: this.data.shown + PAGE });
    this.buildView();
  },
  useExample() {
    const t = this.data.example.split(' / ')[0];
    this.setData({ text: t });
    this.touch();
    this.run();
  },
  clearText() {
    if (!this.data.text) return;
    wx.showModal({
      title: '清空输入', content: '当前类别的 ' + this.data.total + ' 条会被清掉，本页其他类别草稿保留（退出页面则全部清空）。',
      confirmText: '清空', confirmColor: '#B4453A',
      success: (r) => { if (r.confirm) { this.setData({ text: '' }); this.saveNow(); this.run(''); } }
    });
  },

  /* ---------- 文件导入合并 ---------- */
  chooseFile() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file', // 与 Excel 一致：文件列表横向单选（默认 all 会进相册九宫格）
      // 不传 extension：部分机型传了反而选不到文件，改为读入后按内容处理
      success: (r) => {
        const f = r.tempFiles && r.tempFiles[0];
        if (!f) return;
        if (f.size > 5 * 1024 * 1024) { wx.showToast({ title: '文件超过 5MB', icon: 'none' }); return; }
        wx.showLoading({ title: '读取中', mask: true });
        wx.getFileSystemManager().readFile({
          filePath: f.path,
          encoding: 'utf-8',
          success: (res) => { wx.hideLoading(); this.merge(String(res.data || ''), f.name || '文件'); },
          fail: () => { wx.hideLoading(); wx.showToast({ title: '读不出文本，需为 txt/csv 纯文本', icon: 'none' }); }
        });
      },
      fail: (e) => this.fileFail(e && e.errMsg)
    });
  },
  fileFail(s) {
    const msg = String(s || '');
    if (/cancel/i.test(msg)) return;
    wx.showToast({ title: /privacy|declared/i.test(msg) ? '未声明文件权限，需作者在后台勾选' : '未能打开文件', icon: 'none' });
  },
  // 合并而不是覆盖：表头行自动跳过，换行归一后追加到现有输入尾部
  merge(raw, name) {
    const text = String(raw).replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
    const lines = text.split('\n');
    let skipped = 0;
    if (lines.length && looksHeader(lines[0])) { skipped = 1; lines.shift(); }
    const add = lines.join('\n').trim();
    if (!add) { wx.showToast({ title: '文件里没有可核验内容', icon: 'none' }); return; }
    const base = String(this.data.text).replace(/\s+$/, '');
    this.setData({ text: base ? base + '\n' + add : add });
    this.saveNow();
    this.run();
    wx.showToast({ title: '已合并 ' + name.slice(0, 8) + (skipped ? '、跳过表头' : ''), icon: 'none' });
  },

  /* ---------- 复制与导出 ---------- */
  listText(rows, onlyBad) {
    const out = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (onlyBad && r.status === 'ok') continue;
      out.push((i + 1) + '\t' + r.value + '\t' + LABEL[r.status] + (r.msg ? '\t' + r.msg : ''));
    }
    return out.join('\n');
  },
  copyList(e) {
    if (!this.rows.length) { wx.showToast({ title: '先粘贴要核验的内容', icon: 'none' }); return; }
    const only = e.currentTarget.dataset.bad === '1';
    const t = this.listText(this.rows, only);
    if (!t) { wx.showToast({ title: '该筛选下没有条目', icon: 'none' }); return; }
    storage.copyAndFlash(t, this, 'copiedList');
  },
  exportCsv(e) {
    if (!this.rows.length) { wx.showToast({ title: '先粘贴要核验的内容', icon: 'none' }); return; }
    if (this.data.busy) return;
    const only = e.currentTarget.dataset.bad === '1';
    this.setData({ busy: true });
    wx.showLoading({ title: '生成 CSV', mask: true });
    const csv = verify.toCsv(this.data.kind, this.rows, only);
    const name = this.data.name + '核验-' + stamp() + (only ? '-不合规' : '') + '.csv';
    const filePath = wx.env.USER_DATA_PATH + '/' + name;
    const self = this;
    if (!wx.shareFileMessage) { this.degrade(csv, 'nosupport'); return; }
    wx.getFileSystemManager().writeFile({
      filePath: filePath, data: csv, encoding: 'utf8',
      success: () => {
        wx.shareFileMessage({
          filePath: filePath, fileName: name,
          success: () => { self.done('CSV 已发到会话'); },
          fail: (err) => { self.degrade(csv, err && err.errMsg); }
        });
      },
      fail: (err) => { self.degrade(csv, err && err.errMsg); }
    });
  },
  done(msg) {
    wx.hideLoading();
    this.setData({ busy: false });
    wx.showToast({ title: msg, icon: 'none' });
  },
  // 写文件/分享任一步失败 → 退回剪贴板，不让用户白忙（规范 5.6）
  degrade(csv, errMsg) {
    const s = String(errMsg || '');
    wx.hideLoading();
    this.setData({ busy: false });
    if (/cancel/i.test(s)) { wx.showToast({ title: '已取消发送', icon: 'none' }); return; }
    wx.setClipboardData({
      data: csv,
      complete: () => wx.showModal({
        title: '已复制 CSV 文本',
        content: /privacy|declared/i.test(s) ? '当前环境不能直接发文件，且未声明文件权限。CSV 全文已复制到剪贴板，可粘贴到电脑端存为 .csv 打开。' : '当前环境不能直接发文件，CSV 全文已复制到剪贴板，可粘贴到备忘录或电脑端存为 .csv 打开。',
        showCancel: false
      })
    });
  },

  /* ---------- 会话内草稿（只在页面实例里，退出即清） ---------- */
  touch() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => { this.saveNow(); }, 1200);
  },
  saveNow() {
    clearTimeout(this.saveTimer);
    if (!this.cache) return;
    this.stash();
    // 落盘只写拆分方式：输入不存本机，这一写也顺带盖掉旧版本可能残留的号码草稿
    storage.setToolCache(TOOL_ID, { mode: this.cache.mode });
  },
  // 把当前类别的输入收到页面内存里（不写本机）：切走再切回不丢，退出随页面实例一起没
  stash() {
    if (!this.cache) return;
    const cur = this.data.kind;
    const text = String(this.data.text || '').slice(0, DRAFT_CHARS);
    this.cache.cur = cur;
    if (text.trim()) this.cache.byKind[cur] = text;
    else delete this.cache.byKind[cur];
    const order = this.cache.order.filter((x) => x !== cur);
    order.unshift(cur);
    if (order.length > KEEP_KINDS) {
      order.slice(KEEP_KINDS).forEach((x) => { delete this.cache.byKind[x]; });
      order.splice(KEEP_KINDS);
    }
    this.cache.order = order;
  }
});

