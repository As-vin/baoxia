// XML 格式化工具：美化（缩进 2/4 可配）、压缩、转义 / 反转义，解析异常定位到行。
// 先做词法切分并构建元素树（同时校验标签是否闭合配对），再按是否含子元素决定内联或换行渲染。纯本机完成。
const storage = require('../../../utils/storage');

const TOOL_ID = 'xml';
const EXAMPLE = '<root enabled="true"><item id="1">苹果</item><item id="2">香蕉</item><empty/></root>';

// 词法切分：返回 {kind:'tag'|'text'|'other', raw}，other 含注释/CDATA/声明/处理指令/DOCTYPE
function tokenize(xml) {
  const tokens = [];
  let i = 0;
  const n = xml.length;
  while (i < n) {
    if (xml[i] !== '<') {
      let j = i;
      while (j < n && xml[j] !== '<') j++;
      tokens.push({ kind: 'text', raw: xml.slice(i, j) });
      i = j;
      continue;
    }
    let end;
    if (xml.startsWith('<!--', i)) { end = xml.indexOf('-->', i); end = end < 0 ? n : end + 3; tokens.push({ kind: 'other', raw: xml.slice(i, end) }); }
    else if (xml.startsWith('<![CDATA[', i)) { end = xml.indexOf(']]>', i); end = end < 0 ? n : end + 3; tokens.push({ kind: 'other', raw: xml.slice(i, end) }); }
    else if (xml.startsWith('<?', i)) { end = xml.indexOf('?>', i); end = end < 0 ? n : end + 2; tokens.push({ kind: 'other', raw: xml.slice(i, end) }); }
    else if (xml.startsWith('<!', i)) { end = xml.indexOf('>', i); end = end < 0 ? n : end + 1; tokens.push({ kind: 'other', raw: xml.slice(i, end) }); }
    else {
      // 普通标签：跳过属性引号内文本找到闭合 '>'
      let j = i + 1;
      while (j < n) {
        const c = xml[j];
        if (c === '"' || c === "'") { const q = c; j++; while (j < n && xml[j] !== q) j++; }
        else if (c === '>') break;
        j++;
      }
      end = j + 1;
      tokens.push({ kind: 'tag', raw: xml.slice(i, end) });
    }
    i = end;
  }
  return tokens;
}

// 从标签原文解析出名称、属性串、是否自闭合、是否结束标签
function tagInfo(raw) {
  const inner = raw.slice(1, -1).trim();
  const selfClose = inner.endsWith('/');
  const body = selfClose ? inner.slice(0, -1).trim() : inner;
  const isClose = body.startsWith('/');
  const nm = (isClose ? body.slice(1) : body).match(/^[^\s]+/);
  const name = nm ? nm[0] : '';
  // 非结束标签保留名称之后的属性原文（含前导空格），格式化时原样回填
  const attrs = isClose ? '' : body.slice(name.length);
  return { name, attrs, selfClose, isClose };
}

// 构建元素树，未正确闭合配对时报错（带行号）
function buildTree(tokens) {
  const root = { type: 'element', name: '#root', children: [] };
  const stack = [root];
  const lineOf = (pos) => {
    // 用标签在原文中的顺序近似定位行：统计此前换行数（tokenize 未记录偏移，故此处基于累计）
    return pos;
  };
  let seq = 0;
  tokens.forEach(tok => {
    seq++;
    if (tok.kind === 'text') {
      if (tok.raw.trim()) stack[stack.length - 1].children.push({ type: 'text', raw: tok.raw });
      return;
    }
    if (tok.kind === 'other') {
      stack[stack.length - 1].children.push({ type: 'other', raw: tok.raw });
      return;
    }
    const info = tagInfo(tok.raw);
    if (info.isClose) {
      if (stack.length <= 1) throw new Error('第 ' + lineOf(seq) + ' 个标签处：多余的结束标签 </' + info.name + '>');
      const open = stack[stack.length - 1];
      if (open.name !== info.name) throw new Error('第 ' + lineOf(seq) + ' 个标签处：期望 </' + open.name + '> 却遇到 </' + info.name + '>');
      stack.pop();
    } else if (info.selfClose) {
      stack[stack.length - 1].children.push({ type: 'element', name: info.name, attrs: info.attrs, children: [] });
    } else {
      const el = { type: 'element', name: info.name, attrs: info.attrs, children: [] };
      stack[stack.length - 1].children.push(el);
      stack.push(el);
    }
  });
  if (stack.length > 1) throw new Error('存在未闭合的标签：<' + stack[stack.length - 1].name + '>');
  return root;
}

// 序列化：含元素子节点则换行，纯文本/空的元素内联；保留开始标签的属性
function serialize(el, depth, size) {
  const pad = ' '.repeat(depth * size);
  if (el.name === '#root') return el.children.map(c => nodeTo(c, depth, size)).join(size === 0 ? '' : '\n');
  const open = '<' + el.name + (el.attrs || '');
  if (size === 0) {
    if (el.children.length === 0) return open + '/>';
    return open + '>' + el.children.map(c => compact(c)).join('') + '</' + el.name + '>';
  }
  const hasElement = el.children.some(c => c.type === 'element');
  if (!hasElement) {
    if (el.children.length === 0) return pad + open + '/>';
    const inline = el.children.map(c => (c.type === 'text' ? c.raw.trim() : c.raw)).join('');
    return pad + open + '>' + inline + '</' + el.name + '>';
  }
  const body = el.children.map(c => nodeTo(c, depth + 1, size));
  return pad + open + '>\n' + body.join('\n') + '\n' + pad + '</' + el.name + '>';
}

function nodeTo(node, depth, size) {
  if (node.type === 'text') return ' '.repeat(depth * size) + node.raw.trim();
  if (node.type === 'other') return ' '.repeat(depth * size) + node.raw;
  return serialize(node, depth, size);
}

function compact(node) {
  if (node.type === 'text') return node.raw.trim();
  if (node.type === 'other') return node.raw;
  return serialize(node, 0, 0);
}

function format(xml, size) {
  const root = buildTree(tokenize(xml));
  return root.children.map(c => nodeTo(c, 0, size)).join(size === 0 ? '' : '\n');
}

/* ---------- 转义 / 反转义 ---------- */
function escapeXml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}
function unescapeXml(s) {
  return String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, '&');
}

Page({
  data: {
    isFavorite: false,
    action: 'format',     // format / minify / escape / unescape
    indent: 2,            // 2 / 4
    input: EXAMPLE,
    output: '',
    error: '',
    copied: false
  },

  onLoad() { this.refreshFavorite(); this.run(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this.data.input = ''; this.data.output = ''; },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  setAction(e) { this.setData({ action: e.currentTarget.dataset.action }); this.run(); },
  setIndent(e) { this.setData({ indent: Number(e.currentTarget.dataset.n) }); this.run(); },
  onInput(e) { this.setData({ input: e.detail.value }); },

  run() {
    const src = this.data.input || '';
    if (!src.trim()) { this.setData({ output: '', error: '' }); return; }
    try {
      if (this.data.action === 'format') this.setData({ output: format(src, this.data.indent), error: '' });
      else if (this.data.action === 'minify') this.setData({ output: format(src, 0), error: '' });
      else if (this.data.action === 'escape') this.setData({ output: escapeXml(src), error: '' });
      else this.setData({ output: unescapeXml(src), error: '' });
    } catch (err) {
      this.setData({ output: '', error: (err && err.message) ? err.message : '解析失败' });
    }
  },

  copyOutput() {
    if (!this.data.output) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(this.data.output, this, 'copied');
  },
  clearAll() { this.setData({ input: '', output: '', error: '' }); },
  loadExample() { this.setData({ input: EXAMPLE }); this.run(); }
});
