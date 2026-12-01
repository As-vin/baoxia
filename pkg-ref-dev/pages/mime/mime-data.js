// MIME 类型对照表数据：分类顺序即页面标签顺序（按媒体大类分组）。
// 字段：ext 常见扩展名（可多个，空格分隔）| type MIME 类型 | category 所属分类 | desc 说明（可省略）。
// 支持「后缀 ↔ 类型」双向搜索：输入 .png 或 image/png 都能命中。
module.exports.categories = ['文本 / 网页', '图片', '音频', '视频', '字体', '压缩 / 归档', '应用 / 数据'];

module.exports.types = [
  // ────────── 文本 / 网页 ──────────
  { ext: 'txt', type: 'text/plain', category: '文本 / 网页', desc: '纯文本，无格式。' },
  { ext: 'html htm', type: 'text/html', category: '文本 / 网页', desc: '网页文档。' },
  { ext: 'css', type: 'text/css', category: '文本 / 网页', desc: '层叠样式表。' },
  { ext: 'csv', type: 'text/csv', category: '文本 / 网页', desc: '逗号分隔表格。' },
  { ext: 'js mjs', type: 'text/javascript', category: '文本 / 网页', desc: '脚本；旧服务也常用 application/javascript。' },
  { ext: 'xml', type: 'application/xml', category: '文本 / 网页', desc: '可扩展标记语言文档。' },
  { ext: 'md', type: 'text/markdown', category: '文本 / 网页', desc: 'Markdown 文本。' },

  // ────────── 图片 ──────────
  { ext: 'jpg jpeg', type: 'image/jpeg', category: '图片', desc: '有损压缩照片。' },
  { ext: 'png', type: 'image/png', category: '图片', desc: '无损、支持透明。' },
  { ext: 'gif', type: 'image/gif', category: '图片', desc: '支持动画与透明。' },
  { ext: 'webp', type: 'image/webp', category: '图片', desc: '现代高压缩比图片格式。' },
  { ext: 'svg', type: 'image/svg+xml', category: '图片', desc: '矢量图形，可无损缩放。' },
  { ext: 'bmp', type: 'image/bmp', category: '图片', desc: 'Windows 位图。' },
  { ext: 'ico', type: 'image/x-icon', category: '图片', desc: '网站图标 favicon。' },
  { ext: 'tiff tif', type: 'image/tiff', category: '图片', desc: '印刷/扫描常用高保真格式。' },

  // ────────── 音频 ──────────
  { ext: 'mp3', type: 'audio/mpeg', category: '音频', desc: '常见有损音频。' },
  { ext: 'wav', type: 'audio/wav', category: '音频', desc: '无损脉冲编码音频。' },
  { ext: 'ogg', type: 'audio/ogg', category: '音频', desc: '开源压缩音频。' },
  { ext: 'aac', type: 'audio/aac', category: '音频', desc: '高保真压缩音频。' },
  { ext: 'flac', type: 'audio/flac', category: '音频', desc: '无损压缩音频。' },
  { ext: 'midi mid', type: 'audio/midi', category: '音频', desc: '乐器数字接口。' },

  // ────────── 视频 ──────────
  { ext: 'mp4', type: 'video/mp4', category: '视频', desc: '最通用的网络视频容器。' },
  { ext: 'webm', type: 'video/webm', category: '视频', desc: '开源 WebM 视频。' },
  { ext: 'ogg ogv', type: 'video/ogg', category: '视频', desc: '开源 Ogg 视频。' },
  { ext: 'mov', type: 'video/quicktime', category: '视频', desc: 'Apple QuickTime 容器。' },
  { ext: 'avi', type: 'video/x-msvideo', category: '视频', desc: 'Windows AVI 容器。' },
  { ext: 'mkv', type: 'video/x-matroska', category: '视频', desc: 'Matroska 多轨容器。' },

  // ────────── 字体 ──────────
  { ext: 'woff', type: 'font/woff', category: '字体', desc: 'Web 开放字体 1.0。' },
  { ext: 'woff2', type: 'font/woff2', category: '字体', desc: '更高压缩比的 Web 字体。' },
  { ext: 'ttf', type: 'font/ttf', category: '字体', desc: 'TrueType 字体。' },
  { ext: 'otf', type: 'font/otf', category: '字体', desc: 'OpenType 字体。' },

  // ────────── 压缩 / 归档 ──────────
  { ext: 'zip', type: 'application/zip', category: '压缩 / 归档', desc: '通用压缩包。' },
  { ext: 'gz', type: 'application/gzip', category: '压缩 / 归档', desc: 'GNU 压缩文件。' },
  { ext: 'tar', type: 'application/x-tar', category: '压缩 / 归档', desc: '磁带归档包。' },
  { ext: 'rar', type: 'application/vnd.rar', category: '压缩 / 归档', desc: 'WinRAR 压缩包。' },
  { ext: '7z', type: 'application/x-7z-compressed', category: '压缩 / 归档', desc: '7-Zip 高压缩包。' },

  // ────────── 应用 / 数据 ──────────
  { ext: 'json', type: 'application/json', category: '应用 / 数据', desc: 'API 数据传输标准格式。' },
  { ext: 'pdf', type: 'application/pdf', category: '应用 / 数据', desc: '便携式文档。' },
  { ext: 'doc', type: 'application/msword', category: '应用 / 数据', desc: '旧版 Word 文档。' },
  { ext: 'docx', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', category: '应用 / 数据', desc: '新版 Word 文档。' },
  { ext: 'xls', type: 'application/vnd.ms-excel', category: '应用 / 数据', desc: '旧版 Excel 表格。' },
  { ext: 'xlsx', type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', category: '应用 / 数据', desc: '新版 Excel 表格。' },
  { ext: 'ppt pptx', type: 'application/vnd.ms-powerpoint', category: '应用 / 数据', desc: 'PowerPoint 演示文稿。' },
  { ext: 'bin exe dll', type: 'application/octet-stream', category: '应用 / 数据', desc: '任意二进制流，下载默认类型。' },
  { ext: 'form', type: 'application/x-www-form-urlencoded', category: '应用 / 数据', desc: '表单默认编码格式。' },
  { ext: 'wasm', type: 'application/wasm', category: '应用 / 数据', desc: 'WebAssembly 二进制模块。' }
];
