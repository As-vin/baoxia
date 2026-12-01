// bookmark-parser：Netscape 书签文件（bookmarks.html）解析引擎，纯 JS 无依赖，node 可直测。
// 覆盖范围：Chrome / Edge / Firefox / Safari 导出的「保存为网页-仅HTML」标准格式
//   （<!DOCTYPE NETSCAPE-Bookmark-file-1> + DT/A HREF + DT/H3 文件夹 + 嵌套 DL 栈），
// 也兼容普通含链接的 HTML（退化为扁平提取所有 <A HREF>）。
// 输出：{ items:[{title,url,folder,addDate,tags}], folders:[...], netscape:bool }，folder 为「父/子」路径。

// HTML 实体解码：命名常用集 + 数字/十六进制实体
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', hellip: '…' };
function decodeEntities(s) {
  return String(s).replace(/&(#x?[0-9a-fA-F]+|\w+);/g, function (all, body) {
    if (body.charAt(0) === '#') {
      const code = body.charAt(1) === 'x' || body.charAt(1) === 'X'
        ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return isNaN(code) ? all : String.fromCodePoint(code);
    }
    return ENTITIES[body.toLowerCase()] !== undefined ? ENTITIES[body.toLowerCase()] : all;
  });
}

// 从标签文本提取属性：仅取解析需要的几个（HREF/ADD_DATE/TAGS/ICON 等均为 key="value" 形态）
function getAttr(tag, name) {
  const re = new RegExp('\\b' + name + '\\s*=\\s*"([^"]*)"|\\b' + name + '\\s*=\\s*\'([^\']*)\'', 'i');
  const m = tag.match(re);
  return m ? decodeEntities(m[1] !== undefined ? m[1] : m[2]) : '';
}

// 主解析：按「扁平事件流」扫描 A 与 H3 标签——Netscape 格式每个元素独立成行、
// DL 仅作块标记；用 H3 出现顺序 + DL 深度还原本不可靠的嵌套路径已属过度设计，
// 实操书签文件文件夹层级即 H3 顺序，Chrome/Firefox 导出均为「H3 后紧跟 DL 包住其内容」，
// 故用 DL/</DL> 计深栈跟踪当前文件夹路径，可靠且实现简单。
function parseBookmarksHtml(text) {
  const src = String(text || '');
  if (!/<A\s+HREF/i.test(src)) throw new Error('文件中未找到任何书签链接，请确认是浏览器导出的书签 HTML');
  const netscape = /NETSCAPE-Bookmark-file/i.test(src);

  const items = [];
  const folders = [];
  const stack = [];          // 当前文件夹路径栈（每个 DL 一层）
  const seen = {};           // URL 去重（同一文件内重复链接保留首次）
  const pending = { title: '', tags: '' }; // H3 已读但未进入 DL 的文件夹名
  const MAX_ITEMS = 3000;

  // 逐 token 扫描：只关心 <DL>、</DL>、<H3…>text</H3>、<A …>text</A>
  const tokenRe = /<DL[^>]*>|<\/DL>|<H3[^>]*>([\s\S]*?)<\/H3>|<A([^>]*)>([\s\S]*?)<\/A>/gi;
  let m;
  while ((m = tokenRe.exec(src)) !== null) {
    const tok = m[0];
    if (/^<DL/i.test(tok)) {
      // H3 之后紧跟的 DL 是其子树容器；其余 DL（如根）不压入命名层
      if (pending.title) { stack.push(pending.title); pending.title = ''; }
      else if (netscape && stack.length === 0) { /* 根 DL：不入栈 */ }
      else stack.push(''); // 无名层级占位，保持深度对称
      continue;
    }
    if (/^<\/DL>/i.test(tok)) { stack.pop(); continue; }
    if (/^<H3/i.test(tok)) {
      const name = cleanText(m[1]) || '未命名文件夹';
      pending.title = name;
      const path = makePath(stack, name);
      if (folders.indexOf(path) < 0) folders.push(path);
      continue;
    }
    // A 链接
    const url = getAttr(m[2], 'HREF').trim();
    if (!url || items.length >= MAX_ITEMS) continue;
    if (!/^(https?|ftp):\/\//i.test(url)) continue; // javascript:/data: 等一律不收
    if (seen[url]) continue;
    seen[url] = true;
    const title = cleanText(m[3]) || hostOf(url);
    items.push({
      title: title,
      url: url,
      folder: stack.filter(Boolean).join(' / '),
      addDate: Number(getAttr(m[2], 'ADD_DATE')) || 0,
      tags: getAttr(m[2], 'TAGS')
    });
  }
  return { items: items, folders: folders, netscape: netscape };
}

// 标签内文本清洗：去内嵌标签、实体解码、压空白
function cleanText(s) {
  return decodeEntities(String(s || '').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
}
function makePath(stack, name) {
  const base = stack.filter(Boolean).join(' / ');
  return base ? base + ' / ' + name : name;
}
function hostOf(url) {
  const m = String(url).match(/^https?:\/\/([^\/]+)/i);
  return m ? m[1] : url;
}

module.exports = { parseBookmarksHtml: parseBookmarksHtml, decodeEntities: decodeEntities };
