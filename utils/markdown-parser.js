// 轻量 Markdown 解析器：把 Markdown 文本解析为 rich-text 可用的 nodes 结构，仅服务「Markdown 预览」工具页。
// 设计取舍：不支持脚注/表格对齐/HTML 内联等扩展语法，覆盖标题、列表、引用、代码块、
// 分割线、粗斜体、行内代码、链接图片足够写接口文档与笔记；零依赖、逐行为主的两段式解析。

/* ---------- 块级解析 ---------- */

// 主入口：markdown 文本 → 块数组（每块已带渲染 class 与行内节点）。
function parseBlocks(src) {
  const lines = (src || '').replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // 围栏代码块：``` 开始，遇到闭合 ``` 或文末结束，内部原文不解析
    if (/^```/.test(line)) {
      const lang = line.slice(3).trim();
      const code = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i])) { code.push(lines[i]); i += 1; }
      i += 1; // 跳过闭合围栏
      blocks.push({ type: 'code', lang, text: code.join('\n') });
      continue;
    }

    // 标题：# ~ ######
    const heading = line.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      blocks.push({ type: 'heading', level: heading[1].length, children: parseInline(heading[2]) });
      i += 1;
      continue;
    }

    // 分割线：三个以上 - * _ 单独成行
    if (/^\s*([-*_])\s*(\1\s*){2,}$/.test(line) && !/^[\s]*$/.test(line)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // 引用块：连续 > 行合并，内部递归行内解析
    if (/^>\s?/.test(line)) {
      const quote = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        quote.push(lines[i].replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'quote', children: parseInline(quote.join(' ')) });
      continue;
    }

    // 无序/有序列表：连续同类型行归为一组，支持一级嵌套缩进
    if (/^\s*([-*+]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\.\s+/.test(line);
      const items = [];
      while (i < lines.length && /^\s*([-*+]|\d+\.)\s+/.test(lines[i])) {
        const text = lines[i].replace(/^\s*([-*+]|\d+\.)\s+/, '');
        const nested = /^\s{2,}/.test(lines[i]); // 缩进列表项归并到上一项，移动端不做深层树
        if (nested && items.length) {
          items[items.length - 1].children = items[items.length - 1].children.concat(parseInline(' ' + text));
        } else {
          items.push({ type: 'li', children: parseInline(text) });
        }
        i += 1;
        // 列表项内的续行（非空且不是新列表项）拼进当前项
        while (i < lines.length && lines[i].trim() && !/^\s*([-*+]|\d+\.)\s+/.test(lines[i]) && !/^```|^(#{1,6})\s|^>\s?/.test(lines[i]) && /^\s/.test(lines[i])) {
          items[items.length - 1].children = items[items.length - 1].children.concat(parseInline(' ' + lines[i].trim()));
          i += 1;
        }
      }
      blocks.push({ type: ordered ? 'ol' : 'ul', items });
      continue;
    }

    // 空行：跳过（块间距由渲染样式负责）
    if (!line.trim()) { i += 1; continue; }

    // 普通段落：连续非空非特殊行合并
    const para = [line];
    i += 1;
    while (i < lines.length && lines[i].trim() &&
      !/^```|^(#{1,6})\s|^>\s?|^\s*([-*+]|\d+\.)\s+|^\s*([-*_])\s*(\1\s*){2,}$/.test(lines[i])) {
      para.push(lines[i]);
      i += 1;
    }
    blocks.push({ type: 'p', children: parseInline(para.join('\n')) });
  }
  return blocks;
}

/* ---------- 行内解析 ---------- */

// 行内语法按优先级扫描：代码 > 图片 > 链接 > 粗体 > 斜体 > 删除线；其余按原文。
// 实现方式：游标扫描 + 匹配失败回退逐字收集，避免多重正则替换互相干扰。
function parseInline(text) {
  const nodes = [];
  const src = text || '';
  let i = 0;
  let plain = '';
  const flush = () => { if (plain) { nodes.push({ type: 'text', text: plain }); plain = ''; } };

  while (i < src.length) {
    const rest = src.slice(i);
    let m;

    // 行内代码：`code`（内部不再解析任何语法）
    if ((m = rest.match(/^`([^`]+)`/))) {
      flush();
      nodes.push({ type: 'icode', text: m[1] });
      i += m[0].length;
      continue;
    }

    // 图片：![alt](url)
    if ((m = rest.match(/^!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/))) {
      flush();
      nodes.push({ type: 'image', text: m[1] || '图片', url: m[2] });
      i += m[0].length;
      continue;
    }

    // 链接：[text](url)，url 仅展示不跳转（预览器场景点击无意义跳转）
    if ((m = rest.match(/^\[([^\]]+)\]\(([^)\s]+)[^)]*\)/))) {
      flush();
      nodes.push({ type: 'link', text: m[1] });
      i += m[0].length;
      continue;
    }

    // 粗体：**text**
    if ((m = rest.match(/^\*\*([^*]+)\*\*/))) {
      flush();
      nodes.push({ type: 'strong', children: parseInline(m[1]) });
      i += m[0].length;
      continue;
    }

    // 删除线：~~text~~
    if ((m = rest.match(/^~~([^~]+)~~/))) {
      flush();
      nodes.push({ type: 'del', children: parseInline(m[1]) });
      i += m[0].length;
      continue;
    }

    // 斜体：*text*（要求内容不含 *，降低误判）
    if ((m = rest.match(/^\*([^*]+)\*/))) {
      flush();
      nodes.push({ type: 'em', children: parseInline(m[1]) });
      i += m[0].length;
      continue;
    }

    plain += src[i];
    i += 1;
  }
  flush();
  return nodes;
}

/* ---------- 输出 rich-text nodes ---------- */

// rich-text nodes 规范：name=标签、class=样式类、children=子节点；文本节点用 { type:'text', text }。
// 段落换行符转成 <br> 由页面样式控制，这里保持纯文本。
function toRichNodes(blocks) {
  const style = (cls) => ({ name: 'div', class: cls });
  return blocks.map(block => {
    if (block.type === 'code') {
      const pre = style('md-pre');
      pre.children = [{ type: 'text', text: block.text }];
      return pre;
    }
    if (block.type === 'hr') return style('md-hr');
    if (block.type === 'quote') {
      const q = style('md-quote');
      q.children = inlineToNodes(block.children);
      return q;
    }
    if (block.type === 'ul' || block.type === 'ol') {
      const ul = style('md-' + block.type);
      ul.children = block.items.map(item => {
        const li = { name: 'li', class: 'md-li' };
        li.children = inlineToNodes(item.children);
        return li;
      });
      return ul;
    }
    if (block.type === 'heading') {
      const h = style('md-h md-h' + block.level);
      h.children = inlineToNodes(block.children);
      return h;
    }
    const p = style('md-p');
    p.children = inlineToNodes(block.children);
    return p;
  });
}

// 行内节点 → rich-text 子节点（class 对应页面 wxss 的 md-* 样式）
function inlineToNodes(inlines) {
  return (inlines || []).map(node => {
    if (node.type === 'text') return { type: 'text', text: node.text };
    if (node.type === 'icode') return { name: 'span', class: 'md-icode', children: [{ type: 'text', text: node.text }] };
    if (node.type === 'image') return { name: 'span', class: 'md-img', children: [{ type: 'text', text: '🖼 ' + node.text }] };
    if (node.type === 'link') return { name: 'span', class: 'md-link', children: [{ type: 'text', text: node.text }] };
    const tagMap = { strong: 'md-strong', em: 'md-em', del: 'md-del' };
    return { name: 'span', class: tagMap[node.type] || 'md-p', children: inlineToNodes(node.children) };
  });
}

// 一步到位：markdown → rich-text nodes
function render(src) {
  return toRichNodes(parseBlocks(src));
}

module.exports = { parseBlocks, parseInline, toRichNodes, render };
