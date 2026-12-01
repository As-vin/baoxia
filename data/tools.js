// 工具目录是首页的唯一数据来源。新增工具时在此添加一条记录。
// id 必须唯一；path 必须与 app.json 中注册的页面路径一致（不带开头斜杠）。
// 首页只认数组物理顺序（index.js filterTools 仅按 categoryId 过滤，不参与排序），
// 因此下面按分类分组登记（便于查找），展示顺序统一由文件末尾的 DISPLAY_ORDER 驱动：
// 新增工具时既要在登记块加记录，也要把它加进 DISPLAY_ORDER，否则会被排到最后。
// 分类设计：8 个业务分类 + “全部工具” = 9 个标签（≤10）；新增同类工具直接归入对应块，勿轻易加分类。
module.exports = [
  /* ================= 开发工具 developer ================= */
  // 展示顺序由文件末尾的 DISPLAY_ORDER 决定：聚合入口「开发速查」放最前，「SQL 语法大全」次之，其余按使用频次排列。
  {
    id: 'dev-hub',
    name: '开发速查',
    description: 'Linux/Git/Docker/Redis 命令与 HTTP、MIME、端口对照速查入口合集',
    categoryId: 'developer',
    categoryName: '开发工具',
    iconKey: 'dev-hub',
    path: 'pages/tools/dev-hub/dev-hub',
    enabled: true,
    sort: 10,
    tags: ['开发', '命令', '速查', 'Linux', 'Git', 'Docker', 'Redis', 'SSH', '终端', '运维', 'HTTP', '状态码', 'MIME', '后缀', '容器', '缓存', '端口', '协议', '网络']
  },
  {
    id: 'sql',
    name: 'SQL 语法大全',
    description: 'Oracle 为主的多数据库 SQL 语法速查',
    categoryId: 'developer',
    categoryName: '开发工具',
    iconKey: 'sql',
    path: 'pkg-ref-dev/pages/sql/sql',
    enabled: true,
    sort: 20,
    tags: ['SQL', '数据库', 'Oracle', 'MySQL', '金仓', '达梦', '语法']
  },
  {
    id: 'json',
    name: 'JSON 格式化',
    description: '格式化、压缩与校验 JSON',
    categoryId: 'developer',
    categoryName: '开发工具',
    iconKey: 'json',
    path: 'pages/tools/json/json',
    enabled: true,
    sort: 30,
    tags: ['JSON', '格式化', '校验']
  },
  // Linux/Git/Docker/Redis 命令与 HTTP 状态码、MIME/端口对照已收敛到 dev-hub 聚合入口（页面文件保留，从 hub 内跳转）
  { id: 'regex', name: '正则测试器', description: '实时高亮匹配与分组展示', categoryId: 'developer', categoryName: '开发工具', iconKey: 'regex', path: 'pages/tools/regex/regex', enabled: true, sort: 90, tags: ['正则', '匹配', 'Regex', '高亮'] },
  { id: 'jwt', name: 'JWT 解析', description: '拆解 Header/Payload 与时间字段', categoryId: 'developer', categoryName: '开发工具', iconKey: 'jwt', path: 'pages/tools/jwt/jwt', enabled: true, sort: 100, tags: ['JWT', 'Token', 'Base64', '解析'] },
  { id: 'hash', name: '哈希计算', description: 'MD5/SHA1/SHA256 文本与文件摘要', categoryId: 'developer', categoryName: '开发工具', iconKey: 'hash', path: 'pages/tools/hash/hash', enabled: true, sort: 110, tags: ['MD5', 'SHA', '哈希', '摘要'] },
  { id: 'timestamp', name: '时间戳转换', description: '秒/毫秒双向转换与时间加减', categoryId: 'developer', categoryName: '开发工具', iconKey: 'timestamp', path: 'pages/tools/timestamp/timestamp', enabled: true, sort: 120, tags: ['时间戳', 'Unix', '日期', '转换'] },
  { id: 'uuid', name: 'UUID/随机串', description: '生成 UUID 与随机密码/数字串', categoryId: 'developer', categoryName: '开发工具', iconKey: 'uuid', path: 'pages/tools/uuid/uuid', enabled: true, sort: 130, tags: ['UUID', '随机', '密码', 'ID'] },
  { id: 'cron', name: 'CRON 解析生成器', description: '解析表达式并预览未来执行时间', categoryId: 'developer', categoryName: '开发工具', iconKey: 'cron', path: 'pages/tools/cron/cron', enabled: true, sort: 140, tags: ['CRON', '定时', '表达式', '调度'] },
  { id: 'ascii', name: 'ASCII 码表', description: '整串文字与码值互转、单字符全写法', categoryId: 'developer', categoryName: '开发工具', iconKey: 'ascii', path: 'pages/tools/ascii/ascii', enabled: true, sort: 150, tags: ['ASCII', '码表', '字符', '进制', 'UTF-8', '转义'] },
  { id: 'enterprise-system', name: '企业系统说明', description: 'OA/ERP/MES/WMS/SCADA/PLM/CRM/SCM/BI/LIMS/QMS/SaaS，12 大系统核心功能与实战提醒', categoryId: 'developer', categoryName: '开发工具', iconKey: 'enterprise-system', path: 'pages/tools/enterprise-system/enterprise-system', enabled: true, sort: 160, tags: ['企业系统', 'OA', 'ERP', 'MES', 'WMS', 'SCADA', 'PLM', 'CRM', 'SCM', 'BI', 'LIMS', 'QMS', 'SaaS', '数字化', '选型'] },

  /* ================= 编码转换 convert ================= */
  { id: 'base64', name: 'Base64 编解码', description: '文本/图片 Base64 互转与 URL Safe', categoryId: 'convert', categoryName: '编码转换', iconKey: 'base64', path: 'pages/tools/base64/base64', enabled: true, sort: 10, tags: ['Base64', '编码', '解码', '图片'] },
  { id: 'url-param', name: 'URL 参数解析', description: '解析编辑 query 并重组 URL', categoryId: 'convert', categoryName: '编码转换', iconKey: 'url-param', path: 'pages/tools/url-param/url-param', enabled: true, sort: 20, tags: ['URL', 'Query', '参数', '解析'] },
  { id: 'unicode', name: 'Unicode 转义', description: '\\uXXXX 与中文双向转换', categoryId: 'convert', categoryName: '编码转换', iconKey: 'unicode', path: 'pages/tools/unicode/unicode', enabled: true, sort: 30, tags: ['Unicode', '转义', '中文', '编码'] },
  { id: 'hex-convert', name: '进制转换', description: '2/8/10/16 进制任意互转', categoryId: 'convert', categoryName: '编码转换', iconKey: 'hex-convert', path: 'pages/tools/hex-convert/hex-convert', enabled: true, sort: 40, tags: ['进制', '二进制', '十六进制', '转换'] },
  { id: 'yaml', name: 'YAML ↔ JSON', description: 'YAML 与 JSON 双向转换', categoryId: 'convert', categoryName: '编码转换', iconKey: 'yaml', path: 'pages/tools/yaml/yaml', enabled: true, sort: 50, tags: ['YAML', 'JSON', '转换', '配置'] },
  { id: 'xml', name: 'XML 格式化', description: '美化/压缩/转义 XML', categoryId: 'convert', categoryName: '编码转换', iconKey: 'xml', path: 'pages/tools/xml/xml', enabled: true, sort: 60, tags: ['XML', '格式化', '压缩', '转义'] },
  { id: 'color', name: '颜色转换', description: 'HEX/RGB/HSL 互转与色谱取色', categoryId: 'convert', categoryName: '编码转换', iconKey: 'color', path: 'pages/tools/color/color', enabled: true, sort: 70, tags: ['颜色', 'HEX', 'RGB', 'HSL', '取色', '配色'] },
  // 配色美学是纯词表型工具（88 组 × 5 色 + 场景文案），页面与词表一起放在 pkg-color 分包，不占主包额度
  { id: 'palette', name: '配色美学', description: '88 组现成配色按 11 种风格分类，一键复制与收藏', categoryId: 'convert', categoryName: '编码转换', iconKey: 'palette', path: 'pkg-color/pages/palette/palette', enabled: true, sort: 75, tags: ['配色', '色卡', '设计', 'UI', '渐变', '莫兰迪', '中国传统色', '对比度', 'CSS变量', '灵感'] },
  { id: 'morse', name: '摩尔斯电码', description: '电键拍发、码表对照、编解码与听音训练', categoryId: 'convert', categoryName: '编码转换', iconKey: 'morse', path: 'pages/tools/morse/morse', enabled: true, sort: 90, tags: ['摩尔斯', '电码', 'Morse', '编解码', '电键', '拍发', '码表', 'CW', '训练'] },
  { id: 'braille', name: '盲文点字', description: '英文与拼音转盲文、逐格点位核对、手搭六点认字符', categoryId: 'convert', categoryName: '编码转换', iconKey: 'braille', path: 'pages/tools/braille/braille', enabled: true, sort: 100, tags: ['盲文', '点字', 'Braille', '编解码', '无障碍', '导视标识', '点位核对'] },

  /* ================= 文本工具 text ================= */
  { id: 'text-line', name: '行处理', description: '去重/去空行/排序/前后缀批处理', categoryId: 'text', categoryName: '文本工具', iconKey: 'text-line', path: 'pages/tools/text-line/text-line', enabled: true, sort: 10, tags: ['文本', '行', '去重', '排序'] },
  { id: 'case-convert', name: '命名转换', description: '驼峰/蛇形/短横线互转', categoryId: 'text', categoryName: '文本工具', iconKey: 'case-convert', path: 'pages/tools/case-convert/case-convert', enabled: true, sort: 20, tags: ['命名', '驼峰', '下划线', '转换'] },
  { id: 'text-stat', name: '文本统计', description: '字数/字符/中英数分布统计', categoryId: 'text', categoryName: '文本工具', iconKey: 'text-stat', path: 'pages/tools/text-stat/text-stat', enabled: true, sort: 30, tags: ['统计', '字数', '字符', '词频'] },
  { id: 'markdown', name: 'Markdown 预览', description: '实时渲染 Markdown 富文本', categoryId: 'text', categoryName: '文本工具', iconKey: 'markdown', path: 'pages/tools/markdown/markdown', enabled: true, sort: 40, tags: ['Markdown', '预览', '富文本', '渲染'] },
  { id: 'text-diff', name: '文本 Diff', description: '行级/词级差异对比高亮', categoryId: 'text', categoryName: '文本工具', iconKey: 'text-diff', path: 'pages/tools/text-diff/text-diff', enabled: true, sort: 50, tags: ['Diff', '对比', '差异', '文本'] },
  // 攻略帖/群公告里复制的兑换码排版极乱，靠分层判据（结构位置/形态残留/语义黑名单）拆成可用名单，规则层 redeem-spec.js 是同目录纯函数
  { id: 'redeem-code', name: '兑换码提取', description: '把一大段乱排文字拆成一个个兑换码，自动剔说明句、重复合并、逐条复制', categoryId: 'text', categoryName: '文本工具', iconKey: 'redeem-code', path: 'pages/tools/redeem-code/redeem-code', enabled: true, sort: 55, tags: ['兑换码', 'CDK', '礼包码', '提取', '拆分', '去重', '复制', '攻略', '导出TXT'] },
  // 15 类核验共用一个批量核验页（?kind= 区分类别），页面文件已注册，从 hub 内跳转，不单独占首页位
  { id: 'check-hub', name: '批量核验', description: '15 类号码/代码逐条校验位核验，可导入合并与导出 CSV', categoryId: 'text', categoryName: '文本工具', iconKey: 'check-hub', path: 'pkg-verify/pages/check-hub/check-hub', enabled: true, sort: 60, tags: ['核验', '校验', '批量', '校验位', '身份证', '银行卡', '统一社会信用代码', '手机号', '邮箱', '车牌', 'ISBN', 'IMEI', '车架号', 'CSV', '导出', '去重'] },

  { id: 'text-clean', name: '中文排版清洗', description: '全角半角/空格/换行/标点一键规整，去富文本残留', categoryId: 'text', categoryName: '文本工具', iconKey: 'text-clean', path: 'pages/tools/text-clean/text-clean', enabled: true, sort: 65, tags: ['排版', '清洗', '全角', '半角', '空格', '换行', '标点', '去格式'] },
  { id: 's2t', name: '简繁互转', description: '简体中文与繁体中文一键互转，实时结果可复制', categoryId: 'text', categoryName: '文本工具', iconKey: 's2t', path: 'pkg-text/pages/s2t/s2t', enabled: true, sort: 70, tags: ['简体', '繁体', '转换', '中文', '汉字'] },
  { id: 'prompt-lib', name: '提示词库', description: '分场景 AI 提示词模板，分类搜索一键复制', categoryId: 'text', categoryName: '文本工具', iconKey: 'prompt-lib', path: 'pkg-text/pages/prompt-lib/prompt-lib', enabled: true, sort: 75, tags: ['提示词', 'Prompt', 'AI', '模板', '写作', '复制'] },

  /* ================= 文件图片 file ================= */
  { id: 'excel', name: 'Excel 解析器', description: '本地解析 Excel 文件，卡片浏览与搜索', categoryId: 'file', categoryName: '文件图片', iconKey: 'excel', path: 'pkg-excel/pages/excel/excel', enabled: true, sort: 10, tags: ['Excel', 'XLSX', 'CSV', '解析', '表格'] },
  { id: 'qrcode', name: '二维码生成', description: '文本链接生成二维码/条形码', categoryId: 'file', categoryName: '文件图片', iconKey: 'qrcode', path: 'pages/tools/qrcode/qrcode', enabled: true, sort: 20, tags: ['二维码', 'QRCode', '条形码', '生成'] },
  { id: 'spec-ref', name: '规格速查', description: '纸张尺寸/视频分辨率/音频规格/分贝速查', categoryId: 'file', categoryName: '文件图片', iconKey: 'spec-ref', path: 'pkg-ref-life/pages/spec-ref/spec-ref', enabled: true, sort: 30, tags: ['纸张', 'A4', '分辨率', '1080P', '码率', '分贝', '规格', '速查'] },
  { id: 'epub-reader', name: 'EPUB 阅读器', description: '微信聊天文件打开 EPUB 电子书本机阅读', categoryId: 'file', categoryName: '文件图片', iconKey: 'epub-reader', path: 'pages/tools/epub-reader/epub-reader', enabled: true, sort: 40, tags: ['EPUB', '电子书', '阅读器', '章节目录', '微信文件', '本机解析'] },
  // 证件照尺寸/压缩到 KB/复印件水印与扫码采集都依赖 canvas 与相册权限，属重交互非速查（A 档），放 pkg-img 分包不占主包
  { id: 'photo-tool', name: '图片处理', description: '证件照改尺寸、压到指定 KB、复印件斜铺水印，成品存相册', categoryId: 'file', categoryName: '文件图片', iconKey: 'photo-tool', path: 'pkg-img/pages/photo-tool/photo-tool', enabled: true, sort: 50, tags: ['图片', '证件照', '尺寸', '压缩', 'KB', '水印', '复印件', '相册', 'A4', 'JPG'] },
  // PDF 阅读器已下线（页面与入口已删，utils/pdf-parser.js 引擎与 node 测试保留备用）

  { id: 'zip-viewer', name: 'ZIP 内容查看器', description: '微信聊天选 .zip，不解压整包看目录、体积与文本预览', categoryId: 'file', categoryName: '文件图片', iconKey: 'zip-viewer', path: 'pkg-img/pages/zip-viewer/zip-viewer', enabled: true, sort: 60, tags: ['ZIP', '压缩包', '目录', '解压', '预览', '文件', '压缩率'] },
  { id: 'exif-tool', name: '图片 EXIF 处理', description: '查看照片 EXIF 元数据，无损抹除后再分享护隐私', categoryId: 'file', categoryName: '文件图片', iconKey: 'exif-tool', path: 'pkg-img/pages/exif-tool/exif-tool', enabled: true, sort: 70, tags: ['EXIF', '元数据', '照片', '隐私', 'GPS', '抹除', '相机', 'JPEG'] },

  /* ================= 计算工具 calc ================= */
  // 各专用/财务计算器已收敛到 calc-hub 聚合入口（页面文件保留，从 hub 内跳转）
  { id: 'calc-hub', name: '计算器', description: '单位/日期/专用/财务计算入口合集', categoryId: 'calc', categoryName: '计算工具', iconKey: 'calc-hub', path: 'pages/tools/calc-hub/calc-hub', enabled: true, sort: 10, tags: ['计算器', '换算', '房贷', '个税', '大写', 'IP', '进制', '油耗', '装修', '毛利'] },
  // 端口对照表属速查性质，已并入 dev-hub 开发速查（页面文件保留，从 hub 内跳转）

  /* ================= 生活办公 life ================= */
  { id: 'holiday', name: '节假日时间', description: '下个节日倒计时与农历/公历速查', categoryId: 'life', categoryName: '生活办公', iconKey: 'holiday', path: 'pages/tools/holiday/holiday', enabled: true, sort: 10, tags: ['节假日', '节日', '倒计时', '农历', '放假', '日期'] },
  { id: 'todo', name: '待办提醒', description: '本地待办/已办清单与截止提醒', categoryId: 'life', categoryName: '生活办公', iconKey: 'todo', path: 'pages/tools/todo/todo', enabled: true, sort: 20, tags: ['待办', '提醒', '清单', 'TODO', '任务'] },
  { id: 'phone', name: '常用电话号码', description: '报警/政务/银行/快递等速查拨号', categoryId: 'life', categoryName: '生活办公', iconKey: 'phone', path: 'pkg-ref-life/pages/phone/phone', enabled: true, sort: 30, tags: ['电话', '114', '报警', '客服', '热线', '拨号', '政务'] },
  { id: 'website', name: '常用网址大全', description: '分类收录常用网站，一键拷贝链接', categoryId: 'life', categoryName: '生活办公', iconKey: 'website', path: 'pkg-ref-life/pages/website/website', enabled: true, sort: 40, tags: ['网址', '网站', '导航', '链接', '速查'] },
  { id: 'random-draw', name: '随机抽签', description: '名单抽取与抽奖动画', categoryId: 'life', categoryName: '生活办公', iconKey: 'random-draw', path: 'pages/tools/random-draw/random-draw', enabled: true, sort: 50, tags: ['抽签', '随机', '抽奖', '名单'] },
  { id: 'pwd-check', name: '密码强度', description: '强度检测与弱口令识别', categoryId: 'life', categoryName: '生活办公', iconKey: 'pwd-check', path: 'pages/tools/pwd-check/pwd-check', enabled: true, sort: 60, tags: ['密码', '强度', '安全', '检测'] },
  { id: 'idcard', name: '身份证号模拟', description: '生成校验位合法的测试身份证号', categoryId: 'life', categoryName: '生活办公', iconKey: 'idcard', path: 'pages/tools/idcard/idcard', enabled: true, sort: 70, tags: ['身份证', '模拟', '测试', '开发', '号码'] },
  { id: 'date-plan', name: '日期测算台', description: '工期账期/工作日/离职补偿/加班费测算，结果可写手机日历', categoryId: 'life', categoryName: '生活办公', iconKey: 'date-plan', path: 'pages/tools/date-plan/date-plan', enabled: true, sort: 80, tags: ['工期', '账期', '到期', '工作日', '工龄', 'N+1', '考勤', '加班费', '测算', '日期', '手机日历'] },
  { id: 'reminder', name: '到期倒计时', description: '证件/药品/账单到期提醒，可一键写入手机日历', categoryId: 'life', categoryName: '生活办公', iconKey: 'reminder', path: 'pages/tools/reminder/reminder', enabled: true, sort: 90, tags: ['倒计时', '到期', '提醒', '证件', '药品', '备忘', '手机日历'] },
  { id: 'group-tool', name: '分组排班助手', description: '随机/顺序/均衡排班分组，可存图或写入日历', categoryId: 'life', categoryName: '生活办公', iconKey: 'group-tool', path: 'pages/tools/group-tool/group-tool', enabled: true, sort: 100, tags: ['分组', '分团', '席位', '排班', '轮值', '名单', '随机', '均衡', '手机日历'] },
  { id: 'schedule-gen', name: '活动流程时间轴', description: '流程/作息模板 + 时段强度分布，可存图或批量入日历', categoryId: 'life', categoryName: '生活办公', iconKey: 'schedule-gen', path: 'pages/tools/schedule-gen/schedule-gen', enabled: true, sort: 110, tags: ['作息', '时间表', '婚礼', '会议', '团建', '发布会', '流程', '模板', '时段', '强度', '手机日历'] },
  // 课程表生成工具是多页工具（模板列表/约束配置/课表/名单 + 包内排课引擎），走 pkg-teach 分包；
  // 作息节次与 schedule-gen 共用主包 utils/school-periods.js，避免两份口径各自漂
  { id: 'class-plan', name: '课程表生成工具', description: '配天数节次、老师与各科权重下限，生成可拖拽交换的彩色课表，课表包发给同事拿来就用', categoryId: 'life', categoryName: '生活办公', iconKey: 'class-plan', path: 'pkg-teach/pages/plan-list/plan-list', enabled: true, sort: 115, tags: ['课表', '课程表', '排课', '生成课表', '教师', '拖拽交换', '权重', '下限', '锁定', '临时课表', '班级名单', 'CSV导入', '课表包', '作息模板'] },
  { id: 'doc-tpl', name: '常用文书生成', description: '12 类文书填空成文 + 发票抬头簿', categoryId: 'life', categoryName: '生活办公', iconKey: 'doc-tpl', path: 'pkg-doc/pages/doc-tpl/doc-tpl', enabled: true, sort: 120, tags: ['文书', '请假', '离职', '委托', '证明', '催款', '押金', '抬头'] },
  { id: 'receipt', name: '借条收据', description: '规范措辞生成借条收据，可存图分享', categoryId: 'life', categoryName: '生活办公', iconKey: 'receipt', path: 'pages/tools/receipt/receipt', enabled: true, sort: 170, tags: ['借条', '收据', '欠条', '大写', '模板', '图片', '分享'] },

  /* ================= 学习科普 edu ================= */
  // 学科速查/练习类已收敛到 study-hub 聚合入口（页面文件保留，从 hub 内跳转）；家庭常备药应用频繁，拆回独立条目
  // 纯清单型的「语言速查 lang-ref」已下线（只背缩写/词根/助词表，AI 一句就能给全且更准）；保留的 lang-tool 是限时默写与错题回炉，属交互不是清单
  { id: 'study-hub', name: '学习速查', description: '周期表（整套口诀）/学科/地理/人体速查 + 五十音限时练', categoryId: 'edu', categoryName: '学习科普', iconKey: 'study-hub', path: 'pages/tools/study-hub/study-hub', enabled: true, sort: 10, tags: ['周期表', '元素', '背诵口诀', '学科常识', '地理', '人体', '五十音', '语言练习', '速查'] },
  { id: 'medicine', name: '家庭常备药', description: '12 类常备药与护理要点，含用法禁忌与就医信号', categoryId: 'edu', categoryName: '学习科普', iconKey: 'medicine', path: 'pkg-edu/pages/medicine/medicine', enabled: true, sort: 20, tags: ['药品', '家庭药箱', '非处方药', '对症', '用法', '禁忌', '急救', '慢病', '儿科'] },
  // 旅行对话手册已从 study-hub 中拿掉入口、只保留独立条目（避免两处重复），场景句子越全越有用；
  // 页面与词表放在 pkg-travel 分包，以免 340+ 句文本占用主包体积额度
  { id: 'travel-talk', name: '旅行对话手册', description: '347 句出境英语常用会话，8 场景 42 环节配谐音与应答提示', categoryId: 'edu', categoryName: '学习科普', iconKey: 'travel-talk', path: 'pkg-travel/pages/travel-talk/travel-talk', enabled: true, sort: 30, tags: ['旅行', '出境', '英语', '对话', '点餐', '问路', '酒店', '机场', '就医', '购物', '打车', '退税', '海关申报', '停车', '打包', '骑行', '免税', '慢病', '灾害', '讲解'] },
  { id: 'pulse', name: '中医脉象模拟', description: '二十八脉振动模拟，点击感受不同脉象节奏与波形', categoryId: 'edu', categoryName: '学习科普', iconKey: 'pulse', path: 'pkg-tcm/pages/pulse/pulse', enabled: true, sort: 40, tags: ['中医', '脉象', '振动', '模拟', '浮脉', '沉脉', '滑脉', '涩脉', '学习', '科普'] },

  { id: 'jokes', name: '笑话大全', description: '80 条精选笑话分类浏览与搜索，可自建编辑收藏导入转发', categoryId: 'life', categoryName: '生活办公', iconKey: 'jokes', path: 'pkg-ref-life/pages/jokes/jokes', enabled: true, sort: 130, tags: ['笑话', '冷笑话', '谐音梗', '程序员', '解压', '收藏'] },
  { id: 'pwd-vault', name: '账号密码管理', description: '本机存账号密码，支持 Chrome CSV 导入', categoryId: 'life', categoryName: '生活办公', iconKey: 'pwd-vault', path: 'pages/tools/pwd-vault/pwd-vault', enabled: true, sort: 140, tags: ['密码', '账号', '本地', 'Chrome', 'CSV导入', '主密码'] },
  { id: 'web-browser', name: '在线网页访问', description: '输入网址全屏浏览（未配业务域名，暂不可用）', categoryId: 'life', categoryName: '生活办公', iconKey: 'web-browser', path: 'pages/tools/web-browser/web-browser', enabled: true, sort: 150, tags: ['网页', '浏览器', 'web-view', '网址', '在线', '业务域名', '暂不可用'] },
  { id: 'bookmark-manager', name: '书签管理器', description: '导入 Chrome 等书签 HTML，主密码解锁本机浏览', categoryId: 'life', categoryName: '生活办公', iconKey: 'bookmark-manager', path: 'pages/tools/bookmark-manager/bookmark-manager', enabled: true, sort: 160, tags: ['书签', 'Chrome', 'HTML导入', '收藏夹', '链接复制', '文件夹', '层级浏览', '主密码'] },
  { id: 'scan-collect', name: '扫码采集', description: '连续扫码去重计数，清点标记后存图/导 CSV', categoryId: 'life', categoryName: '生活办公', iconKey: 'scan-collect', path: 'pkg-img/pages/scan-collect/scan-collect', enabled: true, sort: 180, tags: ['扫码', '采集', '盘点', '收货', '签到', '去重', '清单', 'CSV', '导出', '表格图'] },

  { id: 'decision', name: '决策器', description: '输入备选项，随机帮你拍板，纠结时刻一键裁决', categoryId: 'life', categoryName: '生活办公', iconKey: 'decision', path: 'pages/tools/decision/decision', enabled: true, sort: 190, tags: ['决策', '选择', '随机', '抽签', '纠结', '拍板', '帮选'] },
  { id: 'gift-ledger', name: '记账单', description: '收送礼金记账，全屏账单过滤排序汇总，流水可导出', categoryId: 'life', categoryName: '生活办公', iconKey: 'gift-ledger', path: 'pages/tools/gift-ledger/gift-ledger', enabled: true, sort: 200, tags: ['人情', '礼金', '记账', '随礼', '往来', '收礼', '送礼', '导出'] },

  /* ================= 小游戏 game ================= */
  {
    id: 'undercover',
    name: '谁是卧底',
    description: '线下组队发牌器，卧底/白鹅双模式',
    categoryId: 'game',
    categoryName: '小游戏',
    iconKey: 'undercover',
    path: 'pages/tools/undercover/undercover',
    enabled: true,
    sort: 10,
    tags: ['谁是卧底', '白鹅', '双模式', '桌游', '聚会', '发牌', '同牌组', '小游戏']
  },
  { id: 'reaction', name: '反应速度测试', description: '变绿瞬间抢点，测你的手速与反应毫秒', categoryId: 'game', categoryName: '小游戏', iconKey: 'reaction', path: 'pkg-game/pages/reaction/reaction', enabled: true, sort: 20, tags: ['反应', '手速', '测试', '小游戏', '挑战'] },
  { id: 'memory-flip', name: '记忆翻牌', description: '翻开配对同款图案，三档难度练记忆力', categoryId: 'game', categoryName: '小游戏', iconKey: 'memory-flip', path: 'pkg-game/pages/memory-flip/memory-flip', enabled: true, sort: 30, tags: ['记忆', '翻牌', '配对', '益智', '小游戏'] },
  { id: 'game2048', name: '2048', description: '滑动合并数字，凑出 2048 的经典益智', categoryId: 'game', categoryName: '小游戏', iconKey: 'game2048', path: 'pkg-game/pages/game2048/game2048', enabled: true, sort: 40, tags: ['2048', '数字', '滑动', '合并', '益智', '小游戏'] },
  { id: 'mines', name: '扫雷', description: '首点安全布雷，翻开避雷插旗清盘', categoryId: 'game', categoryName: '小游戏', iconKey: 'mines', path: 'pkg-game/pages/mines/mines', enabled: true, sort: 50, tags: ['扫雷', '地雷', '益智', '经典', '小游戏'] },
  { id: 'sudoku', name: '数独', description: '唯一解题面，三档难度，冲突高亮与提示', categoryId: 'game', categoryName: '小游戏', iconKey: 'sudoku', path: 'pkg-game/pages/sudoku/sudoku', enabled: true, sort: 60, tags: ['数独', '逻辑', '益智', '填数', '经典', '小游戏'] },
  { id: 'truth-dare', name: '真心话大冒险', description: '聚会抽题开奖，尺度可选，附完整题库浏览', categoryId: 'game', categoryName: '小游戏', iconKey: 'truth-dare', path: 'pkg-game/pages/truth-dare/truth-dare', enabled: true, sort: 70, tags: ['真心话', '大冒险', '聚会', '桌游', '抽题', '题库', '小游戏'] }
];

/* ================= 展示顺序（首页真正吃的就是这份顺序） ================= */
// 原则：把有实际使用意义的排前面——文件/号码处理、图片、密码与书签网址这类天天用的优先；
// 开发速查与 SQL 语法大全保持前两位（约定需求），纯速查表与低频转换靠后。
// 改顺序只需改这份清单，不用去登记块里剪切整条记录；sort 字段会按这份清单统一改写，
// 两个口径（展示序 / sort）永远对齐，不会出现「以为排好了但页面没变」的假完成。
// 漏项会被排到最后、重复项后者无效，由 check-batch 的目录断言兜住。
const DISPLAY_ORDER = [
  // —— 第一档：开发速查/SQL 恒前二，随后是本次要求前置的 8 个高频工具，再接原第一档其余 ——
  'dev-hub', 'sql',
  'pwd-vault', 'bookmark-manager', 'todo', 'reminder', 'markdown', 'epub-reader', 'zip-viewer', 'gift-ledger',
  'excel', 'check-hub', 'photo-tool', 'scan-collect', 'qrcode', 'website',
  // —— 第二档：开发/文本日常处理，身份证号与日期测算常用故提前 ——
  'json', 'base64', 'url-param', 'hash', 'timestamp', 'uuid',
  'regex', 'jwt', 'cron', 'ascii', 'enterprise-system',
  'text-line', 'redeem-code', 'text-stat', 'text-diff', 'case-convert',
  'text-clean', 's2t', 'prompt-lib',
  'idcard', 'date-plan',
  // —— 第三档：文件阅读与计算、颜色/编码补位 ——
  'spec-ref', 'calc-hub', 'exif-tool',
  'color', 'palette', 'hex-convert', 'unicode', 'yaml', 'xml', 'morse', 'braille',
  // —— 第四档：生活办公低频项与入口型工具（课程表生成工具与排班/作息同属一档，放在它们前面）——
  'class-plan', 'group-tool', 'schedule-gen', 'doc-tpl', 'receipt',
  'holiday', 'phone', 'random-draw', 'pwd-check', 'jokes', 'web-browser', 'decision',
  // —— 第五档：学习科普与游戏 ——
  'study-hub', 'medicine', 'travel-talk', 'pulse',
  'undercover', 'reaction', 'memory-flip', 'game2048', 'mines', 'sudoku', 'truth-dare'
];
const LAST = 1e4;   // 未列入清单的工具排末尾（不丢记录，只丢优先级）
const RANK = {};
DISPLAY_ORDER.forEach((id, i) => { RANK[id] = i; });
function rankOf(t) { return Object.prototype.hasOwnProperty.call(RANK, t.id) ? RANK[t.id] : LAST; }
// 就地重排：sort 后的数组就是首页的数组（index.js 直接按这个顺序渲染）
module.exports.sort((a, b) => rankOf(a) - rankOf(b));
// sort 改写为全局展示序号：同分类内必然唯一，且与物理顺序同口径
module.exports.forEach((t, i) => { t.sort = i + 1; });

// 分类同样集中维护；首页不要写死每个工具。
// 8 个业务分类 + 全部工具 = 9 个标签（≤10）。finance 分类已随财务计算器并入 calc-hub 而移除；
// 新增同类工具直接归入对应块；待开发：便签/纪要/提示词→life，各类速查表按内容并入 developer/calc/text。
// 标签顺序同样按“实用优先”排：开发工具居首，文件图片/生活办公紧跟，编码转换与学习科普等速查型往后靠。
module.exports.categories = [
  { id: 'all', name: '全部工具' },
  { id: 'developer', name: '开发工具' },
  { id: 'file', name: '文件图片' },
  { id: 'life', name: '生活办公' },
  { id: 'text', name: '文本工具' },
  { id: 'calc', name: '计算工具' },
  { id: 'convert', name: '编码转换' },
  { id: 'edu', name: '学习科普' },
  { id: 'game', name: '小游戏' }
];
