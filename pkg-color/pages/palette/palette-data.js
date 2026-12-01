// 配色美学词表：11 个风格分类共 88 组配色，每组 5 个色值（从浅到深或按主次排列）。
// 色值一律写成大写 HEX，供页面直接做色带展示、复制与对比度计算；文案只给「风格 + 适用场景」，
// 具体主色/辅色/文字色的判定由 palette-color.js 在本机实时算，不写死在数据里，避免与色值脱节。
module.exports.cats = [
  '莫兰迪灰调', '中国传统色', '商务与科技', '自然与大地', '甜品与奶油',
  '渐变背景', '暗色与霓虹', '极简与黑白', '秋冬暖调', 'UI 与数据可视化', '服饰与穿搭'
];

module.exports.palettes = [
  /* ======== 莫兰迪灰调 ======== */
  { id: 'p001', name: '雾都灰粉', cat: '莫兰迪灰调', scene: '家居软装、母婴页面', colors: ['#C9C1B6', '#E3D9CF', '#B79A8E', '#8E7A73', '#5F5B57'] },
  { id: 'p002', name: '灰蓝晨雾', cat: '莫兰迪灰调', scene: '性冷淡风详情页', colors: ['#A7B4BD', '#CBD6DB', '#8896A3', '#62707C', '#DDE2E4'] },
  { id: 'p003', name: '燕麦奶咖', cat: '莫兰迪灰调', scene: '咖啡门店、菜单', colors: ['#D8CBB8', '#BFA88F', '#8C7259', '#E9E1D6', '#6E5B48'] },
  { id: 'p004', name: '豆沙静物', cat: '莫兰迪灰调', scene: '相册排版、请柬', colors: ['#C09A97', '#E0C7C1', '#97706F', '#6C4E4E', '#EFE3DE'] },
  { id: 'p005', name: '石灰绿调', cat: '莫兰迪灰调', scene: '绿植店铺、文艺海报', colors: ['#A9B3A2', '#CBD2C4', '#7E8B77', '#56604F', '#E5E8E1'] },
  { id: 'p006', name: '灰紫薄暮', cat: '莫兰迪灰调', scene: '香氛、女性向落地页', colors: ['#B0A6B8', '#D6CEDD', '#8A7C95', '#5F5568', '#EDE8F0'] },
  { id: 'p007', name: '陶土米白', cat: '莫兰迪灰调', scene: '手作陶瓷、民宿介绍', colors: ['#C99A7B', '#E8D6C5', '#A0705A', '#6E4E3F', '#F3EAE1'] },
  { id: 'p008', name: '雾霾全灰', cat: '莫兰迪灰调', scene: '极简工业风 banner', colors: ['#B9BDC2', '#D5D8DB', '#969BA2', '#6D727A', '#E8EAEC'] },

  /* ======== 中国传统色 ======== */
  { id: 'p009', name: '天青月白', cat: '中国传统色', scene: '瓷器、茶文化页面', colors: ['#A4C4C9', '#DFEFEA', '#6EA4A8', '#35767A', '#F4FBF8'] },
  { id: 'p010', name: '朱砂宫墙', cat: '中国传统色', scene: '节庆、故宫风海报', colors: ['#C83C39', '#E8A39C', '#8E2B28', '#F2E4DC', '#5A1A18'] },
  { id: 'p011', name: '黛山墨绿', cat: '中国传统色', scene: '水墨山水、书房', colors: ['#2F4858', '#5D7A8C', '#97AEBB', '#C8D6DC', '#1B2A34'] },
  { id: 'p012', name: '藤黄缃梨', cat: '中国传统色', scene: '国风童书、插画', colors: ['#E8B43C', '#F3D9A0', '#B6862C', '#6E4F1C', '#FAEFD4'] },
  { id: 'p013', name: '胭脂藕荷', cat: '中国传统色', scene: '汉服、婚庆请柬', colors: ['#B94A62', '#E3A3B1', '#8C2F45', '#F3DCE1', '#5E1F2E'] },
  { id: 'p014', name: '青瓷松绿', cat: '中国传统色', scene: '茶叶、养生类目', colors: ['#87C3A8', '#D5EADF', '#4E9376', '#2C6450', '#EFF7F2'] },
  { id: 'p015', name: '石紫棠梨', cat: '中国传统色', scene: '戏曲、非遗展览', colors: ['#8E6C9F', '#CDB4D6', '#6A4E78', '#3E2C48', '#EDE2F2'] },
  { id: 'p016', name: '赭石丹橘', cat: '中国传统色', scene: '敦煌风、秋分文案', colors: ['#B4623B', '#E6A67C', '#8A4526', '#F4DEC9', '#5C2C18'] },

  /* ======== 商务与科技 ======== */
  { id: 'p017', name: '深海商务', cat: '商务与科技', scene: '年报、官网首屏', colors: ['#0B2545', '#13315C', '#1D4E89', '#3E7CB1', '#E5EAF0'] },
  { id: 'p018', name: '钢蓝灰度', cat: '商务与科技', scene: '后台系统、数据面板', colors: ['#242A3C', '#2E5478', '#6F8BA6', '#C7D3DE', '#F1F4F7'] },
  { id: 'p019', name: '靛蓝极简', cat: '商务与科技', scene: 'SaaS 落地页', colors: ['#1B1F3B', '#3D4B76', '#6C7FB8', '#B9C4E0', '#EEF1F8'] },
  { id: 'p020', name: '墨绿金融', cat: '商务与科技', scene: '基金、保险理财', colors: ['#14342B', '#2A5C46', '#5C8B74', '#B4CBBB', '#EDF3EE'] },
  { id: 'p021', name: '灰蓝报表', cat: '商务与科技', scene: 'PPT 模板、图表', colors: ['#37474F', '#5C7788', '#8FAABE', '#CBDDE8', '#F3F7FA'] },
  { id: 'p022', name: '藏青金线', cat: '商务与科技', scene: '高端会所、会员卡片', colors: ['#102139', '#1F3A5F', '#C9A227', '#E8D9A0', '#F5F2E6'] },
  { id: 'p023', name: '石墨橙点', cat: '商务与科技', scene: '硬件产品、发布会', colors: ['#2B2B2E', '#4A4A50', '#7C7C85', '#D4D4D8', '#E8874A'] },
  { id: 'p024', name: '电光蓝紫', cat: '商务与科技', scene: 'AI、云服务首页', colors: ['#1E2A78', '#3F51B5', '#7986CB', '#C5CAE9', '#00B0FF'] },

  /* ======== 自然与大地 ======== */
  { id: 'p025', name: '苔原晨露', cat: '自然与大地', scene: '户外品牌、环保页', colors: ['#3E5C41', '#6B8F71', '#A8C3A9', '#DDE8D9', '#F4F7F1'] },
  { id: 'p026', name: '松林暮色', cat: '自然与大地', scene: '露营、登山内容', colors: ['#1E3B2F', '#2E5C46', '#4C8C6A', '#8FBF9F', '#E3EFE6'] },
  { id: 'p027', name: '沙漠日落', cat: '自然与大地', scene: '旅行 vlog 封面', colors: ['#E8C393', '#D49A6A', '#B06B4B', '#7A4632', '#2E1F1A'] },
  { id: 'p028', name: '雪山湖泊', cat: '自然与大地', scene: '冰川、湖泊题材', colors: ['#DCE9EF', '#A7C7D7', '#6E9DB5', '#3F6B82', '#1E3A4A'] },
  { id: 'p029', name: '麦浪秋日', cat: '自然与大地', scene: '农产品、丰收节', colors: ['#F0DBA8', '#D9B96B', '#A8853F', '#6E5628', '#FBF3DE'] },
  { id: 'p030', name: '雨林层次', cat: '自然与大地', scene: '科普、生态专题', colors: ['#0F2A1F', '#1E4632', '#386E4D', '#68A67F', '#B7DCC0'] },
  { id: 'p031', name: '陶原红土', cat: '自然与大地', scene: '越野、地质纪录', colors: ['#C9613C', '#E19B6F', '#A8462B', '#6E2C1D', '#F1D9C6'] },
  { id: 'p032', name: '海岸礁石', cat: '自然与大地', scene: '海岛游、潜水', colors: ['#5D737E', '#8FA9B2', '#C3D4D8', '#E7EEF0', '#2F4858'] },

  /* ======== 甜品与奶油 ======== */
  { id: 'p033', name: '奶油草莓', cat: '甜品与奶油', scene: '烘焙店、甜品菜单', colors: ['#FFE6E6', '#FFC9C9', '#FFA5A5', '#E88A8A', '#FBF6F0'] },
  { id: 'p034', name: '香芋奶盖', cat: '甜品与奶油', scene: '奶茶、甜品包装', colors: ['#EFE6F5', '#D6C3E8', '#B79AD6', '#9370B0', '#F8F4FB'] },
  { id: 'p035', name: '抹茶生巧', cat: '甜品与奶油', scene: '日式甜点、咖啡', colors: ['#E6F0DC', '#C3DBB4', '#96BF7F', '#6B9455', '#F6FAF2'] },
  { id: 'p036', name: '焦糖布丁', cat: '甜品与奶油', scene: '下午茶、甜品海报', colors: ['#F6E3C8', '#E2BD8C', '#C2915A', '#8E6234', '#FFF7EA'] },
  { id: 'p037', name: '蓝莓酸奶', cat: '甜品与奶油', scene: '乳品、早餐页', colors: ['#EAF0FA', '#C6D6F0', '#94B2DC', '#5F82B8', '#F7FAFF'] },
  { id: 'p038', name: '蜜桃气泡', cat: '甜品与奶油', scene: '果茶、汽水广告', colors: ['#FFEFE4', '#FFD6BC', '#FFAF86', '#E8825C', '#FFF8F2'] },
  { id: 'p039', name: '薄荷巧克力', cat: '甜品与奶油', scene: '冰品、夏季活动', colors: ['#DFF2EC', '#A8DCCB', '#5FB99B', '#2F6B59', '#F4FBF8'] },
  { id: 'p040', name: '杏仁牛轧', cat: '甜品与奶油', scene: '伴手礼、年货', colors: ['#F5EDE2', '#E2D3BF', '#C3A98B', '#8A6E50', '#FBF7F0'] },

  /* ======== 渐变背景 ======== */
  { id: 'p041', name: '晨曦橘粉', cat: '渐变背景', scene: '启动页、活动主视觉', colors: ['#FF9A62', '#FF6A88', '#FFD9A0', '#FF4E8E', '#FFE9D6'] },
  { id: 'p042', name: '极光青紫', cat: '渐变背景', scene: '科技峰会、直播底图', colors: ['#00C9A7', '#0FF0FC', '#7A5CFF', '#B39DFF', '#EAF7FF'] },
  { id: 'p043', name: '暮色蓝紫', cat: '渐变背景', scene: '音乐 App、播客', colors: ['#4A6CF7', '#8B5CF6', '#C4A5FF', '#F0E6FF', '#1E2A78'] },
  { id: 'p044', name: '蜜桃落日', cat: '渐变背景', scene: '电商大促 banner', colors: ['#FFB75E', '#ED8F03', '#FF7E5F', '#FEB47B', '#FFF2DE'] },
  { id: 'p045', name: '海洋深邃', cat: '渐变背景', scene: '浏览器、云产品', colors: ['#2193B0', '#6DD5ED', '#1B4965', '#5FA8D3', '#E0F4FA'] },
  { id: 'p046', name: '森林薄雾', cat: '渐变背景', scene: '健康、运动课程', colors: ['#134E5E', '#71B280', '#2E7D5B', '#A8D5BA', '#EAF6EE'] },
  { id: 'p047', name: '草莓牛奶', cat: '渐变背景', scene: '少女系、情人节', colors: ['#FF9EBB', '#FFC3A0', '#FFAFBD', '#FFE2E6', '#F7A8B8'] },
  { id: 'p048', name: '紫罗兰夜', cat: '渐变背景', scene: '暗夜系会员页', colors: ['#41295A', '#2F0743', '#6B4279', '#A47EB3', '#E8DAEF'] },

  /* ======== 暗色与霓虹 ======== */
  { id: 'p049', name: '深空终端', cat: '暗色与霓虹', scene: '代码编辑器、文档站', colors: ['#0D1117', '#161B22', '#21262D', '#7EE787', '#58A6FF'] },
  { id: 'p050', name: '暗夜琥珀', cat: '暗色与霓虹', scene: '威士忌、雪茄吧', colors: ['#1B1B1F', '#2A2A30', '#4A4553', '#E8A33D', '#F3D9A6'] },
  { id: 'p051', name: '石墨洋红', cat: '暗色与霓虹', scene: '潮流、球鞋发售', colors: ['#17171B', '#26262C', '#D946A2', '#7C3AED', '#E9D5FF'] },
  { id: 'p052', name: '午夜青蓝', cat: '暗色与霓虹', scene: '监控大屏、夜色专题', colors: ['#051923', '#142D3E', '#2A6F8F', '#4FB0C6', '#D7EFF7'] },
  { id: 'p053', name: '黑金质感', cat: '暗色与霓虹', scene: '奢侈品、邀请函', colors: ['#101010', '#1E1B15', '#C9A227', '#E5C97A', '#F4EBC7'] },
  { id: 'p054', name: '霓虹赛博', cat: '暗色与霓虹', scene: '电竞、科幻企划', colors: ['#0B0B1A', '#1A1A33', '#00F5D4', '#FF3C7B', '#FFD166'] },
  { id: 'p055', name: '深蓝灰阶', cat: '暗色与霓虹', scene: '暗色模式 UI', colors: ['#0F172A', '#1E293B', '#334155', '#64748B', '#CBD5E1'] },
  { id: 'p056', name: '紫夜星云', cat: '暗色与霓虹', scene: '天文、冥想应用', colors: ['#1A1030', '#2B1B4D', '#5B3E96', '#A472D8', '#E6D7F7'] },

  /* ======== 极简与黑白 ======== */
  { id: 'p057', name: '纯墨分纸', cat: '极简与黑白', scene: '杂志排版、书法', colors: ['#111111', '#3A3A3A', '#6E6E6E', '#B4B4B4', '#F2F2F2'] },
  { id: 'p058', name: '冷灰分层', cat: '极简与黑白', scene: '工具类界面', colors: ['#1C2130', '#39415A', '#6C7A94', '#AFC0D4', '#F1F4F8'] },
  { id: 'p059', name: '暖灰纸感', cat: '极简与黑白', scene: '笔记本、手账', colors: ['#26211C', '#4A3F36', '#7C6D5D', '#C0B2A1', '#EFE7DA'] },
  { id: 'p060', name: '中性五分', cat: '极简与黑白', scene: '线框图、原型稿', colors: ['#1F1F1F', '#4D4D4D', '#808080', '#B3B3B3', '#EDEDED'] },
  { id: 'p061', name: '蓝墨白纸', cat: '极简与黑白', scene: '学术、论文模板', colors: ['#14213D', '#2E4372', '#5A76B8', '#AFC2E5', '#F5F7FB'] },
  { id: 'p062', name: '石墨单点', cat: '极简与黑白', scene: '摄影集、黑白影像', colors: ['#1B1B1E', '#323237', '#5A5A62', '#A9A9B1', '#E6E6EA'] },
  { id: 'p063', name: '灰度印刷', cat: '极简与黑白', scene: '报纸、长文阅读', colors: ['#232323', '#454545', '#787878', '#C4C4C4', '#F7F7F7'] },
  { id: 'p064', name: '米白微黄', cat: '极简与黑白', scene: '护眼模式、书院', colors: ['#2C2A26', '#57534A', '#8C8577', '#CFC8B8', '#F6F2E9'] },

  /* ======== 秋冬暖调 ======== */
  { id: 'p065', name: '枫叶红酒', cat: '秋冬暖调', scene: '红酒、秋季企划', colors: ['#8C2F39', '#B5495B', '#D98A7C', '#EBC7A8', '#F7EDE2'] },
  { id: 'p066', name: '焦糖栗棕', cat: '秋冬暖调', scene: '栗子、暖冬咖啡', colors: ['#6E4B3A', '#96705A', '#C89B7C', '#E4C9AC', '#F5E8DA'] },
  { id: 'p067', name: '芥末暖黄', cat: '秋冬暖调', scene: '复古海报、市集', colors: ['#B08D2E', '#D9B84A', '#EDD585', '#F4EAC5', '#6E5320'] },
  { id: 'p068', name: '南瓜肉桂', cat: '秋冬暖调', scene: '万圣节、感恩节', colors: ['#C9622F', '#E68A3C', '#F2B85C', '#E9D8B8', '#7A4B2A'] },
  { id: 'p069', name: '松针冬青', cat: '秋冬暖调', scene: '圣诞、年会布置', colors: ['#1F3D2B', '#3E6B4A', '#6E9B62', '#B8CBA2', '#EDEFE2'] },
  { id: 'p070', name: '莓果奶昔', cat: '秋冬暖调', scene: '果酱、热饮菜单', colors: ['#7A2E4A', '#B3456A', '#E17A96', '#F2B8C6', '#FBECEF'] },
  { id: 'p071', name: '大地卡其', cat: '秋冬暖调', scene: '风衣、工装外套', colors: ['#6E5E43', '#9E8B62', '#C4B189', '#E0D3B4', '#F2EBDD'] },
  { id: 'p072', name: '烟灰玫瑰', cat: '秋冬暖调', scene: '干花、花艺工作室', colors: ['#9B6B6B', '#C2908F', '#DDB2AE', '#F0DCD6', '#6E4A48'] },

  /* ======== UI 与数据可视化 ======== */
  { id: 'p073', name: '语义四态', cat: 'UI 与数据可视化', scene: '成功/信息/警告/错误', colors: ['#2F855A', '#3182CE', '#DD6B20', '#C53030', '#EDF2F7'] },
  { id: 'p074', name: '图表序列', cat: 'UI 与数据可视化', scene: '折线柱状配色序列', colors: ['#4E79A7', '#F28E2B', '#E15759', '#76B7B2', '#59A14F'] },
  { id: 'p075', name: '表格斑马', cat: 'UI 与数据可视化', scene: '表格隔行底色', colors: ['#FFFFFF', '#F7F9FC', '#EDF1F7', '#CBD5E1', '#1E293B'] },
  { id: 'p076', name: '蓝紫强调', cat: 'UI 与数据可视化', scene: '主色 + 强调色按钮', colors: ['#4361EE', '#4CC9F0', '#7209B7', '#F72585', '#EAF0FF'] },
  { id: 'p077', name: '清新薄荷', cat: 'UI 与数据可视化', scene: '医疗、健康类小程序', colors: ['#11998E', '#38EF7D', '#0E7C66', '#A8E6CF', '#F2FBF6'] },
  { id: 'p078', name: '珊瑚日落', cat: 'UI 与数据可视化', scene: '社区、消息卡片', colors: ['#FF6B6B', '#FFA07A', '#FFD3B6', '#FFA48F', '#FFF0E6'] },
  { id: 'p079', name: '品牌撞色', cat: 'UI 与数据可视化', scene: '黄蓝红三色强调', colors: ['#1B1B1E', '#F2C94C', '#2D9CDB', '#EB5757', '#F5F5F5'] },
  { id: 'p080', name: '数据冷调', cat: 'UI 与数据可视化', scene: '地图分层、热力底图', colors: ['#1F3A5F', '#2E86AB', '#4FA3D1', '#A7D5E8', '#EDF6FA'] },

  /* ======== 服饰与穿搭 ======== */
  { id: 'p081', name: '通勤燕麦', cat: '服饰与穿搭', scene: '基础款、胶囊衣橱', colors: ['#EFE7DA', '#C0B2A1', '#7C6D5D', '#4A3F36', '#26211C'] },
  { id: 'p082', name: '法式蓝白', cat: '服饰与穿搭', scene: '衬衫、海边度假', colors: ['#1D3557', '#457B9D', '#A8D0E6', '#F1FAFE', '#E63946'] },
  { id: 'p083', name: '盐系灰蓝', cat: '服饰与穿搭', scene: '日系通勤、校服感', colors: ['#DCE5EC', '#A9BFD0', '#6E8CA6', '#35566F', '#F5F8FA'] },
  { id: 'p084', name: '复古酒红', cat: '服饰与穿搭', scene: '秋冬大衣、皮件', colors: ['#5C1F2E', '#8E3B4E', '#C98A8A', '#E7C9B8', '#F4EDE4'] },
  { id: 'p085', name: '学院藏青', cat: '服饰与穿搭', scene: '西装、学院制服', colors: ['#14213D', '#26416B', '#4C79A8', '#B8C9DC', '#F1F4F9'] },
  { id: 'p086', name: '日系卡其', cat: '服饰与穿搭', scene: '工装裤、风衣', colors: ['#B5986A', '#D6C3A1', '#8B7448', '#4E4231', '#EFE6D5'] },
  { id: 'p087', name: '极简全黑', cat: '服饰与穿搭', scene: '暗黑风、机能穿搭', colors: ['#111111', '#2B2B2B', '#525252', '#8C8C8C', '#D6D6D6'] },
  { id: 'p088', name: '春日樱雾', cat: '服饰与穿搭', scene: '樱花季、轻女装', colors: ['#FCE4EC', '#F8BBD0', '#E58FB5', '#B76E79', '#FFF5F7'] }
];
