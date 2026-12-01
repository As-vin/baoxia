// 待办提醒页面：新增待办（可选截止日期），在「待办 / 已办」两个列表间切换，支持完成、删除、清空已办。
// 数据存本地 storage（storage.setToolCache('todo', …)），无后端。逾期/今天/临近以颜色标记，作视觉提醒。
const tools = require('../../../data/tools');
const storage = require('../../../utils/storage');

const TOOL_ID = 'todo';

function pad(n) { return (n < 10 ? '0' : '') + n; }
function fmt(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function todayStr() { const n = new Date(); return fmt(n); }

// 给未完成项打状态标记：overdue 逾期 / today 今天 / soon 7 天内 / future 更晚 / nodue 无截止
function statusOf(item, today) {
  if (item.done) return '';
  if (!item.due) return 'nodue';
  if (item.due < today) return 'overdue';
  if (item.due === today) return 'today';
  const t = new Date(today.replace(/-/g, '/')).getTime();
  const d = new Date(item.due.replace(/-/g, '/')).getTime();
  const diff = Math.round((d - t) / 86400000);
  return diff <= 7 ? 'soon' : 'future';
}

Page({
  data: {
    tab: 'todo',            // todo=待办 / done=已办
    text: '',               // 输入框内容
    due: '',                // 已选截止日期
    todoList: [],
    doneList: [],
    today: '',
    isFavorite: false,
    copiedItem: ''
  },

  onLoad() { this.refreshFavorite(); this.load(); },
  onShow() { this.refreshFavorite(); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },

  // 读取本地缓存并计算展示态
  load() {
    const cache = storage.getToolCache(TOOL_ID) || {};
    const items = Array.isArray(cache.items) ? cache.items : [];
    this._items = items;
    this.render();
  },

  persist() { storage.setToolCache(TOOL_ID, { items: this._items }); },

  // 依据当前 _items 重建待办/已办两个列表（含状态标记、截止文案与排序）
  render() {
    const today = todayStr();
    const t = new Date(today.replace(/-/g, '/')).getTime();
    const withStatus = this._items.map(it => {
      const status = statusOf(it, today);
      let dueLabel = '';
      if (!it.done && it.due) {
        const diff = Math.round((new Date(it.due.replace(/-/g, '/')).getTime() - t) / 86400000);
        if (diff < 0) dueLabel = '已逾期 ' + (-diff) + ' 天 · ' + it.due;
        else if (diff === 0) dueLabel = '今天到期';
        else dueLabel = diff + ' 天后 · ' + it.due;
      }
      return { ...it, status, dueLabel };
    });
    const todoList = withStatus.filter(it => !it.done).sort((a, b) => {
      // 有截止的先排且逾期靠前；无截止的按创建时间新→旧垫底
      if (!a.due && !b.due) return b.createdAt - a.createdAt;
      if (!a.due) return 1;
      if (!b.due) return -1;
      return a.due < b.due ? -1 : a.due > b.due ? 1 : 0;
    });
    const doneList = withStatus.filter(it => it.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));
    this.setData({ today, todoList, doneList });
  },

  onInput(e) { this.setData({ text: e.detail.value }); },
  onDue(e) { this.setData({ due: e.detail.value }); },
  clearDue() { this.setData({ due: '' }); },

  addTodo() {
    const text = this.data.text.trim();
    if (!text) { wx.showToast({ title: '请先写点什么', icon: 'none' }); return; }
    const now = Date.now();
    this._items.unshift({
      id: 't' + now + Math.floor(Math.random() * 1000),
      text,
      due: this.data.due || '',
      done: false,
      createdAt: now,
      doneAt: 0
    });
    this.setData({ text: '', due: '' });
    this.persist();
    this.render();
    wx.showToast({ title: '已添加', icon: 'success' });
  },

  switchTab(e) { this.setData({ tab: e.currentTarget.dataset.tab }); },

  // 勾选 / 取消完成
  toggleDone(e) {
    const id = e.currentTarget.dataset.id;
    const item = this._items.find(it => it.id === id);
    if (!item) return;
    item.done = !item.done;
    item.doneAt = item.done ? Date.now() : 0;
    this.persist();
    this.render();
  },

  removeItem(e) {
    const id = e.currentTarget.dataset.id;
    this._items = this._items.filter(it => it.id !== id);
    this.persist();
    this.render();
  },

  // 清空所有已完成
  clearDone() {
    if (!this.data.doneList.length) { wx.showToast({ title: '还没有已完成项', icon: 'none' }); return; }
    wx.showModal({
      title: '清空已办',
      content: '确定删除所有已完成的待办吗？',
      confirmColor: '#D84C65',
      success: res => {
        if (!res.confirm) return;
        this._items = this._items.filter(it => !it.done);
        this.persist();
        this.render();
      }
    });
  },

  // 长按复制待办内容
  copyItem(e) {
    const text = e.currentTarget.dataset.text;
    if (!text) return;
    storage.copyAndFlash(text, this, 'copiedItem', 1200, text);
  },

  toggleFavorite() {
    const tool = tools.find(item => item.id === TOOL_ID);
    if (!tool) { wx.showToast({ title: '工具配置不存在', icon: 'none' }); return; }
    try {
      const result = storage.toggleFavorite(tool);
      this.setData({ isFavorite: result.added });
      wx.showToast({ title: result.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  }
});
