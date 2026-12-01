// 图标配置集中管理：默认用文字/符号图标，不依赖外部图片；
// 强品牌工具（Docker / Git / Redis / Markdown）则用官方 SVG 真图标（single-color path，走 CSS background-image），
// 品牌几何由 Simple Icons（CC0）提供，背景与描色取官方品牌色，text 字段保留作降级底本。
// 发色策略：每个工具一组独立的「浅底 + 深色文字」，靠颜色区分工具本身，让首页宫格一眼可辨；
// 终端质感类（Linux / 摩尔斯 / 密码箱 / 二维码）保留深底，作为彩色中的锚点。
// 未来如使用图片图标，将 icon 改为图片路径，并在 tool-icon 组件中增加 image 分支。
module.exports = {
  json: { text: '{ }', background: '#E7EAFE', color: '#4F46E5' },
  sql: { text: 'SQL', background: '#DDF4FF', color: '#0877A8' },
  // Linux 速查：深色终端底 + 荧光绿文字，呼应命令行风格
  linux: { text: 'Linux', background: '#1B202E', color: '#7EE787' },
  timestamp: { text: '时', background: '#DFF7EF', color: '#087F5B' },
  regex: { text: '.*', background: '#FFF0D8', color: '#A65B00' },
  encoding: { text: '码', background: '#FBE4EF', color: '#B42365' },
  excel: { text: 'Excel', background: '#DFF8E8', color: '#087F5B' },
  /* ---------- 开发调试类 ---------- */
  uuid: { text: 'ID', background: '#E0F2FE', color: '#0369A1' },
  cron: { text: 'CRON', background: '#FEF3C7', color: '#92400E' },
  base64: { text: 'B64', background: '#E0E7FF', color: '#4338CA' },
  'url-param': { text: 'URL', background: '#CFFAFE', color: '#0E7490' },
  unicode: { text: 'U+', background: '#EDE9FE', color: '#6D28D9' },
  hash: { text: '#', background: '#F3F4F6', color: '#374151' },
  jwt: { text: 'JWT', background: '#FDE68A', color: '#92400E' },
  // ASCII 码表：打字机油墨的棕灰底 + ASC 三字，和 B64 / HEX 拉开距离
  ascii: { text: 'ASC', background: '#F3EADC', color: '#6B4423' },
  /* ---------- 文本处理类 ---------- */
  'text-line': { text: '行', background: '#DCFCE7', color: '#15803D' },
  'case-convert': { text: 'Ab', background: '#FFE4E6', color: '#BE123C' },
  'text-stat': { text: '计', background: '#DBEAFE', color: '#1D4ED8' },
  markdown: {
    text: 'MD', background: '#E9EDF5', color: '#242A3C',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#242A3C" d="M22.27 19.385H1.73A1.73 1.73 0 010 17.655V6.345a1.73 1.73 0 011.73-1.73h20.54A1.73 1.73 0 0124 6.345v11.308a1.73 1.73 0 01-1.73 1.731zM5.769 15.923v-4.5l2.308 2.885 2.307-2.885v4.5h2.308V8.078h-2.308l-2.307 2.885-2.308-2.885H3.46v7.847zM21.232 12h-2.309V8.077h-2.307V12h-2.308l3.461 4.039z"/></svg>'
  },
  'text-diff': { text: 'Diff', background: '#CCFBF1', color: '#0F766E' },
  // 兑换码提取：草黄纸券底 + 橄榄字色，和同一块里的青绿 Diff / 玫红 Ab 拉开色相
  'redeem-code': { text: '兑', background: '#E7EFC6', color: '#4B5A14' },
  /* ---------- 图片工具类 ---------- */
  qrcode: { text: 'QR', background: '#172033', color: '#FFFFFF' },
  /* ---------- 格式转换类 ---------- */
  'hex-convert': { text: 'HEX', background: '#F1F5F9', color: '#475569' },
  color: { text: '色', background: '#FCE7F3', color: '#DB2777' },
  // 配色美学：与「颜色转换」同属色彩系，改用五色卡叠色底 + 深蓝文字，和单色卡拉开区别
  palette: { text: '配色', background: '#DCEBFA', color: '#1B5FBF' },
  yaml: { text: 'YAML', background: '#ECFCCB', color: '#4D7C0F' },
  xml: { text: 'XML', background: '#FFE4C4', color: '#C2410C' },
  /* ---------- 品牌速查：官方真图标（SVG 单色 path + 品牌色实底） ---------- */
  git: {
    text: 'Git', background: '#F05032', color: '#FFFFFF',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#FFFFFF" d="M23.546 10.93L13.067.452c-.604-.603-1.582-.603-2.188 0L8.708 2.627l2.76 2.76c.645-.215 1.379-.07 1.889.441.516.515.658 1.258.438 1.9l2.658 2.66c.645-.223 1.387-.078 1.9.435.721.72.721 1.884 0 2.604-.719.719-1.881.719-2.6 0-.539-.541-.674-1.337-.404-1.996L12.86 8.955v6.525c.176.086.342.203.488.348.713.721.713 1.883 0 2.6-.719.721-1.889.721-2.609 0-.719-.719-.719-1.879 0-2.598.182-.18.387-.316.605-.406V8.835c-.217-.091-.424-.222-.6-.401-.545-.545-.676-1.342-.396-2.009L7.636 3.7.45 10.881c-.6.605-.6 1.584 0 2.189l10.48 10.477c.604.604 1.582.604 2.186 0l10.43-10.43c.605-.603.605-1.582 0-2.187"/></svg>'
  },
  docker: {
    text: 'Docker', background: '#2496ED', color: '#FFFFFF',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#FFFFFF" d="M13.983 11.078h2.119a.186.186 0 00.186-.185V9.006a.186.186 0 00-.186-.186h-2.119a.185.185 0 00-.185.185v1.888c0 .102.083.185.185.185m-2.954-5.43h2.118a.186.186 0 00.186-.186V3.574a.186.186 0 00-.186-.185h-2.118a.185.185 0 00-.185.185v1.888c0 .102.082.185.185.185m0 2.716h2.118a.187.187 0 00.186-.186V6.29a.186.186 0 00-.186-.185h-2.118a.185.185 0 00-.185.185v1.887c0 .102.082.185.185.186m-2.93 0h2.12a.186.186 0 00.184-.186V6.29a.185.185 0 00-.185-.185H8.1a.185.185 0 00-.185.185v1.887c0 .102.083.185.185.186m-2.964 0h2.119a.186.186 0 00.185-.186V6.29a.185.185 0 00-.185-.185H5.136a.186.186 0 00-.186.185v1.887c0 .102.084.185.186.186m5.893 2.715h2.118a.186.186 0 00.186-.185V9.006a.186.186 0 00-.186-.186h-2.118a.185.185 0 00-.185.185v1.888c0 .102.082.185.185.185m-2.93 0h2.12a.185.185 0 00.184-.185V9.006a.185.185 0 00-.184-.186h-2.12a.185.185 0 00-.184.185v1.888c0 .102.083.185.185.185m-2.964 0h2.119a.185.185 0 00.185-.185V9.006a.185.185 0 00-.184-.186h-2.12a.186.186 0 00-.186.186v1.887c0 .102.084.185.186.185m-2.92 0h2.12a.185.185 0 00.184-.185V9.006a.185.185 0 00-.184-.186h-2.12a.185.185 0 00-.184.185v1.888c0 .102.082.185.185.185M23.763 9.89c-.065-.051-.672-.51-1.954-.51-.338.001-.676.03-1.01.087-.248-1.7-1.653-2.53-1.716-2.566l-.344-.199-.226.327c-.284.438-.49.922-.612 1.43-.23.97-.09 1.882.403 2.661-.595.332-1.55.413-1.744.42H.751a.751.751 0 00-.75.748 11.376 11.376 0 00.692 4.062c.545 1.428 1.355 2.48 2.41 3.124 1.18.723 3.1 1.137 5.275 1.137.983.003 1.963-.086 2.93-.266a12.248 12.248 0 003.823-1.389c.98-.567 1.86-1.288 2.61-2.136 1.252-1.418 1.998-2.997 2.553-4.4h.221c1.372 0 2.215-.549 2.68-1.009.309-.293.55-.65.707-1.046l.098-.288Z"/></svg>'
  },
  redis: {
    text: 'Redis', background: '#D82C1F', color: '#FFFFFF',
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#FFFFFF" d="M22.71 13.145c-1.66 2.092-3.452 4.483-7.038 4.483-3.203 0-4.397-2.825-4.48-5.12.701 1.484 2.073 2.685 4.214 2.63 4.117-.133 6.94-3.852 6.94-7.239 0-4.05-3.022-6.972-8.268-6.972-3.752 0-8.4 1.428-11.455 3.685C2.59 6.937 3.885 9.958 4.35 9.626c2.648-1.904 4.748-3.13 6.784-3.744C8.12 9.244.886 17.05 0 18.425c.1 1.261 1.66 4.648 2.424 4.648.232 0 .431-.133.664-.365a100.49 100.49 0 0 0 5.54-6.765c.222 3.104 1.748 6.898 6.014 6.898 3.819 0 7.604-2.756 9.33-8.965.2-.764-.73-1.361-1.261-.73zm-4.349-5.013c0 1.959-1.926 2.922-3.685 2.922-.941 0-1.664-.247-2.235-.568 1.051-1.592 2.092-3.225 3.21-4.973 1.972.334 2.71 1.43 2.71 2.619z"/></svg>'
  },
  'http-code': { text: 'HTTP', background: '#D1FAE5', color: '#047857' },
  mime: { text: 'MIME', background: '#E0F2FE', color: '#075985' },
  /* ---------- 计算运维类 ---------- */
  'unit-calc': { text: '量', background: '#FEF9C3', color: '#A16207' },
  'ip-calc': { text: 'IP', background: '#D1FAE5', color: '#065F46' },
  'port-ref': { text: '端', background: '#F3E8FF', color: '#7E22CE' },
  'base-calc': { text: '进', background: '#E2E8F0', color: '#0F172A' },
  /* ---------- 生活办公类 ---------- */
  'date-calc': { text: '历', background: '#FFEDD5', color: '#9A3412' },
  'rmb-calc': { text: '¥', background: '#FEF0D8', color: '#B45309' },
  'random-draw': { text: '签', background: '#FCE7F3', color: '#9D174D' },
  'pwd-check': { text: '盾', background: '#DBEAFE', color: '#1E3A8A' },
  idcard: { text: '证', background: '#FEF3C7', color: '#92400E' },
  holiday: { text: '节', background: '#DCFCE7', color: '#15803D' },
  phone: { text: '电', background: '#DBEAFE', color: '#1D4ED8' },
  website: { text: '网', background: '#CFFAFE', color: '#0E7490' },
  todo: { text: '待', background: '#FEF3C7', color: '#B45309' },
  // 谁是卧底：紫色底 + 卧字，呼应「卧底 / 悬疑」主题
  undercover: { text: '卧', background: '#EDE9FE', color: '#6D28D9' },
  /* ---------- 财务 / 房产 / 用车 / 日期 / 换算 ---------- */
  mortgage: { text: '房', background: '#DBEAFE', color: '#1D4ED8' },
  'income-tax': { text: '税', background: '#FEF3C7', color: '#92400E' },
  'biz-calc': { text: '利', background: '#D1FAE5', color: '#065F46' },
  'house-calc': { text: '产', background: '#FFE4C4', color: '#C2410C' },
  'car-calc': { text: '油', background: '#E0F2FE', color: '#075985' },
  'date-plan': { text: '期', background: '#FFEDD5', color: '#9A3412' },
  'convert-pack': { text: '换', background: '#E2E8F0', color: '#0F172A' },
  reminder: { text: '醒', background: '#FCE7F3', color: '#9D174D' },
  'group-tool': { text: '组', background: '#DBEAFE', color: '#1D4ED8' },
  'schedule-gen': { text: '表', background: '#DCFCE7', color: '#15803D' },
  // 课程表生成工具：网格感的「课」字 + 钢蓝（与课表砖块主色同口径），和「表/组」两个绿蓝系拉开明度
  'class-plan': { text: '课', background: '#E3EDF7', color: '#2E5478' },
  'doc-tpl': { text: '文', background: '#FEF3C7', color: '#B45309' },
  /* ---------- 规格速查 / 学习科普 ---------- */
  'spec-ref': { text: '规', background: '#E0F2FE', color: '#075985' },
  periodic: { text: '元', background: '#EDE9FE', color: '#6D28D9' },
  knowledge: { text: '知', background: '#DBEAFE', color: '#1D4ED8' },
  'lang-tool': { text: '练', background: '#FFE4E6', color: '#BE123C' },
  medicine: { text: '药', background: '#DCFCE7', color: '#15803D' },
  /* ---------- 地理 / 人体 / 旅行 / 电码 / 点字 ---------- */
  'geo-ref': { text: '地', background: '#D1FAE5', color: '#065F46' },
  'body-ref': { text: '体', background: '#FCE7F3', color: '#9D174D' },
  'travel-talk': { text: '旅', background: '#FEF3C7', color: '#B45309' },
  'morse': { text: '.-', background: '#1B202E', color: '#7EE787' },
  'braille': { text: '盲', background: '#EDE9FE', color: '#6D28D9' },
  /* ---------- 阅读 / 笑话 / 密码箱 / 网页 ---------- */
  'epub-reader': { text: 'EPUB', background: '#EDE9FE', color: '#6D28D9' },
  jokes: { text: '笑', background: '#FEF3C7', color: '#B45309' },
  'pwd-vault': { text: '锁', background: '#1B202E', color: '#7EE787' },
  'calc-hub': { text: '算', background: '#DBEAFE', color: '#1D4ED8' },
  'study-hub': { text: '学', background: '#EDE9FE', color: '#6D28D9' },
  'dev-hub': { text: '码', background: '#CFFAFE', color: '#0E7490' },
  receipt: { text: '据', background: '#FDECEC', color: '#B91C1C' },
  'web-browser': { text: 'Web', background: '#DBEAFE', color: '#1D4ED8' },
  'bookmark-manager': { text: '签', background: '#CFFAFE', color: '#0E7490' },
  /* ---------- 批量核验（check-hub 与各核验类别入口） ---------- */
  'check-hub': { text: '核', background: '#E0E7FF', color: '#3730A3' },
  'vf-idcard': { text: '证', background: '#DBEAFE', color: '#1D4ED8' },
  'vf-phone': { text: '机', background: '#DCFCE7', color: '#15803D' },
  'vf-email': { text: '@', background: '#EDE9FE', color: '#6D28D9' },
  'vf-postcode': { text: '编', background: '#FEF3C7', color: '#B45309' },
  'vf-qq': { text: 'Q', background: '#CFFAFE', color: '#0E7490' },
  'vf-credit': { text: '卡', background: '#FCE7F3', color: '#9D174D' },
  'vf-imei': { text: '串', background: '#E9EDF5', color: '#44506A' },
  'vf-uscc': { text: '社', background: '#DBEAFE', color: '#1E40AF' },
  'vf-org': { text: '组', background: '#E9EDF5', color: '#44506A' },
  'vf-net': { text: 'IP', background: '#CFFAFE', color: '#0891B2' },
  'vf-url': { text: '链', background: '#DBEAFE', color: '#1D4ED8' },
  'vf-plate': { text: '牌', background: '#DCFCE7', color: '#166534' },
  'vf-vin': { text: '架', background: '#FEF3C7', color: '#92400E' },
  'vf-isbn': { text: '书', background: '#EDE9FE', color: '#5B21B6' },
  'vf-coord': { text: '标', background: '#D1FAE5', color: '#065F46' },
  /* ---------- 图片处理 / 扫码采集（pkg-img 分包） ---------- */
  'photo-tool': { text: '照', background: '#FCE7F3', color: '#BE185D' },
  'scan-collect': { text: '扫', background: '#D1FAE5', color: '#047857' },
  /* ---------- 中医脉象（pkg-tcm 分包） ---------- */
  pulse: { text: '脉', background: '#F5EDE4', color: '#8B4513' },
  /* ---------- 企业系统整理说明 ---------- */
  'enterprise-system': { text: '企', background: '#1A2332', color: '#5B9BD5' },
  /* ---------- 批次新增：文本 / 文件 / 生活 ---------- */
  'text-clean': { text: '洗', background: '#DCFCE7', color: '#166534' },
  s2t: { text: '繁', background: '#F6E7FB', color: '#7B2D8B' },
  'prompt-lib': { text: 'AI', background: '#EDE7F6', color: '#5E35B1' },
  'zip-viewer': { text: 'ZIP', background: '#DDEBF7', color: '#1F4E79' },
  'exif-tool': { text: 'EX', background: '#E8DAEF', color: '#6C3483' },
  decision: { text: '策', background: '#D6EAF8', color: '#1B4F72' },
  'gift-ledger': { text: '礼', background: '#FDEDEC', color: '#B03A2E' },
  /* ---------- 批次新增：小游戏（pkg-game 分包） ---------- */
  reaction: { text: '反', background: '#D4EFDF', color: '#1E8449' },
  'memory-flip': { text: '记', background: '#D6EAF8', color: '#2471A3' },
  game2048: { text: '2048', background: '#EDD9A7', color: '#8B5E1A' },
  mines: { text: '雷', background: '#F2F4F4', color: '#566573' },
  sudoku: { text: '独', background: '#E8DAEF', color: '#7D3C98' },
  'truth-dare': { text: '真', background: '#FAD7A0', color: '#B9770E' },
  default: { text: '侠', background: '#E9EDF5', color: '#44506A' }
};
