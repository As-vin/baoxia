// epub-parser：EPUB 文档结构解析引擎（纯 JS，依赖 utils/zip-reader）。
// 职责边界：把 EPUB 二进制解析为「书名 + 章节列表（rich-text 节点数组）」，不处理任何 UI/缓存。
// 流程：ZIP → META-INF/container.xml 定位 OPF → manifest/spine 得到阅读顺序 → 逐章 XHTML 转 rich-text 节点。
// 已知取舍：内嵌图片不渲染（需落盘临时文件与相对路径映射，复杂度高），以「［图片］」占位；
// 加密 EPUB（DRM）不支持；CSS 样式忽略，仅保留标题层级与加粗/斜体的阅读体验。
const zip = require('./zip-reader');

/* ---------------- 路径工具：OPF 内 href 多为相对路径 ---------------- */

// 拼接基础目录与相对 href，处理 ./ 与 ../ 与查询串
function resolveHref(basePath, href) {
  const clean = href.split('#')[0].replace(/^\.\//, '');
  if (clean.charAt(0) === '/') return clean.slice(1);
  const segs = basePath.split('/');
  segs.pop(); // 去掉文件名，保留目录
  clean.split('/').forEach(function (s) {
    if (s === '.' || s === '') return;
    if (s === '..') { if (segs.length) segs.pop(); return; }
    segs.push(s);
  });
  return segs.join('/');
}

/* ---------------- XML 小工具：仅取 EPUB 需要的属性/文本 ---------------- */

function attr(xml, name) {
  const m = xml.match(new RegExp(name + '\\s*=\\s*"([^"]*)"')) || xml.match(new RegExp(name + "\\s*=\\s*'([^']*)'"));
  return m ? m[1] : '';
}

function decodeEntities(s) {
  return s
    .replace(/&#x([0-9a-fA-F]+);/g, function (_, h) { return String.fromCodePoint(parseInt(h, 16)); })
    .replace(/&#(\d+);/g, function (_, d) { return String.fromCodePoint(Number(d)); })
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
}

/* ---------------- XHTML → rich-text 节点 ---------------- */

// 块级标签：遇到即开一个新块；h1-h6 记录级别用于字号
const BLOCK_RE = /^(p|div|h[1-6]|blockquote|li|br|section|article|header|footer|body|ul|ol)$/;
// 需整块跳过内容的标签（样式与脚本对阅读无用）
const SKIP_RE = /^(script|style|head|svg|video|audio|iframe)$/;

// 极简流式解析：标签栈驱动，输出 [{name:'div',attrs:{class},children}] 结构
function htmlToNodes(html) {
  const blocks = [];
  let cur = null; // 当前块 { level, inlines: [ {text|bold|italic|img} ] }
  const skipStack = [];
  const tokens = html.split(/(<[^>]+>)/);
  let inlineStyle = {};
  function flush() {
    if (cur && (cur.text || cur.imgCount)) blocks.push(cur);
    cur = { level: 0, text: '', imgCount: 0, bold: false };
  }
  flush();
  for (let i = 0; i < tokens.length; i++) {
    const tk = tokens[i];
    if (!tk) continue;
    if (tk.charAt(0) === '<') {
      const close = tk.charAt(1) === '/';
      const name = (tk.match(/^<\/?\s*([a-zA-Z][a-zA-Z0-9]*)/) || [])[1];
      if (!name) continue;
      const low = name.toLowerCase();
      if (close) {
        const top = skipStack.length && skipStack[skipStack.length - 1];
        if (top === low) { skipStack.pop(); continue; }
        if (low === 'strong' || low === 'b') { if (cur) cur.bold = false; inlineStyle = {}; continue; }
        if (BLOCK_RE.test(low)) { flush(); }
        continue;
      }
      // 开标签
      if (skipStack.length) {
        // 处于跳过区：仍需追踪嵌套以便正确弹出
        skipStack.push(low);
        if (tk.charAt(tk.length - 2) === '/') skipStack.pop();
        continue;
      }
      if (SKIP_RE.test(low)) { skipStack.push(low); continue; }
      if (low === 'img') { cur.imgCount++; continue; }
      const hm = low.match(/^h([1-6])$/);
      if (hm) { flush(); cur.level = Number(hm[1]); continue; }
      if (low === 'p' || low === 'div' || low === 'blockquote' || low === 'li') { flush(); continue; }
      if (low === 'br') { cur.text += '\n'; continue; }
      if (low === 'strong' || low === 'b') { cur.bold = true; continue; }
    } else if (!skipStack.length) {
      // 文本节点：压缩源码换行（中文书常见每句换行），保留段落切分由块标签负责
      const t = decodeEntities(tk).replace(/\s+/g, ' ');
      cur.text += t;
    }
  }
  flush();
  return blocks.filter(function (b) { return b.text.trim() || b.imgCount; });
}

// 块列表 → rich-text nodes；标题按级别分档字号，正文两端对齐
function blocksToRichNodes(blocks) {
  const SIZE = { 1: '20', 2: '18', 3: '17', 4: '16', 5: '15', 6: '14' };
  const children = [];
  blocks.forEach(function (b) {
    const inner = [];
    if (b.imgCount) inner.push({ type: 'text', text: '［图片］', props: { style: 'color:#9AA1B1;' } });
    if (b.text.trim()) {
      inner.push({
        type: 'text',
        text: b.text.trim(),
        props: { style: b.bold || b.level ? 'font-weight:bold;' : '' }
      });
    }
    children.push({
      name: 'div',
      attrs: {
        style: 'font-size:' + (b.level ? SIZE[String(b.level)] || '16' : '15') + 'px;'
          + 'line-height:1.75;margin:0 0 14px 0;'
          + (b.level ? 'font-weight:bold;' : 'text-align:justify;')
          + 'color:#172033;word-break:break-all;'
      },
      children: inner
    });
  });
  return children;
}

/* ---------------- 顶层：解析一本 EPUB ---------------- */

// ArrayBuffer → { title, author, chapters: [{label, nodes, plain, paras}] }
// paras：按段落拆分的 [{text, level}]，供页面用 <text user-select> 分段渲染（支持长按选复制）
function parseEpub(buffer) {
  const z = zip.openZip(buffer);
  // 1. container.xml 定位 OPF；少数书无此文件，退回找唯一 .opf
  let opfPath = null;
  const container = z.file('META-INF/container.xml');
  if (container) {
    const m = container.match(/full-path\s*=\s*"([^"]+)"/);
    if (m) opfPath = m[1];
  }
  if (!opfPath) {
    const cand = z.entries.filter(function (e) { return /\.opf$/i.test(e.name); });
    if (!cand.length) throw new Error('未找到 OPF 索引，可能不是标准 EPUB');
    opfPath = cand[0].name;
  }
  const opf = z.file(opfPath);
  if (!opf) throw new Error('OPF 索引无法读取（解压失败或加密）');
  // 2. metadata
  const titleM = opf.match(/<dc:title[^>]*>([\s\S]*?)<\/dc:title>/i) || opf.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const authorM = opf.match(/<dc:creator[^>]*>([\s\S]*?)<\/dc:creator>/i);
  const title = decodeEntities((titleM && titleM[1]) || '未命名书籍').trim();
  const author = decodeEntities((authorM && authorM[1]) || '').trim();
  // 3. manifest：id → {href, media}
  const manifest = {};
  (opf.match(/<item[\s\S]*?\/?>/g) || []).forEach(function (tag) {
    const id = attr(tag, 'id');
    const href = attr(tag, 'href');
    const media = attr(tag, 'media-type');
    if (id && href) manifest[id] = { href: resolveHref(opfPath, href), media: media };
  });
  // 4. spine 阅读顺序；无 itemref 时退化为全部 xhtml 按包内顺序
  let itemIds = (opf.match(/<itemref[^>]*idref\s*=\s*"([^"]+)"/g) || [])
    .map(function (t) { return attr(t, 'idref'); });
  if (!itemIds.length) {
    itemIds = Object.keys(manifest).filter(function (id) { return /xhtml|html/.test(manifest[id].media); });
  }
  // 5. 目录标签（NCX navMap 或 nav epub-toc），用于章节命名；找不到则「第 N 节」
  const labels = {};
  Object.keys(manifest).forEach(function (id) {
    const it = manifest[id];
    if (!/ncx/.test(it.media)) return;
    const ncx = z.file(it.href);
    if (!ncx) return;
    (ncx.match(/<navPoint[\s\S]*?<\/navPoint>/g) || []).forEach(function (np) {
      const src = (np.match(/src\s*=\s*"([^"?#]+)/) || [])[1];
      const label = decodeEntities((np.match(/<text>([\s\S]*?)<\/text>/) || [])[1] || '').trim();
      if (src && label) labels[src.split('/').pop()] = label;
    });
  });
  const chapters = [];
  itemIds.forEach(function (id) {
    const it = manifest[id];
    if (!it || !/xhtml|html/.test(it.media)) return;
    const xhtml = z.file(it.href);
    if (xhtml == null) return; // 缺失资源跳过而非整体失败：部分书 spine 指向可选内容
    const blocks = htmlToNodes(xhtml);
    const nodes = blocksToRichNodes(blocks);
    if (!nodes.length) return; // 纯图片封面等空章不进入列表
    const fname = it.href.split('/').pop();
    const plain = blocks.map(function (b) { return b.text.trim() + (b.imgCount ? '［图片］' : ''); }).filter(Boolean).join('\n');
    const paras = blocks.map(function (b) {
      const t = (b.text.trim() + (b.imgCount ? '［图片］' : '')).trim();
      return { text: t, level: b.level || 0 };
    }).filter(function (p) { return p.text; });
    chapters.push({
      label: labels[fname] || ('第 ' + (chapters.length + 1) + ' 节'),
      nodes: nodes,
      plain: plain,
      paras: paras
    });
  });
  if (!chapters.length) throw new Error('未能解析出任何章节内容');
  return { title: title, author: author, chapters: chapters };
}

module.exports = { parseEpub: parseEpub };
