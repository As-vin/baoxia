// 文本 Diff 工具：对比两段文本，按行级或词级给出增/删/同的高亮结果与统计摘要。
// 算法走 utils/diff-engine.js（LCS）。行级逐行展示，词级按 token 连续内联展示。纯本机完成。
const storage = require('../../../utils/storage');
const diff = require('../../../utils/diff-engine');

const TOOL_ID = 'text-diff';
const EX_A = '第一行相同\n第二行将被删除\n第三行相同\n新增之前的公共行';
const EX_B = '第一行相同\n第二行被改写后的内容\n第三行相同\n新增之前的公共行\n末尾新增一行';

// 行级：把 ops 规整为逐行展示项（含左右行号占位）
function toLineRows(ops) {
  let ln = 0, rn = 0;
  return ops.map(item => {
    const row = { op: item.op, text: item.text };
    if (item.op === 'same') { row.ln = ++ln; row.rn = ++rn; }
    else if (item.op === 'del') { row.ln = ++ln; }
    else { row.rn = ++rn; }
    return row;
  });
}
// 只看差异时给留下的行一个稳定 key（位置 + 内容，避免 wx:key 重复引起错渲染）
function withKey(list) {
  return list.map((r, i) => { r.key = r.op + (r.ln || 0) + '-' + (r.rn || 0) + '-' + i; return r; });
}

Page({
  data: {
    isFavorite: false,
    mode: 'line',       // line / word
    textA: EX_A,
    textB: EX_B,
    rows: [],           // 行级全量结果（复制时用全量，不受过滤影响）
    shownRows: [],      // 实际渲染的行（开了「只看差异」就隐去未变行，长文本不再刷屏）
    sameHidden: 0,      // 被隐去的未变行数，提示行里说清楚
    onlyDiff: false,
    copied: false,
    wordOps: [],        // 词级结果
    summary: { add: 0, del: 0, same: 0 },
    bar: { add: 0, del: 0, same: 0 }, // 总览条各段百分比宽度
    tooLong: false
  },

  onLoad() { this.refreshFavorite(); this.run(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this.data.textA = ''; this.data.textB = ''; },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  setMode(e) { const mode = e.currentTarget.dataset.mode; if (mode === this.data.mode) return; this.setData({ mode }); this.run(); },
  // 只看差异：只换渲染集，不重算 diff（切换不耗时，结果也不会变）
  toggleOnlyDiff() {
    const only = !this.data.onlyDiff;
    const rows = this.data.rows;
    const shown = only ? rows.filter(r => r.op !== 'same') : rows;
    this.setData({ onlyDiff: only, shownRows: withKey(shown), sameHidden: rows.length - shown.length });
  },
  onInputA(e) { this.setData({ textA: e.detail.value }); },
  onInputB(e) { this.setData({ textB: e.detail.value }); },

  // 单框清空：只清选定的那一段，另一段保持不动，清完直接重算
  clearOne(e) {
    const k = e.currentTarget.dataset.k;
    if (k === 'A') { this.setData({ textA: '' }); } else { this.setData({ textB: '' }); }
    this.run();
  },
  swapAB() {
    const a = this.data.textA, b = this.data.textB;
    this.setData({ textA: b, textB: a });
    this.run();
  },

  run() {
    const ops = this.data.mode === 'line'
      ? diff.diffLines(this.data.textA, this.data.textB)
      : diff.diffWords(this.data.textA, this.data.textB);
    if (!ops) { this.setData({ tooLong: true, rows: [], shownRows: [], sameHidden: 0, wordOps: [], bar: { add: 0, del: 0, same: 0 } }); return; }
    const summary = diff.summarize(ops);
    const total = summary.add + summary.del + summary.same || 1;
    const rows = this.data.mode === 'line' ? toLineRows(ops) : [];
    const shown = this.data.onlyDiff ? rows.filter(r => r.op !== 'same') : rows;
    this.setData({
      tooLong: false,
      rows,
      shownRows: withKey(shown),
      sameHidden: rows.length - shown.length,
      wordOps: this.data.mode === 'word' ? ops : [],
      summary,
      bar: {
        add: +(summary.add / total * 100).toFixed(2),
        del: +(summary.del / total * 100).toFixed(2),
        same: +(summary.same / total * 100).toFixed(2)
      }
    });
    // 结果卡已置顶：算完自动滚回顶部，不需要用户自己往上拖
    if (summary.add + summary.del) wx.pageScrollTo({ scrollTop: 0, duration: 240 });
  },

  // 复制结果：行级带 +/- 前缀，词级还原为变更后的文本视图
  copyResult() {
    let text = '';
    if (this.data.mode === 'line') {
      text = this.data.rows.map(r => (r.op === 'add' ? '+ ' : r.op === 'del' ? '- ' : '  ') + r.text).join('\n');
    } else {
      text = this.data.wordOps.map(o => (o.op === 'add' ? '[+' + o.text + ']' : o.op === 'del' ? '[-' + o.text + ']' : o.text)).join('');
    }
    if (!text) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copied');
  },
  loadExample() { this.setData({ textA: EX_A, textB: EX_B }); this.run(); },
  clearAll() { this.setData({ textA: '', textB: '', rows: [], shownRows: [], sameHidden: 0, wordOps: [], summary: { add: 0, del: 0, same: 0 }, bar: { add: 0, del: 0, same: 0 } }); }
});
