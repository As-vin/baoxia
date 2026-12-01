// 提示词库：分类浏览 + 关键词搜索结构化 AI 提示词模板。
// 详情页分「角色/任务/要求/示例」四节展示，正文【占位】可点填、即时替换预览，复制出定制版；未替换也可复制原文。
const storage = require('../../../utils/storage');
const DATA = require('./prompt-lib-data');

const TOOL_ID = 'prompt-lib';

// 把正文按【…】拆成渲染片段；filled[key] 存在时用替换值，否则保留占位原样
function computeParts(body, filled) {
  const parts = [];
  const re = /【([^】]+)】/g;
  let last = 0, m;
  while ((m = re.exec(body)) !== null) {
    if (m.index > last) parts.push({ t: 'text', v: body.slice(last, m.index) });
    const key = m[1];
    const val = filled && filled[key];
    parts.push({ t: 'ph', key: key, v: val ? val : '【' + key + '】', done: !!val });
    last = m.index + m[0].length;
  }
  if (last < body.length) parts.push({ t: 'text', v: body.slice(last) });
  return parts;
}

// 应用填充得到可复制文本（未填的保留【key】）
function applyFill(body, filled) {
  return body.replace(/【([^】]+)】/g, function (_, key) {
    return (filled && filled[key]) ? filled[key] : '【' + key + '】';
  });
}

Page({
  data: {
    isFavorite: false,
    cats: [],
    cat: '全部',
    keyword: '',
    list: [],            // [{ title, cat, open, role, task, req, example, body, parts, filled }]
    copiedIdx: -1,
    editIdx: -1,         // 正在填占位的条目下标
    editKey: '',         // 正在填的占位名
    editVal: ''
  },

  onLoad() {
    this.refreshFavorite();
    this.setData({ cats: ['全部'].concat(DATA.CATS) });
    this.apply();
  },
  onShow() { this.refreshFavorite(); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  pickCat(e) { this.setData({ cat: e.currentTarget.dataset.cat }); this.apply(); },
  onSearch(e) { this.setData({ keyword: e.detail.value }); this.apply(); },

  apply() {
    const cat = this.data.cat;
    const kw = (this.data.keyword || '').trim().toLowerCase();
    const list = DATA.PROMPTS.filter((p) => {
      if (cat !== '全部' && p.cat !== cat) return false;
      if (kw) {
        const hay = (p.title + ' ' + DATA.build(p)).toLowerCase();
        if (hay.indexOf(kw) < 0) return false;
      }
      return true;
    }).map((p) => {
      const body = DATA.build(p);
      return { title: p.title, cat: p.cat, role: p.role, task: p.task, req: p.req || [], example: p.example || '', body: body, filled: {}, parts: computeParts(body, {}), open: false };
    });
    this.setData({ list, copiedIdx: -1, editIdx: -1, editKey: '', editVal: '' });
  },

  toggleOpen(e) {
    const idx = e.currentTarget.dataset.i;
    if (!this.data.list[idx]) return;
    this.setData({ ['list[' + idx + '].open']: !this.data.list[idx].open, editIdx: -1, editKey: '' });
  },

  // 点占位 → 行内输入框
  tapPh(e) {
    const idx = e.currentTarget.dataset.i;
    const key = e.currentTarget.dataset.key;
    const item = this.data.list[idx];
    if (!item) return;
    this.setData({ editIdx: idx, editKey: key, editVal: (item.filled && item.filled[key]) || '' });
  },
  onEditInput(e) { this.setData({ editVal: e.detail.value }); },
  onEditConfirm() { this.commitFill(); },

  commitFill() {
    const idx = this.data.editIdx;
    const key = this.data.editKey;
    if (idx < 0 || !key) return;
    const item = this.data.list[idx];
    if (!item) return;
    const filled = Object.assign({}, item.filled);
    const val = (this.data.editVal || '').trim();
    if (val) filled[key] = val; else delete filled[key];
    this.setData({
      ['list[' + idx + '].filled']: filled,
      ['list[' + idx + '].parts']: computeParts(item.body, filled),
      editIdx: -1, editKey: '', editVal: ''
    });
  },
  clearFill() {
    const key = this.data.editKey;
    const idx = this.data.editIdx;
    if (idx < 0 || !key) return;
    this.setData({ editVal: '' });
  },
  cancelEdit() { this.setData({ editIdx: -1, editKey: '', editVal: '' }); },

  // 复制：应用已填占位，输出定制版
  copyOne(e) {
    const idx = e.currentTarget.dataset.i;
    const item = this.data.list[idx];
    if (!item) return;
    const text = applyFill(item.body, item.filled);
    storage.copyAndFlash(text, this, 'copiedIdx', 1200, idx);
  }
});
