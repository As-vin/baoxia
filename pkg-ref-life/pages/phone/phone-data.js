// 常用电话号码速查数据：分类顺序即页面标签顺序。
// 字段：name 名称/单位 | number 号码 | desc 说明 | category 所属分类。
// 号码为全国通用的公共服务 / 客服 / 政务热线；部分地方性服务请以本地公布为准。
module.exports.categories = ['紧急报警', '政务热线', '公共事业', '通信运营商', '银行客服', '保险证券', '交通出行', '邮政快递', '生活查号'];

module.exports.phones = [
  // ────────── 紧急报警 ──────────
  { number: '110', name: '公安报警', category: '紧急报警', desc: '刑事/治安案件、紧急求助。可发短信至 12110（异地加区号后三位）。' },
  { number: '119', name: '火警', category: '紧急报警', desc: '火灾报警、抢险救援。' },
  { number: '120', name: '医疗急救', category: '紧急报警', desc: '突发疾病、意外受伤的急救呼叫。' },
  { number: '122', name: '交通事故报警', category: '紧急报警', desc: '道路交通事故报警与救援。' },
  { number: '96110', name: '反诈专线', category: '紧急报警', desc: '国家反诈中心预警劝阻专线，遇到可疑来电可拨打核实。' },
  { number: '12110', name: '短信报警', category: '紧急报警', desc: '不便语音时短信息报警；异地报警在号码后加当地区号后三位。' },
  { number: '12395', name: '海上搜救', category: '紧急报警', desc: '船舶海上遇险、落水与海上污染报警。' },
  { number: '12350', name: '安全生产举报', category: '紧急报警', desc: '安全隐患、非法违法生产行为举报。' },

  // ────────── 政务热线 ──────────
  { number: '12345', name: '政务服务便民热线', category: '政务热线', desc: '各类政务咨询、投诉、求助的总热线（一号对外）。' },
  { number: '12315', name: '市场监管 / 消费者投诉', category: '政务热线', desc: '消费维权、假冒伪劣、价格违法举报。' },
  { number: '12333', name: '人力资源社会保障', category: '政务热线', desc: '社保、医保、劳动关系、就业咨询。' },
  { number: '12348', name: '法律援助', category: '政务热线', desc: '法律咨询与法律援助申请。' },
  { number: '12369', name: '环保举报', category: '政务热线', desc: '污染环境、生态破坏行为举报。' },
  { number: '12320', name: '卫生热线', category: '政务热线', desc: '公共卫生、医疗健康投诉与建议。' },
  { number: '12321', name: '网络不良信息举报', category: '政务热线', desc: '垃圾短信、骚扰电话、网络诈骗信息举报。' },
  { number: '12377', name: '网络违法和不良信息举报', category: '政务热线', desc: '违法和不良信息举报中心。' },
  { number: '12316', name: '三农服务', category: '政务热线', desc: '农业农村政策、农资打假咨询。' },
  { number: '12308', name: '外交部全球领保热线', category: '政务热线', desc: '海外中国公民领事保护与协助（+86-10-12308）。' },
  { number: '12355', name: '青少年服务台', category: '政务热线', desc: '青少年心理咨询、法律与成长服务。' },
  { number: '12338', name: '妇女维权热线', category: '政务热线', desc: '妇女儿童权益维护与帮扶。' },
  { number: '12365', name: '质量监督', category: '政务热线', desc: '产品质量、计量、标准化投诉举报。' },
  { number: '12366', name: '税务服务', category: '政务热线', desc: '办税咨询、发票问题、税收违法行为举报。' },
  { number: '12329', name: '住房公积金', category: '政务热线', desc: '公积金缴存、贷款、提取政策查询。' },
  { number: '12351', name: '工会职工维权', category: '政务热线', desc: '劳动关系、欠薪、职工困难帮扶与法律咨询。' },
  { number: '12318', name: '文化市场举报', category: '政务热线', desc: '非法出版物、上网场所、演出与旅游市场举报。' },
  { number: '12313', name: '烟草专卖举报', category: '政务热线', desc: '假冒卷烟、非法经营烟草制品举报。' },
  { number: '12339', name: '国家安全机关举报', category: '政务热线', desc: '间谍行为、危害国家安全线索举报。' },
  { number: '12380', name: '选人用人举报', category: '政务热线', desc: '干部选拔任用与换届纪律问题举报。' },

  // ────────── 公共事业 ──────────
  { number: '95598', name: '国家电网供电服务', category: '公共事业', desc: '停电报修、用电咨询、电费查询。' },
  { number: '12358', name: '价格举报', category: '公共事业', desc: '水电气暖等价格违法、乱收费举报。' },
  { number: '12121', name: '气象服务', category: '公共事业', desc: '天气预报与气象灾害预警查询。' },
  { number: '114', name: '电话查号台', category: '公共事业', desc: '查询单位、商家电话号码与转接服务。' },
  { number: '12319', name: '城建与市政服务', category: '公共事业', desc: '供水、供气、供热、路灯与市政设施报修；不少城市已并入 12345。' },
  { number: '12360', name: '海关服务', category: '公共事业', desc: '进出口通关、关税与快件报关咨询。' },

  // ────────── 通信运营商 ──────────
  { number: '10086', name: '中国移动', category: '通信运营商', desc: '业务办理、话费查询、故障报修。' },
  { number: '10010', name: '中国联通', category: '通信运营商', desc: '业务办理、话费查询、宽带报修。' },
  { number: '10000', name: '中国电信', category: '通信运营商', desc: '业务办理、话费查询、故障申告。' },
  { number: '10099', name: '中国广电', category: '通信运营商', desc: '广电 192 号段移动业务客服。' },
  { number: '10080', name: '移动服务质量监督', category: '通信运营商', desc: '对 10086 处理结果不满时投诉升级。' },
  { number: '10011', name: '联通话费充值查询', category: '通信运营商', desc: '自助查话费、充值与余额。' },

  // ────────── 银行客服 ──────────
  { number: '95588', name: '工商银行', category: '银行客服', desc: '存折/银行卡挂失、业务咨询。' },
  { number: '95533', name: '建设银行', category: '银行客服', desc: '业务咨询、紧急挂失。' },
  { number: '95599', name: '农业银行', category: '银行客服', desc: '业务咨询、信用卡、挂失。' },
  { number: '95566', name: '中国银行', category: '银行客服', desc: '业务咨询、跨境与外汇服务。' },
  { number: '95559', name: '交通银行', category: '银行客服', desc: '业务咨询与挂失。' },
  { number: '95555', name: '招商银行', category: '银行客服', desc: '一站式客服、信用卡。' },
  { number: '95580', name: '邮储银行', category: '银行客服', desc: '业务咨询、挂失。' },
  { number: '95561', name: '兴业银行', category: '银行客服', desc: '业务咨询与信用卡客服。' },
  { number: '95568', name: '民生银行', category: '银行客服', desc: '业务咨询、挂失。' },
  { number: '95528', name: '浦发银行', category: '银行客服', desc: '业务咨询与客服。' },
  { number: '95595', name: '光大银行', category: '银行客服', desc: '业务咨询、信用卡。' },
  { number: '95508', name: '广发银行', category: '银行客服', desc: '信用卡与业务客服。' },
  { number: '95558', name: '中信银行', category: '银行客服', desc: '业务咨询、挂失与信用卡。' },
  { number: '95577', name: '华夏银行', category: '银行客服', desc: '业务咨询与紧急挂失。' },

  // ────────── 保险证券 ──────────
  { number: '95519', name: '中国人寿', category: '保险证券', desc: '投保、理赔、保单服务。' },
  { number: '95511', name: '中国平安', category: '保险证券', desc: '平安产险/寿险/银行综合客服。' },
  { number: '95500', name: '中国太保', category: '保险证券', desc: '太平洋保险报案与服务。' },
  { number: '95518', name: '中国人保', category: '保险证券', desc: 'PICC 财产险报案、车险理赔。' },
  { number: '95567', name: '新华保险', category: '保险证券', desc: '保全、理赔与保单服务。' },
  { number: '95589', name: '中国太平', category: '保险证券', desc: '太平人寿/财险报案与客服。' },
  { number: '95522', name: '泰康人寿', category: '保险证券', desc: '保单服务与健康险理赔。' },
  { number: '95597', name: '华泰证券', category: '保险证券', desc: '开户、交易与业务咨询。' },
  { number: '12378', name: '银行保险消费者投诉', category: '保险证券', desc: '国家金融监管部门受理银行/保险纠纷投诉。' },

  // ────────── 交通出行 ──────────
  { number: '12306', name: '铁路客户服务中心', category: '交通出行', desc: '火车票售票、退改签与咨询。' },
  { number: '12122', name: '高速公路救援', category: '交通出行', desc: '全国高速公路报警与救援电话。' },
  { number: '12328', name: '交通运输服务监督', category: '交通出行', desc: '公路/水路/运输服务投诉与建议。' },
  { number: '95583', name: '中国国际航空', category: '交通出行', desc: '国航订票与客服。' },
  { number: '95530', name: '中国东方航空', category: '交通出行', desc: '东航订票与客服。' },
  { number: '95539', name: '中国南方航空', category: '交通出行', desc: '南航订票与客服。' },
  { number: '95339', name: '海南航空', category: '交通出行', desc: '海航订票与客服。' },
  { number: '12123', name: '交管综合服务', category: '交通出行', desc: '驾驶证/行驶证业务、违法处理与事故快处。' },
  { number: '12323', name: '民航服务质量监督', category: '交通出行', desc: '对航空公司、机场服务处理不满时投诉。' },

  // ────────── 邮政快递 ──────────
  { number: '11183', name: '中国邮政 / EMS', category: '邮政快递', desc: '邮件查询、揽收、邮政业务客服。' },
  { number: '95338', name: '顺丰速运', category: '邮政快递', desc: '寄件下单、快件查询与理赔。' },
  { number: '9519666', name: '中通快递', category: '邮政快递', desc: '快件查询与客服。' },
  { number: '95554', name: '圆通速递', category: '邮政快递', desc: '寄件查询与客服。' },
  { number: '95546', name: '韵达速递', category: '邮政快递', desc: '全国客服热线。' },
  { number: '95543', name: '申通快递', category: '邮政快递', desc: '寄件下单与快件查询。' },
  { number: '950616', name: '京东物流', category: '邮政快递', desc: '寄件、上门取件与理赔客服。' },
  { number: '95353', name: '德邦快递', category: '邮政快递', desc: '大件与物流下单、查询。' },
  { number: '11185', name: '邮政业务', category: '邮政快递', desc: '邮政营业窗口业务咨询、挂号信与包裹查询。' },

  // ────────── 生活查号 ──────────
  { number: '12580', name: '移动信息生活服务', category: '生活查号', desc: '号码查询、商家转接与生活信息（移动用户）。' },
  { number: '116114', name: '联通号码百事通', category: '生活查号', desc: '号码查询、生活信息服务（联通用户，以官方为准）。' }
];
