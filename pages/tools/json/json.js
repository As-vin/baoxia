// JSON 工具页面：只处理 JSON 业务，不把逻辑写进首页。
// 能力：格式化 / 压缩JSON / 格式校验（Toast 弹出）+ 语法高亮 + 可折叠树视图 + 统计信息。
const tools = require('../../../data/tools');
const storage = require('../../../utils/storage');

// 载入示例与首次进入的默认输入共用同一份内容，保证两者完全一致（单一数据源）。
const EXAMPLE_JSON = `{
  "name": "藏宝侠",
  "version": "1.0.0",
  "features": ["格式化", "压缩", "校验"]
}`;

// 高亮 token 类型 → 配色 class 后缀的映射（token 由 tokenize / buildTreeLines 产出）。
const TOKEN_CLASS = {
  brace: 'brace', bracket: 'bracket', colon: 'colon', comma: 'comma', space: 'space',
  key: 'key', string: 'string', number: 'number', bool: 'bool', null: 'null'
};

// 文本视图行首缩进封顶空格数：超出后不再增加 padding，避免深层嵌套把内容挤出视口。
const MAX_INDENT_SPACES = 30;

// 树视图缩进封顶层级与单次渲染行数上限：保护视口布局与 setData 性能。
const MAX_INDENT_LEVEL = 15;
const MAX_TREE_LINES = 2000;

// 递归统计：总节点数、键值对数、数组元素数、最大层级深度。
function collectStats(value, depth, acc) {
  acc.nodes += 1;
  acc.depth = Math.max(acc.depth, depth);
  if (Array.isArray(value)) {
    acc.items += value.length;
    value.forEach(function (child) { collectStats(child, depth + 1, acc); });
  } else if (value && typeof value === 'object') {
    const keys = Object.keys(value);
    acc.pairs += keys.length;
    keys.forEach(function (key) { collectStats(value[key], depth + 1, acc); });
  }
  return acc;
}

// 字节数友好展示：<1KB 按 B，否则保留一位小数的 KB。
function formatSize(bytes) {
  return bytes < 1024 ? bytes + ' B' : (bytes / 1024).toFixed(1) + ' KB';
}

// 逐字符扫描 JSON 文本做词法切分（轻量状态机，不依赖后端与正则整体匹配）。
// 为什么不用整体正则：字符串值内可能出现 {} " 等字符，只有跟踪引号与转义才能正确断句。
// 返回行数组，每行为 token 数组：{ t: 类型, s: 文本, lead: 前导空格数 }；
// lead 保留美化文本的空格节奏（如冒号后的一个空格）。
function tokenize(text) {
  const lines = [];
  let tokens = [];
  let i = 0;
  let expectKey = false; // 刚进入对象或读完一个成员，此时双引号字符串应判定为「键」
  const stack = [];      // 括号栈：'o' 对象 / 'a' 数组，用于逗号后判断下一个字符串是否为键
  while (i < text.length) {
    // 记录下一个 token 的前导空格数（仅行内空格/制表符，行首缩进由渲染层处理）
    let lead = 0;
    while (i < text.length && (text[i] === ' ' || text[i] === '\t')) { lead += 1; i += 1; }
    const ch = text[i];
    if (ch === undefined) break;
    if (ch === '\n') {
      lines.push(tokens);
      tokens = [];
      i += 1;
      continue;
    }
    if (ch === '"') {
      // 扫描完整字符串（含 \" 转义），根据上下文判定 key 或 string
      let j = i + 1;
      while (j < text.length) {
        if (text[j] === '\\') { j += 2; continue; }
        if (text[j] === '"') { j += 1; break; }
        j += 1;
      }
      const raw = text.slice(i, j);
      let k = j;
      while (k < text.length && (text[k] === ' ' || text[k] === '\t')) k += 1;
      const isKey = expectKey && text[k] === ':';
      tokens.push({ t: isKey ? 'key' : 'string', s: raw, lead });
      // 键消费掉 expectKey；值消费后等待下一个逗号或闭括号
      expectKey = false;
      i = j;
      continue;
    }
    if (ch === '{') { stack.push('o'); expectKey = true; tokens.push({ t: 'brace', s: '{', lead }); i += 1; continue; }
    if (ch === '[') { stack.push('a'); expectKey = false; tokens.push({ t: 'bracket', s: '[', lead }); i += 1; continue; }
    if (ch === '}' || ch === ']') { stack.pop(); expectKey = false; tokens.push({ t: 'brace', s: ch, lead }); i += 1; continue; }
    if (ch === ':') { tokens.push({ t: 'colon', s: ':', lead }); i += 1; continue; }
    if (ch === ',') {
      tokens.push({ t: 'comma', s: ',', lead });
      // 对象内逗号后的下一个字符串成员一定是键；数组内则是普通值
      expectKey = stack[stack.length - 1] === 'o';
      i += 1;
      continue;
    }
    // 裸词：归一化为 number / bool / null，保证渲染时命中对应配色 class
    let j = i;
    while (j < text.length && ', \n\r\t:{}\[\]'.indexOf(text[j]) < 0) j += 1;
    const word = text.slice(i, j);
    const type = word === 'true' || word === 'false' ? 'bool' : (word === 'null' ? 'null' : 'number');
    tokens.push({ t: type, s: word, lead });
    i = j;
    continue;
  }
  if (tokens.length) { lines.push(tokens); }
  return lines;
}

Page({
  data: {
    // 默认示例首次进入即可体验（规范 5.1 默认值友好）
    inputText: EXAMPLE_JSON,
    outputText: '',
    mode: 'pretty', // 当前结果形态：pretty 展示可折叠树 / compact 展示单行高亮文本
    isFavorite: false,
    copied: false,
    // 统计信息：null 表示暂无结果，不展示统计条
    stats: null,
    // 高亮文本视图数据（压缩模式使用）：token 逐段着色的行数组
    textLines: [],
    // 可折叠树视图数据（格式化模式使用）：行数组 + 折叠状态字典（key 为容器行号，true 表示已折叠）
    treeLines: [],
    collapsed: {},
    treeTruncated: false
  },

  onLoad() {
    this.refreshFavorite();
    this.formatJson(); // 初始示例格式化一次，方便首次体验。
  },

  onShow() {
    this.refreshFavorite();
  },

  onUnload() {
    // 页面销毁时清理实例中的临时数据，不在 unload 生命周期调用 setData。
    // 下次打开会创建新的页面实例；收藏是持久化数据，不在这里清除。
    this.data.inputText = '';
    this.data.outputText = '';
  },

  refreshFavorite() {
    this.setData({ isFavorite: storage.isFavorite('json') });
  },

  onInput(e) {
    this.setData({ inputText: e.detail.value });
  },

  // 格式化：美化缩进后在高亮结果区展示。
  formatJson() {
    this.processJson('pretty');
  },

  // 压缩JSON：去除空白压成单行，同样在高亮结果区展示。
  minifyJson() {
    this.processJson('compact');
  },

  // 格式校验：结果以 Toast 弹出并自动消失，成功绿色图标、失败红色图标，不占用消息条与结果区。
  validateJson() {
    const source = (this.data.inputText || '').trim();
    if (!source) {
      wx.showToast({ title: '请先输入JSON', icon: 'none' });
      return;
    }
    try {
      JSON.parse(source);
      wx.showToast({ title: 'JSON 格式正确', icon: 'success' });
    } catch (e) {
      // icon:'error' 即红色叉号；失败原因完整文案用弹窗承载，Toast 标题放不下长错误信息
      wx.showModal({ title: '格式错误', content: this.makeErrorMessage(e), showCancel: false });
    }
  },

  processJson(mode) {
    const source = (this.data.inputText || '').trim();
    if (!source) {
      wx.showToast({ title: '请先输入JSON', icon: 'none' });
      return;
    }
    try {
      const parsed = JSON.parse(source);
      const result = mode === 'compact' ? JSON.stringify(parsed) : JSON.stringify(parsed, null, 2);
      // 复制内容始终等于处理结果；格式化出可折叠树，压缩出单行高亮文本，视图随 mode 切换。
      this.setData({
        outputText: result,
        mode,
        stats: this.buildStats(parsed, source),
        textLines: this.buildTextLines(result),
        collapsed: {},
        treeLines: this.buildTreeLines(parsed),
        treeTruncated: false
      });
    } catch (e) {
      // 解析失败：清空结果区并弹窗给出可理解的错误提示（规范 5.1 容错处理）
      this.setData({ outputText: '', stats: null, textLines: [], treeLines: [], collapsed: {}, treeTruncated: false });
      wx.showModal({ title: '格式错误', content: this.makeErrorMessage(e), showCancel: false });
    }
  },

  /* ---------- 统计信息 ---------- */

  buildStats(parsed, source) {
    const acc = collectStats(parsed, 0, { nodes: 0, pairs: 0, items: 0, depth: 0 });
    return {
      sizeText: formatSize(source.length), // 以输入字符数近似字节数，本机展示足够
      nodes: acc.nodes,
      pairs: acc.pairs,
      items: acc.items,
      depth: acc.depth + 1
    };
  },

  /* ---------- 高亮结果视图 ---------- */

  // 把 tokenize 的原始 token 流转成视图友好的 class + 换行结构；
  // 行首缩进由 code-line 的 padding 承担，仅行内 lead 保留为空格文本；
  // 行尾补换行符，保证长按连续选行复制时行与行之间不粘连。
  buildTextLines(result) {
    return tokenize(result).map(tokens => {
      const parts = tokens.map((token, idx) => ({
        cls: TOKEN_CLASS[token.t] || 'brace', // 未登记类型兜底用正文色
        lead: idx === 0 ? '' : (token.lead ? ' '.repeat(token.lead) : ''), // 行首 lead 已转为 indent
        text: token.s
      }));
      const last = parts[parts.length - 1];
      if (last) last.text += '\n';
      const indent = tokens.length ? Math.min(tokens[0].lead || 0, MAX_INDENT_SPACES) : 0;
      return { indent, parts };
    });
  },

  /* ---------- 可折叠树视图（格式化模式） ---------- */

  // 递归遍历数据生成行模型：
  // indent 缩进级、tokens 高亮 token 数组、container 是否可折叠、count 容器条目数、
  // summary 折叠后的行内条目摘要（如 { 3 }）、path 从根到本行的祖先容器行号链（用于折叠可见性判断）。
  buildTreeLines(root) {
    const lines = [];

    // tokens 与 depth/path 的组装集中在 push，保证每行元信息一致；
    // 带键的行自动在 keyTok 后插入「冒号+空格」分隔符，避免渲染出 "name""baoxia" 这种粘连行。
    const push = (tokens, depth, container, count, summary, path) => {
      const first = tokens[0];
      const rest = tokens.slice(1);
      const shown = first && first.t === 'key'
        ? [first, { t: 'colon', s: ':' }, { t: 'space', s: ' ' }].concat(rest)
        : tokens;
      lines.push({
        indent: Math.min(depth, MAX_INDENT_LEVEL),
        // 前导空格折进显示文本：行首 lead 被缩进 class 消耗，行内 lead 保持原样；
        // 插入的 space 占位 token 保留自身类型，由 .tok-space 透明样式承载
        tokens: shown.filter(part => part).map(part => ({
          t: part.t,
          s: (part.lead ? ' '.repeat(part.lead) : '') + part.s
        })),
        container: !!container,
        count: count || 0,
        summary: summary || '',
        path
      });
      return lines.length - 1;
    };

    const walk = (value, depth, keyTok, suffixToks, path) => {
      if (Array.isArray(value)) {
        if (value.length === 0) {
          // 空容器用单 token，不标记可折叠，避免渲染出无效箭头
          push([keyTok, { t: 'bracket', s: '[]' }].concat(suffixToks), depth, false, 0, '', path);
          return;
        }
        const idx = push([keyTok, { t: 'bracket', s: '[' }], depth, true, value.length, '[ ' + value.length + ' ]', path);
        value.forEach((child, i) => {
          const isLast = i === value.length - 1;
          walk(child, depth + 1, null, isLast ? [] : [{ t: 'comma', s: ',' }], path.concat(idx));
        });
        push([{ t: 'bracket', s: ']' }].concat(suffixToks), depth, false, 0, '', path);
        return;
      }
      if (value && typeof value === 'object') {
        const keys = Object.keys(value);
        if (keys.length === 0) {
          push([keyTok, { t: 'brace', s: '{}' }].concat(suffixToks), depth, false, 0, '', path);
          return;
        }
        const idx = push([keyTok, { t: 'brace', s: '{' }], depth, true, keys.length, '{ ' + keys.length + ' }', path);
        keys.forEach((key, i) => {
          const isLast = i === keys.length - 1;
          walk(value[key], depth + 1, { t: 'key', s: JSON.stringify(key) },
            isLast ? [] : [{ t: 'comma', s: ',' }], path.concat(idx));
        });
        push([{ t: 'brace', s: '}' }].concat(suffixToks), depth, false, 0, '', path);
        return;
      }
      // 叶子：数字走 tokenize（负数、科学计数法由裸词分支统一判定类型），其余直接构造 token
      let tok;
      if (typeof value === 'boolean') tok = { t: 'bool', s: String(value) };
      else if (value === null) tok = { t: 'null', s: 'null' };
      else if (typeof value === 'string') tok = { t: 'string', s: JSON.stringify(value) };
      else {
        const scanned = tokenize(String(value))[0];
        tok = scanned && scanned[0] ? scanned[0] : { t: 'number', s: String(value) };
      }
      push([keyTok, tok].concat(suffixToks), depth, false, 0, '', path);
    };

    walk(root, 0, null, [], []);
    return lines;
  },

  // 折叠状态变化后重新计算每行 hidden：任一祖先容器被折叠即隐藏本行，只 setData 轻量标记。
  recomputeHidden() {
    const collapsed = this.data.collapsed;
    const setDataMap = {};
    let changed = false;
    let truncated = false;
    this.data.treeLines.forEach((line, idx) => {
      // path 只存祖先容器行号，因此任一祖先被折叠即隐藏本行
      let hidden = line.path.some(p => collapsed[p] === true);
      // 超过渲染上限的行强制隐藏，避免一次渲染过多节点
      if (idx >= MAX_TREE_LINES) { hidden = true; truncated = true; }
      if (line.hidden !== hidden) {
        line.hidden = hidden;
        setDataMap['treeLines[' + idx + '].hidden'] = hidden;
        changed = true;
      }
    });
    if (truncated !== this.data.treeTruncated) {
      setDataMap.treeTruncated = truncated;
      changed = true;
    }
    if (changed) this.setData(setDataMap);
  },

  // 折叠/展开容器行：行统一绑定 tap，非容器行直接忽略；容器行号做 key，0 号根行合法，
  // 因此用「有没有这个属性」判断 toggle
  onToggleNode(e) {
    if (this.data.mode !== 'pretty') return; // 压缩态不存在折叠语义，行点击不响应
    const index = String(e.currentTarget.dataset.index);
    const line = this.data.treeLines[Number(index)];
    if (!line || !line.container) return; // 叶子行不可折叠，点击无副作用
    const collapsed = Object.assign({}, this.data.collapsed);
    if (Object.prototype.hasOwnProperty.call(collapsed, index)) delete collapsed[index];
    else collapsed[index] = true;
    this.setData({ collapsed });
    this.recomputeHidden();
  },

  // 全部展开 / 一级折叠：仅格式化模式可用，压缩模式下按钮置灰、点击给出提示（规范 5.1 即时反馈）
  expandAll() {
    if (this.data.mode !== 'pretty') {
      wx.showToast({ title: '格式化后可用', icon: 'none' });
      return;
    }
    // 展开全部：清空折叠集后重算可见性；树结构本身已在解析时生成，无需重建
    this.setData({ collapsed: {} });
    this.recomputeHidden();
  },

  collapseAll() {
    if (this.data.mode !== 'pretty') {
      wx.showToast({ title: '格式化后可用', icon: 'none' });
      return;
    }
    // 一级折叠：只折叠根的直接子容器，移动端全折叠容易只剩一行、体验差
    const collapsed = {};
    this.data.treeLines.forEach((line, idx) => {
      if (line.container && line.indent <= 1) collapsed[String(idx)] = true;
    });
    // 根行自身不折叠，否则整棵树被收成一行
    delete collapsed['0'];
    this.setData({ collapsed });
    this.recomputeHidden();
  },

  /* ---------- 通用操作 ---------- */

  makeErrorMessage(error) {
    // 不同基础库的错误文案可能不同，直接展示解析器信息，不承诺精确行列定位。
    return 'JSON 格式错误：' + (error && error.message ? error.message : '请检查逗号、引号和括号');
  },

  clearAll() {
    this.setData({
      inputText: '', outputText: '',
      stats: null, textLines: [], treeLines: [], collapsed: {}, treeTruncated: false
    });
  },

  loadExample() {
    // 载入示例与首次进入默认输入完全一致，均来自 EXAMPLE_JSON 单一数据源
    this.setData({
      inputText: EXAMPLE_JSON,
      outputText: '',
      stats: null,
      textLines: [],
      treeLines: [],
      collapsed: {},
      treeTruncated: false
    });
  },

  copyOutput() {
    if (!this.data.outputText) {
      wx.showToast({ title: '没有可复制的结果', icon: 'none' });
      return;
    }
    storage.copyAndFlash(this.data.outputText, this, 'copied');
  },

  toggleFavorite() {
    const tool = tools.find(item => item.id === 'json');
    try {
      const result = storage.toggleFavorite(tool);
      this.setData({ isFavorite: result.added });
      wx.showToast({ title: result.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) {
      wx.showToast({ title: '收藏保存失败', icon: 'none' });
    }
  }
});
