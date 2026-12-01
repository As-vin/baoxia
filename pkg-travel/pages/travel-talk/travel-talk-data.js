// 旅行对话手册数据：一级为场景（机场/酒店/餐饮/交通/购物/就医/紧急/观光），二级为该场景下的具体环节。
// 每条 { badge, title, sub, desc, note, subject, cat }：title 是要说出口的英文整句，sub 中文意思，
// desc 中文谐音（零基础救急用），note 是对方可能的回答、可替换关键词或注意事项。
module.exports.subjects = [
  {
    name: '机场与航班',
    cats: ['值机托运', '安检与边检', '登机与机上', '行李与延误', '海关与申报'],
    mnemonics: [
      { t: '开场三句就够', d: 'I’d like to…（我想…）用于提需求，Could you…（能不能…）用于请对方做，Where is…（…在哪儿）用于找地方。句尾补一个 please，语气立刻变软。' },
      { t: '机场高频名词', d: 'check-in 值机、boarding pass 登机牌、gate 登机口、aisle/window 靠过道/靠窗、layover 中转、delayed 延误、cancelled 取消、baggage claim 行李提取。' },
      { t: '边检只答所问', d: '官员问 What is the purpose of your visit?（来干什么）答 Travel / Business / Visiting friends；问 How long will you stay?（待多久）答 About ___ days。别多做解释，答案与机票酒店一致即可。' }
    ]
  },
  {
    name: '酒店入住',
    cats: ['预订与到店', '房间与设施', '服务与投诉', '退房与寄存', '接驳与停车'],
    mnemonics: [
      { t: '报姓而不是报房号', d: '前台常说 Do you have a reservation?（有预订吗），回答 I have a reservation under the name ___.（以 ___ 的名字订的）；给护照后等对方确认房型与含早。' },
      { t: '设施问「有没有」', d: 'Is there a ___? 单数（Is there a gym?）/ Are there ___? 复数；高频词：Wi-Fi password、air conditioning、safe 保险箱、hair dryer 吹风机、adaptor 转换插头。' },
      { t: '投诉先描述再提要求', d: 'The ___ is not working.（…坏了）后面直接说诉求：Could you change my room?（能换房吗）/ Could you send someone up?（能派人上来吗）。说得越具体，处理越快。' }
    ]
  },
  {
    name: '餐饮点餐',
    cats: ['进店与带位', '点餐与忌口', '餐桌上需求', '结账与账单', '外带与打包'],
    mnemonics: [
      { t: '点餐两句模板', d: 'I’ll have the ___.（我要 ___）用于点菜；Could I get the ___, please?（麻烦给我 ___）用于加单。服务员问 For here or to go? 是「堂食还是打包」。' },
      { t: '忌口要先说', d: 'I’m allergic to ___.（我对 ___ 过敏）比 I don’t eat ___.（我不吃 ___）更严重；素食 vegetarian、不吃猪肉 no pork、不要香菜 no cilantro、少油少盐 less oil and salt。' },
      { t: '结账必问的两件事', d: 'Is the service charge included?（含服务费吗）/ Can I pay by card?（能刷卡吗）；小费国家说 Keep the change.（不用找了）。美国午餐给 10-20%、餐厅晚餐 15-20% 属常规。' }
    ]
  },
  {
    name: '交通与问路',
    cats: ['出租与网约车', '公交与地铁', '火车与长途', '租车与自驾', '问路指位', '骑行与步行'],
    mnemonics: [
      { t: '打车先讲目的地和人数', d: 'Could you take me to ___?（送我去 ___）；先问 How much will it cost?（大概多少钱）或坚持 Use the meter, please.（请打表）。' },
      { t: '换乘三问', d: 'Where can I buy a ticket?（哪儿买票）/ Which line/platform for ___?（去 ___ 坐几号线/几站台）/ Does this train stop at ___?（这趟车停 ___ 吗）。' },
      { t: '问路句型与方位', d: 'Excuse me, how do I get to ___?；听懂四个词就行：go straight（直走）、turn left/right（左转/右转）、cross the street（过马路）、it’s on your right（在你右手边）。' }
    ]
  },
  {
    name: '购物与退税',
    cats: ['逛店与试穿', '尺码与材质', '付款与议价', '退税与保修', '免税与电子'],
    mnemonics: [
      { t: '拒绝推销', d: 'I’m just looking, thanks.（随便看看，谢谢）足够礼貌又明确；不需要帮助时说 No, thank you, I’ll call you if I need anything.。' },
      { t: '尺码颜色试穿', d: 'Do you have this in a larger/smaller size?（有大一号/小一号吗）、in a different color（换个颜色）、Can I try this on? 试衣间 fitting room。' },
      { t: '砍价与退税', d: 'Is this your best price? / Can you give me a discount?（能便宜点吗）；离境退税问 Where can I get the tax refund form?，机场海关盖章后才退钱。' }
    ]
  },
  {
    name: '就医与买药',
    cats: ['描述症状', '挂号与就诊', '药店买药', '牙科与急诊', '儿童与慢病'],
    mnemonics: [
      { t: '说清三件事', d: '哪里疼（It hurts here.）、疼了多久（for two days）、什么感觉（sharp 刺痛 / dull 钝痛 / burning 灼痛）。加上有无发烧 Do you have a fever? 答案 Yes, 38 degrees.。' },
      { t: '常用症状词', d: 'headache 头痛、stomachache 肚子痛、sore throat 喉咙痛、cough 咳嗽、runny nose 流鼻涕、diarrhea 腹泻、vomiting 呕吐、rash 起疹、allergic reaction 过敏反应。' },
      { t: '药店与用药安全', d: 'Do you have something for ___?（有没有治 ___ 的）；务必问 How often should I take it?（多久吃一次）和 Can I take it with other medicine?。处方药要 prescription。' }
    ]
  },
  {
    name: '紧急与求助',
    cats: ['报警与失窃', '证件与钱包', '银行与支付', '网络与通讯', '请人帮忙', '灾害与避险'],
    mnemonics: [
      { t: '先说需要谁', d: 'I need the police.（我要报警）/ I lost my passport.（护照丢了）/ I’ve been stolen from.（东西被偷了）——第一句就定性，别绕。' },
      { t: '各国报警号码', d: '美国 911、欧盟 112、日本 110（警察）/119（救护）、韩国 112（警察）/119（救护）、英国 999、澳大利亚 000、泰国 191。急救一律说 emergency。' },
      { t: '挂失与补证顺序', d: '卡片丢了先 call to block the card（打电话冻结），护照丢了去 embassy/consulate（使馆/领事馆）报失补办；同时要说 I need a police report.（我需要报警记录，保险与补办都要）。' }
    ]
  },
  {
    name: '观光与日常交流',
    cats: ['门票与预约', '拍照与向导', '天气与闲聊', '邀约与致谢', '排队与讲解'],
    mnemonics: [
      { t: '买票三问', d: 'How much is the ticket?（票价）/ Do I need to book in advance?（要提前预约吗）/ Is there a student discount?（有学生优惠吗）。' },
      { t: '请人拍照', d: 'Could you take a photo of us?（帮我们拍张照）；补充 Take a few shots from different angles?（多拍几个角度）。对方答 Sure / No problem。' },
      { t: '听懂客气话', d: 'No worries / Not at all / My pleasure 都是「不客气」；Take care / Have a good trip 是道别；Never mind 是「算了、没关系」，别再追问。' }
    ]
  }
];

module.exports.items = [
  /* ================= 机场与航班 · 值机托运 ================= */
  { badge: '值机', title: 'Hi, I’d like to check in, please.', sub: '你好，我想办理值机。', desc: '嗨，艾德来克图 切克因，普利斯', note: '柜台接着会问航班号或让你放护照，随后问靠窗还是靠过道。', subject: '机场与航班', cat: '值机托运' },
  { badge: '值机', title: 'I have a reservation for flight CA985 to Los Angeles.', sub: '我订了去洛杉矶的 CA985 航班。', desc: '艾夫 阿 瑞泽薇申 佛 弗莱特 西诶 九八五 图 洛斯坦杰勒斯', note: '把航班号和城市一次说完，省得来回问。', subject: '机场与航班', cat: '值机托运' },
  { badge: '座位', title: 'Window seat, please. / Aisle seat, please.', sub: '请给我靠窗的座位。/ 请给我靠过道的座位。', desc: '温斗 西特，普利斯 / 艾尔 西特，普利斯', note: 'aisle 的 s 不发音，读「艾尔」；两人出行可加 Can we sit together?（能连座吗）。', subject: '机场与航班', cat: '值机托运' },
  { badge: '托运', title: 'I have two bags to check.', sub: '我有两件行李要托运。', desc: '艾夫 图 拜格 图 切克', note: 'check 是托运，carry-on 是随身行李；超重会被要求 repack 或交逾重费。', subject: '机场与航班', cat: '值机托运' },
  { badge: '随身', title: 'Can I take this as carry-on?', sub: '这个可以随身带上飞机吗？', desc: '肯 艾 特克 帝斯 艾兹 卡瑞万', note: '液体单瓶不超 100 毫升、要装进透明袋；充电宝必须随身不能托运。', subject: '机场与航班', cat: '值机托运' },
  { badge: '行李', title: 'What’s the baggage weight limit?', sub: '行李限重是多少？', desc: '沃茨 的 拜吉外特 立米特', note: '经济舱常见 23 公斤一件；听到 overweight 就是超重。', subject: '机场与航班', cat: '值机托运' },
  { badge: '标签', title: 'Is this the tag for my suitcase?', sub: '这个是挂我箱子的行李牌吗？', desc: '伊兹 帝斯 的 塔格 佛 迈 苏特凯斯', note: '行李条 bag tag 上的号码要留好，与行李票一致才找得回。', subject: '机场与航班', cat: '值机托运' },
  { badge: '同行', title: 'We are traveling together, can you seat us nearby?', sub: '我们是一起的，能安排靠近一点吗？', desc: '维尔 歪勒维英 图盖泽，肯 尤 西特斯 阿斯 尼尔拜', note: '同行人在同一订单时直接说 same booking，处理更快。', subject: '机场与航班', cat: '值机托运' },
  { badge: '改签', title: 'I’d like to change my seat / my flight.', sub: '我想换座位 / 改签航班。', desc: '艾德来克图 切恩其 迈 西特 / 迈 弗莱特', note: '改签要说 change 或 rebook；因航司原因改签一般不收费。', subject: '机场与航班', cat: '值机托运' },
  { badge: '轮椅', title: 'We need wheelchair service for my father.', sub: '我父亲需要轮椅服务。', desc: '维 尼德 维尔车尔 色维斯 佛 迈 发泽', note: '在值机柜台或提前打电话申请，可免费带到登机口甚至机上座位。', subject: '机场与航班', cat: '值机托运' },

  /* ================= 机场与航班 · 安检与边检 ================= */
  { badge: '安检', title: 'Where is the security check?', sub: '安检在哪儿？', desc: '韦尔依兹 的 西克瑞提 切克', note: '机场标识常写 Security 或 Screening。', subject: '机场与航班', cat: '安检与边检' },
  { badge: '排队', title: 'Do I need to take off my shoes?', sub: '我需要脱鞋吗？', desc: '杜 艾 尼德 图 特克 奥夫 迈 树兹', note: '听到 take off your shoes / belt / laptop 就照做；电脑通常要单独取出。', subject: '机场与航班', cat: '安检与边检' },
  { badge: '液体', title: 'Should I take the water out of my bag?', sub: '要把包里的水拿出来吗？', desc: '书德艾 特克 帝斯 沃特 奥特 奥夫 迈 拜格', note: '过检前空瓶要倒空；安检后买的水可以带上机。', subject: '机场与航班', cat: '安检与边检' },
  { badge: '入境', title: 'Here is my passport and arrival card.', sub: '这是我的护照和入境卡。', desc: '希尔依兹 迈 帕斯泡特 安德 阿瑞瓦 卡德', note: '入境卡常在机上发放，写明姓名、护照号、住宿地址与停留天数。', subject: '机场与航班', cat: '安检与边检' },
  { badge: '目的', title: 'The purpose of my visit is tourism.', sub: '我来旅游。', desc: '的 伯勒斯 奥夫 迈 维兹特 依兹 图瑞兹姆', note: '也可答 Business（商务）/ Visiting friends（访友）/ Study（留学）。', subject: '机场与航班', cat: '安检与边检' },
  { badge: '天数', title: 'I will stay for ten days.', sub: '我停留十天。', desc: '艾 维尔 斯特 佛 探 戴兹', note: '回答要和机票回程日期一致，别说一个比签证允许更久的天数。', subject: '机场与航班', cat: '安检与边检' },
  { badge: '住宿', title: 'I’m staying at the ___ Hotel. Here is the booking.', sub: '我住 ___ 酒店，这是预订单。', desc: '艾姆 斯泰英 艾特 的 ___ 侯泰尔', note: '把订单页面或打印件直接递过去，比口头报地址快。', subject: '机场与航班', cat: '安检与边检' },
  { badge: '指纹', title: 'Please look at the camera and put your fingers here.', sub: '请看摄像头，把手指放在这里。', desc: '普利斯 路克 艾特 的 卡麦拉 安德 普特 腰 芬格斯 希尔', note: '边检常见拍照+指纹；听不懂时可以先让对方指位置。', subject: '机场与航班', cat: '安检与边检' },
  { badge: '求助', title: 'Sorry, I don’t speak English very well.', sub: '抱歉，我英语不太好。', desc: '萨尔瑞，艾 斗恩斯皮克 英格利什 维里 威尔', note: '开头就说这句，对方会自动放慢语速、用简单词。', subject: '机场与航班', cat: '安检与边检' },

  /* ================= 机场与航班 · 登机与机上 ================= */
  { badge: '登机口', title: 'Which gate does my flight board from?', sub: '我的航班在几号登机口登机？', desc: '维驰 盖特 达斯 迈 弗莱特 波尔 弗洛姆', note: '也可问 Where is gate 25?；注意 boarding time（登机时间）与 departure（起飞时间）不同。', subject: '机场与航班', cat: '登机与机上' },
  { badge: '时间', title: 'What time is boarding?', sub: '几点开始登机？', desc: '沃特 太姆 伊兹 波尔丁', note: '听到 final call 就是最后催促登机。', subject: '机场与航班', cat: '登机与机上' },
  { badge: '中转', title: 'Do I need to pick up my luggage and check in again?', sub: '我需要取行李重新值机吗？', desc: '杜 艾 尼德 图 皮克 阿普 迈 拉嘎基 安德 切克 因 阿盖恩', note: '中转行李是否直挂（through check）差别很大，值机时就要确认。', subject: '机场与航班', cat: '登机与机上' },
  { badge: '误机', title: 'I’m afraid I’ve missed my flight.', sub: '恐怕我错过航班了。', desc: '艾姆 阿弗雷德 艾夫 米斯特 迈 弗莱特', note: '马上找本航司柜台说 rebook the next available flight（改签下一班可坐的）。', subject: '机场与航班', cat: '登机与机上' },
  { badge: '机上', title: 'Could you help me put my bag in the overhead bin?', sub: '能帮我把行李放到上方行李架吗？', desc: '苦德 尤 海尔普 米 普特 迈 拜格 因 的 欧弗海德 宾', note: '自己举不动就开口，空乘或邻座都会帮。overhead bin 也叫 luggage rack。', subject: '机场与航班', cat: '登机与机上' },
  { badge: '换座', title: 'Excuse me, I think this is my seat.', sub: '不好意思，这个好像是我的座位。', desc: '依克斯丘兹 米，艾 辛克 帝斯 依兹 迈 西特', note: '语气先软，必要时请空乘核对 boarding pass。', subject: '机场与航班', cat: '登机与机上' },
  { badge: '毛毯', title: 'Could I have a blanket / some water, please?', sub: '能给我一条毛毯 / 一些水吗？', desc: '苦德 艾 嗨夫 阿 布兰基特 / 森姆 沃特，普利斯', note: '长途机上毛毯、耳机、枕头都可索要；说 could I have 即可。', subject: '机场与航班', cat: '登机与机上' },
  { badge: '降落', title: 'May I use the restroom now?', sub: '我现在能用洗手间吗？', desc: '梅 艾 尤兹 的 瑞斯特入姆 闹', note: '洗手间机上叫 lavatory 或 restroom；系安全带灯亮时乘务员可能要求先坐下。', subject: '机场与航班', cat: '登机与机上' },
  { badge: '入境卡', title: 'Excuse me, do you have the arrival card?', sub: '打扰一下，有入境卡吗？', desc: '依克斯丘兹 米，杜 尤 嗨夫 的 阿瑞瓦 卡德', note: '没发就找空乘要，落地前填好能少排一队。', subject: '机场与航班', cat: '登机与机上' },

  /* ================= 机场与航班 · 行李与延误 ================= */
  { badge: '提取', title: 'Where is the baggage claim?', sub: '行李提取在哪儿？', desc: '韦尔依兹 的 拜吉克莱姆', note: '跟着 Baggage Claim / Luggage 指示牌走，看航班号对应的转盘 Carousel。', subject: '机场与航班', cat: '行李与延误' },
  { badge: '转盘', title: 'Which carousel is flight NH162?', sub: 'NH162 航班是哪个转盘？', desc: '维驰 卡瑞索尔 依兹 恩诶奇 万六十二', note: '大屏幕上 Flight / Carousel 两列对照。', subject: '机场与航班', cat: '行李与延误' },
  { badge: '没到', title: 'My suitcase hasn’t arrived.', sub: '我的行李箱没到。', desc: '迈 苏特凯斯 哈兹恩特 阿瑞瓦德', note: '直接去 airline counter / lost baggage 柜台，报行李牌号码。', subject: '机场与航班', cat: '行李与延误' },
  { badge: '登记', title: 'I’d like to file a report for lost luggage.', sub: '我想为丢行李登记一份报告。', desc: '艾德来克图 外尔 阿 瑞泡特 佛 洛斯特 拉嘎基', note: '拿到 file reference 编号，后续查询与索赔都靠它。', subject: '机场与航班', cat: '行李与延误' },
  { badge: '坏了', title: 'My bag is damaged. Who should I talk to?', sub: '我的包损坏了，该找谁？', desc: '迈 拜格 伊兹 戴米几德。胡 树德艾 托克 图', note: '出转盘前找行李柜台，越早提出越好，事后难追。', subject: '机场与航班', cat: '行李与延误' },
  { badge: '延误', title: 'My flight is delayed. Will I miss my connection?', sub: '我的航班延误了，会误了转机吗？', desc: '迈 弗莱特 伊兹 迪雷德。威尔 艾 米斯特 迈 肯奈克申', note: 'connection 是转接航段；问 can you rebook me on the next flight?（能改签下一班吗）。', subject: '机场与航班', cat: '行李与延误' },
  { badge: '取消', title: 'The flight was cancelled. Please put us on another one.', sub: '航班取消了，请安排我们到别的航班。', desc: '的 弗莱特 沃斯 坎斯雷德。普利斯 普特 阿斯 昂 阿纳泽 万', note: '航司自身原因取消时，你有权要求改签或食宿安排（meal voucher / hotel）。', subject: '机场与航班', cat: '行李与延误' },
  { badge: '接送', title: 'Is there an airport bus / shuttle to the city?', sub: '有机场大巴 / 接驳车去市区吗？', desc: '伊兹 塞尔 恩 艾伯特 巴斯 / 夏特尔 图 的 西提', note: 'shuttle 通常免费但需排队；taxi rank 是出租车站，别跟拉客的走。', subject: '机场与航班', cat: '行李与延误' },

  /* ================= 酒店入住 · 预订与到店 ================= */
  { badge: '入住', title: 'Hello, I have a reservation under the name Shen.', sub: '你好，我有一张以 Shen 名字订的房。', desc: '哈喽，艾夫 阿 瑞泽薇申 安德 的 内姆 沈', note: 'under the name ___ 是报预订人姓名的标准说法。', subject: '酒店入住', cat: '预订与到店' },
  { badge: '无订', title: 'Do you have any rooms available tonight?', sub: '今晚还有空房吗？', desc: '杜 尤 嗨夫 恩尼 入姆兹 埃维勒博 特奈特', note: '满房会说 fully booked；这时问 nearby hotels（附近的酒店）。', subject: '酒店入住', cat: '预订与到店' },
  { badge: '房型', title: 'I booked a double room with a bath, for three nights.', sub: '我订了一间带浴室的双人房，三晚。', desc: '艾 布克特 阿 达博尔 入姆 威兹 阿 巴斯，佛 斯瑞 奈茨', note: 'single 单人 / double 双人(一张大床) / twin 双床；check in/out 各一天。', subject: '酒店入住', cat: '预订与到店' },
  { badge: '证件', title: 'Here is my passport.', sub: '这是我的护照。', desc: '希尔依兹 迈 帕斯泡特', note: '多数国家要登记护照；前台会给你一个 room card（房卡）和早餐时间说明。', subject: '酒店入住', cat: '预订与到店' },
  { badge: '押金', title: 'Do I need to pay a deposit?', sub: '需要付押金吗？', desc: '杜 艾 尼德 图 佩 阿 迪波齐特', note: '押金常刷信用卡预授权，退房后 3-15 天解冻。', subject: '酒店入住', cat: '预订与到店' },
  { badge: '含早', title: 'Is breakfast included?', sub: '含早餐吗？', desc: '伊兹 布瑞克费斯特 因克卢德德', note: '再问 What time is breakfast, and where?（几点、在哪儿吃）。', subject: '酒店入住', cat: '预订与到店' },
  { badge: 'Wi-Fi', title: 'What’s the Wi-Fi password?', sub: '无线网密码是什么？', desc: '沃茨 的 歪法伊 帕斯沃德', note: '常见网络名 network name / SSID，问 clear text 或看卡片。', subject: '酒店入住', cat: '预订与到店' },
  { badge: '时间', title: 'What time is check-out?', sub: '几点退房？', desc: '沃特 太姆 伊兹 切克奥特', note: '多为中午 12 点；晚退要问 late check-out，可能收费。', subject: '酒店入住', cat: '预订与到店' },
  { badge: '换店', title: 'The room is not what I booked. Can I change it?', sub: '房间和我订的不一样，能换吗？', desc: '的 入姆 伊兹 诺特 沃特 艾 布克特。肯 艾 切恩其 帝特', note: '拿出订单截图对比床型/含窗/含早，说 this is my booking。', subject: '酒店入住', cat: '预订与到店' },

  /* ================= 酒店入住 · 房间与设施 ================= */
  { badge: '房卡', title: 'The room card doesn’t work.', sub: '房卡刷不开。', desc: '的 入姆 卡德 达斯恩特 沃克', note: '回前台 reissue the card（重制），也可能是锁电量不足。', subject: '酒店入住', cat: '房间与设施' },
  { badge: '钥匙', title: 'What is my room number and which floor?', sub: '我的房号是几几层？', desc: '沃特 伊兹 迈 入姆 南波 安德 维驰 佛罗', note: 'floor 是楼层，电梯里 1F/L 是一楼；美国二楼写作 2nd floor。', subject: '酒店入住', cat: '房间与设施' },
  { badge: '电梯', title: 'Where is the elevator? Does it go to the fifth floor?', sub: '电梯在哪儿？到五楼吗？', desc: '韦尔依兹 的 艾尔外特。达斯 依特 够 图 的 菲夫斯 佛罗', note: '英式英语里电梯叫 lift。', subject: '酒店入住', cat: '房间与设施' },
  { badge: '空调', title: 'The air conditioning is too cold / too hot.', sub: '空调太冷 / 太热。', desc: '的 艾尔 肯迪申英 伊兹 图 寇尔德 / 图 哈特', note: '想调节可说 Could you set it to 24 degrees?，或要求 repair。', subject: '酒店入住', cat: '房间与设施' },
  { badge: '热水', title: 'There is no hot water in the shower.', sub: '淋浴没有热水。', desc: '德尔 依兹 闹 哈特 沃特 因 的 邵尔', note: '打电话给前台时补一句 It’s been like this since last night（一直这样）。', subject: '酒店入住', cat: '房间与设施' },
  { badge: '用品', title: 'Could you bring me extra towels / a pillow?', sub: '能再送毛巾 / 枕头吗？', desc: '苦德 尤 布林 米 艾克斯特瑞 套尔兹 / 阿 皮洛', note: '同类可要：toilet paper、hanger 衣架、slippers 拖鞋、blanket 毛毯。', subject: '酒店入住', cat: '房间与设施' },
  { badge: '吹风机', title: 'Where can I find the hair dryer?', sub: '吹风机在哪儿能找到？', desc: '韦尔 肯 艾 外恩德 的 海尔 德赖尔', note: '常在衣柜里或浴室柜；也可直接借 lend one。', subject: '酒店入住', cat: '房间与设施' },
  { badge: '插座', title: 'Is there a power socket near the bed?', sub: '床边有插座吗？', desc: '伊兹 塞尔 阿 帕沃尔 索凯特 尼尔 的 拜德', note: '中国插头常需 adaptor（转换头），前台一般能借或卖。', subject: '酒店入住', cat: '房间与设施' },
  { badge: '洗衣', title: 'Do you have a laundry service?', sub: '有洗衣服务吗？', desc: '杜 尤 嗨夫 阿 捞得瑞 色维斯', note: '问 price per piece（按件计价）和 same-day service（当天可取）。', subject: '酒店入住', cat: '房间与设施' },
  { badge: '行李房', title: 'Is there a gym / pool on this floor?', sub: '这层有健身房 / 泳池吗？', desc: '伊兹 塞尔 阿 吉姆 / 普尔 昂 帝斯 佛罗', note: '泳池常要 swim cap（泳帽）；营业时间问 opening hours。', subject: '酒店入住', cat: '房间与设施' },

  /* ================= 酒店入住 · 服务与投诉 ================= */
  { badge: '打扫', title: 'Could you clean my room, please?', sub: '能打扫一下房间吗？', desc: '苦德 尤 克林 迈 入姆，普利斯', note: '不想被打扰就把牌子挂成 Do Not Disturb；只需换毛巾可说 just change the towels。', subject: '酒店入住', cat: '服务与投诉' },
  { badge: '时间', title: 'What time do you clean the rooms?', sub: '你们几点打扫房间？', desc: '沃特 太姆 杜 尤 克林 的 入姆兹', note: '要求现在打扫说 could you send someone now（现在派人来）。', subject: '酒店入住', cat: '服务与投诉' },
  { badge: '维修', title: 'The TV / the kettle is not working.', sub: '电视 / 热水壶坏了。', desc: '的 提维 / 的 凯特欧 伊兹 诺特 沃克英', note: '把坏的东西说清楚，再问 When can it be fixed?（什么时候能修好）。', subject: '酒店入住', cat: '服务与投诉' },
  { badge: '吵', title: 'The room next to mine is very noisy.', sub: '隔壁房间很吵。', desc: '的 入姆 奈克斯特 图 迈恩 伊兹 维里 闹兹', note: '先请前台提醒，解决不了就要求 change to a quieter room（换安静的房）。', subject: '酒店入住', cat: '服务与投诉' },
  { badge: '换房', title: 'Could you change my room? Mine smells damp.', sub: '能给我换房吗？我那间有霉味。', desc: '苦德 尤 切恩其 迈 入姆？迈恩 斯梅尔兹 丹普', note: '理由要具体：damp 潮湿霉味、noisy 吵、not clean 不干净、no window 没窗。', subject: '酒店入住', cat: '服务与投诉' },
  { badge: '叫早', title: 'Please wake me up at six in the morning.', sub: '请在早上六点叫我。', desc: '普利斯 歪克 米 阿普 艾特 塞克斯 因 的 莫宁', note: 'morning call = 叫醒服务；补一句 by phone，或要 room key 提醒。', subject: '酒店入住', cat: '服务与投诉' },
  { badge: '寄存', title: 'Can I leave my bags here after check-out?', sub: '退房后能把行李寄存在这儿吗？', desc: '肯 艾 利夫 迈 拜格兹 希尔 阿夫特 切克奥特', note: '会说 yes, 免费或按件收费；一定索要行李票 baggage tag。', subject: '酒店入住', cat: '服务与投诉' },
  { badge: '早餐', title: 'Could I get breakfast in my room?', sub: '能在房间用早餐吗？', desc: '苦德 艾 格特 布瑞克费斯特 因 迈 入姆', note: 'room service 送餐可能加服务费；问 menu 和 delivery time。', subject: '酒店入住', cat: '服务与投诉' },
  { badge: '投诉', title: 'I’d like to speak to the manager.', sub: '我想找经理。', desc: '艾德来克图 斯皮克 图 的 曼尼泽', note: '先陈述事实再说期望：compensation（赔偿）/ a free night（免一晚）/ refund（退款）。', subject: '酒店入住', cat: '服务与投诉' },

  /* ================= 酒店入住 · 退房与寄存 ================= */
  { badge: '退房', title: 'I’d like to check out, please.', sub: '我要退房。', desc: '艾德来克图 图 切克奥特，普利斯', note: '交回房卡，前台会打印账单 invoice 让你核对。', subject: '酒店入住', cat: '退房与寄存' },
  { badge: '账单', title: 'Can you explain these charges?', sub: '能解释一下这些费用吗？', desc: '肯 尤 艾克斯普兰 帝兹 恰杰兹', note: '常见 minibar 消费、洗衣、电话费；不认的直接说 I didn’t use this。', subject: '酒店入住', cat: '退房与寄存' },
  { badge: '押金', title: 'When will the deposit be returned?', sub: '押金什么时候退？', desc: '温 威尔 的 迪波齐特 比 瑞特恩德', note: '现金当场退；信用卡预授权要等银行解冻。', subject: '酒店入住', cat: '退房与寄存' },
  { badge: '发票', title: 'May I have an invoice for the company?', sub: '能开一张公司抬头的发票吗？', desc: '梅 艾 嗨夫 安 因沃伊斯 佛 的 康帕尼', note: '酒店常用 receipt/official receipt 指水单或收据，报销要 invoice。', subject: '酒店入住', cat: '退房与寄存' },
  { badge: '延时', title: 'Is late check-out possible?', sub: '可以延迟退房吗？', desc: '伊兹 累特 切克奥特 泡特博尔', note: '空闲时前台常给到下午 1-2 点；忙时可能按半天收费。', subject: '酒店入住', cat: '退房与寄存' },
  { badge: '交通', title: 'Could you call a taxi for me?', sub: '能帮我叫辆车吗？', desc: '苦德 尤 考 阿 塔克西 佛 米', note: '补一句 to the airport, please 与时间 I need to leave at 6。', subject: '酒店入住', cat: '退房与寄存' },
  { badge: '失物', title: 'I left something in my room. Could you check?', sub: '我落东西在房间了，能找一下吗？', desc: '艾 莱夫特 桑姆辛 因 迈 入姆。苦德 尤 切克', note: '说清物品与房号；询问处 lost and found。', subject: '酒店入住', cat: '退房与寄存' },
  { badge: '推荐', title: 'Any suggestions for a good restaurant nearby?', sub: '附近有好餐厅推荐吗？', desc: '恩尼 沙格杰斯臣兹 佛 阿 古德 瑞斯多朗特 尼尔拜', note: '问清价位 with a budget 或 local food（本地菜）更容易得到有用的答案。', subject: '酒店入住', cat: '退房与寄存' },

  /* ================= 餐饮点餐 · 进店与带位 ================= */
  { badge: '几位', title: 'A table for two, please.', sub: '请安排两人桌。', desc: '阿 泰博尔 佛 图，普利斯', note: '对方问 For here or to go? 是问堂食还是打包；人数直接说数字。', subject: '餐饮点餐', cat: '进店与带位' },
  { badge: '等位', title: 'Do we need to wait? How long?', sub: '需要等位吗？要多久？', desc: '杜 维 尼德 图 外特？豪 隆', note: '听到 it’ll be about 15 minutes 可决定等或走；留电话号会叫号。', subject: '餐饮点餐', cat: '进店与带位' },
  { badge: '订位', title: 'I have a reservation for seven under the name Shen.', sub: '我订了七点的位，名字是 Shen。', desc: '艾夫 阿 瑞泽薇申 佛 塞文 安德 的 内姆 沈', note: 'book a table 也可以；迟到一定打电话改时间 change the time。', subject: '餐饮点餐', cat: '进店与带位' },
  { badge: '选座', title: 'Can we sit by the window?', sub: '能坐窗边吗？', desc: '肯 维 西特 拜 的 温斗', note: '同样可要求 outdoors（户外）/ a quieter corner（安静的角落）。', subject: '餐饮点餐', cat: '进店与带位' },
  { badge: '菜单', title: 'Could we have the menu, please?', sub: '请给我们菜单。', desc: '苦德 维 嗨夫 的 梅纽，普利斯', note: '一人一份可问 Do you have another menu?；英语里 bill/check 是账单。', subject: '餐饮点餐', cat: '进店与带位' },
  { badge: '推荐', title: 'What do you recommend? / What is the signature dish?', sub: '你推荐什么？/ 招牌菜是什么？', desc: '沃特 杜 尤 瑞克门德？/ 沃特 伊兹 的 西格纳切尔 迪什', note: '不想吃辣先补一句 nothing too spicy（别太辣）。', subject: '餐饮点餐', cat: '进店与带位' },
  { badge: '翻译', title: 'What is this dish made of? I’m allergic to nuts.', sub: '这道菜用什么做的？我对坚果过敏。', desc: '沃特 伊兹 帝斯 迪什 梅德 奥夫？艾姆 阿勒杰里克 图 纳茨', note: '过敏要当场说清，别等到上菜；常见过敏：nuts、seafood、milk、eggs。', subject: '餐饮点餐', cat: '进店与带位' },
  { badge: '已满', title: 'Sorry, we are fully booked tonight. Any other time?', sub: '抱歉，今晚订满了。其他时间可以吗？', desc: '萨尔瑞，维 阿 富利 布克特 特奈特。恩尼 阿泽 太姆', note: '可请对方帮找 nearby restaurants，或问 do you take walk-ins（接待不订位的吗）。', subject: '餐饮点餐', cat: '进店与带位' },

  /* ================= 餐饮点餐 · 点餐与忌口 ================= */
  { badge: '点餐', title: 'I’ll have the grilled salmon, please.', sub: '我要烤三文鱼。', desc: '艾尔 哈夫 的 格尔德 萨尔蒙，普利斯', note: 'I’ll have the ___ 是最通用的点菜句式，不会语法也能用。', subject: '餐饮点餐', cat: '点餐与忌口' },
  { badge: '加单', title: 'Could I get a beer / some napkins?', sub: '麻烦给我一杯啤酒 / 一些餐巾纸？', desc: '苦德 艾 格特 阿 皮尔 / 森姆 奈普金斯', note: 'Could I get… 比 I want 礼貌得多，万能开口。', subject: '餐饮点餐', cat: '点餐与忌口' },
  { badge: '几分熟', title: 'Medium rare, please. / Well done, please.', sub: '三分熟。/ 全熟。', desc: '米迪姆 瑞尔，普利斯 / 维尔 丹，普利斯', note: '牛排必问项：rare 一分、medium 五分、well done 全熟。', subject: '餐饮点餐', cat: '点餐与忌口' },
  { badge: '忌口', title: 'No onion and no cilantro, please.', sub: '不要葱和香菜。', desc: '闹 昂能 安德 闹 西兰传，普利斯', note: '中国人口味常见需求；可扩展 no garlic（不蒜）、less salt（少盐）。', subject: '餐饮点餐', cat: '点餐与忌口' },
  { badge: '过敏', title: 'I’m allergic to seafood. Is there any in this dish?', sub: '我对海鲜过敏，这道菜里有吗？', desc: '艾姆 阿勒杰里克 图 西富德。伊兹 塞尔 恩尼 因 帝斯 迪什', note: '听到 It may contain traces（可能含微量）就要避开，严重过敏请换菜。', subject: '餐饮点餐', cat: '点餐与忌口' },
  { badge: '素食', title: 'Do you have vegetarian options?', sub: '有素食选择吗？', desc: '杜 尤 嗨夫 维杰特瑞恩 奥普申兹', note: 'vegan 连蛋奶也不吃；无猪肉需求直接说 no pork。', subject: '餐饮点餐', cat: '点餐与忌口' },
  { badge: '分享', title: 'Can we share this dish?', sub: '我们能拼一份这道菜吗？', desc: '肯 维 谢尔 帝斯 迪什', note: '上菜前问清分量：Is this dish big enough for two?（两人够吗）。', subject: '餐饮点餐', cat: '点餐与忌口' },
  { badge: '上错', title: 'Excuse me, this is not what I ordered.', sub: '不好意思，这不是我点的。', desc: '依克斯丘兹 米，帝斯 伊兹 诺特 沃特 艾 奥尔德', note: '把菜名念回去即可，厨房会重做；别吃再反映，不然难处理。', subject: '餐饮点餐', cat: '点餐与忌口' },
  { badge: '打包', title: 'Can I get a box for this, please?', sub: '能给我个盒子打包吗？', desc: '肯 艾 格特 阿 布克斯 佛 帝斯，普利斯', note: '也可说 to go；部分店打包收费或不能带走生食。', subject: '餐饮点餐', cat: '点餐与忌口' },

  /* ================= 餐饮点餐 · 餐桌上需求 ================= */
  { badge: '餐具', title: 'We need one more set of chopsticks / a fork.', sub: '我们需要多一副筷子 / 一把叉子。', desc: '维 尼德 万 莫尔 塞特 奥夫 查普斯提克斯 / 阿 福克', note: '同类可要：spoon 匙、napkin 餐巾纸、opener 开瓶器。', subject: '餐饮点餐', cat: '餐桌上需求' },
  { badge: '加水', title: 'Could we have more water / ice?', sub: '能再加点水 / 冰吗？', desc: '苦德 维 嗨夫 莫尔 沃特 / 艾斯', note: 'refill 就是续杯；要温水问 warm water，要冰块问 some ice。', subject: '餐饮点餐', cat: '餐桌上需求' },
  { badge: '调料', title: 'Do you have soy sauce / chili oil?', sub: '有酱油 / 辣油吗？', desc: '杜 尤 嗨夫 索伊 索斯 / 切利 奥伊', note: '常用词：ketchup 番茄酱、mayo 蛋黄酱、pepper 胡椒、sugar 糖、lemon 柠檬。', subject: '餐饮点餐', cat: '餐桌上需求' },
  { badge: '太辣', title: 'This is too spicy for me.', sub: '这个对我太辣了。', desc: '帝斯 伊兹 图 斯拜西 佛 米', note: '可请求 something to cool it down（能解辣的东西），或下次点 mild（微辣）。', subject: '餐饮点餐', cat: '餐桌上需求' },
  { badge: '空调', title: 'It’s too cold in here.', sub: '这儿太冷了。', desc: '伊兹 图 寇尔德 因 希尔', note: '餐厅里可要求换位置 change seats 或拿毯子 blanket。', subject: '餐饮点餐', cat: '餐桌上需求' },
  { badge: '孩子', title: 'Do you have a high chair for a baby?', sub: '有婴儿用的宝宝椅吗？', desc: '杜 尤 嗨夫 阿 海 车尔 佛 阿 贝比', note: '同时可要 kids menu（儿童菜单）与一套儿童餐具。', subject: '餐饮点餐', cat: '餐桌上需求' },
  { badge: '洗手间', title: 'Where is the restroom / toilet?', sub: '洗手间在哪儿？', desc: '韦尔依兹 的 瑞斯特入姆 / 托利特', note: '美式说 restroom/bathroom，英式常用 toilet。', subject: '餐饮点餐', cat: '餐桌上需求' },
  { badge: '叫服务', title: 'Excuse me, could we get some attention?', sub: '麻烦过来一下。', desc: '依克斯丘兹 米，苦德 尤 格特 森姆 埃腾申', note: '眼神接触 + 抬手微拍即可，大声喊 Hey 会不礼貌。', subject: '餐饮点餐', cat: '餐桌上需求' },

  /* ================= 餐饮点餐 · 结账与账单 ================= */
  { badge: '结账', title: 'Check, please. / Could we have the bill?', sub: '买单。', desc: '切克，普利斯 / 苦德 维 嗨夫 的 比尔', note: '美式说 check，英式说 bill，一样意思。', subject: '餐饮点餐', cat: '结账与账单' },
  { badge: '分账', title: 'Can we pay separately?', sub: '能分开付吗？', desc: '肯 维 佩 塞帕特利', note: 'AA 制也可以说 go Dutch；刷卡分开要一张一张刷。', subject: '餐饮点餐', cat: '结账与账单' },
  { badge: '刷卡', title: 'Can I pay by card?', sub: '能刷卡吗？', desc: '肯 艾 佩 拜 卡德', note: '只收现金会说 cash only；大额卡可能要求护照。', subject: '餐饮点餐', cat: '结账与账单' },
  { badge: '小费', title: 'Keep the change, thank you.', sub: '不用找了，谢谢。', desc: '基普 的 切恩其，三克 油', note: '美国餐厅常规给 15-20%；账单已写 service charge 就不要再给。', subject: '餐饮点餐', cat: '结账与账单' },
  { badge: '服务费', title: 'Is the service charge included?', sub: '含服务费了吗？', desc: '伊兹 的 色维斯 恰奇 因克卢德德', note: '欧洲餐厅常见 covered／included；先问再决定给不给。', subject: '餐饮点餐', cat: '结账与账单' },
  { badge: '错账', title: 'There’s something wrong with the bill.', sub: '账单上有错误。', desc: '德尔桑姆辛 龙 威兹 的 比尔', note: '指出来写 double charged（重复收费）或 I didn’t order this。', subject: '餐饮点餐', cat: '结账与账单' },
  { badge: '发票', title: 'Could I get a receipt, please?', sub: '能给我一张收据吗？', desc: '苦德 艾 格特 阿 瑞西特，普利斯', note: '报销抬头要自己提供税号；欧洲小票常直接打印好。', subject: '餐饮点餐', cat: '结账与账单' },
  { badge: 'Wi-Fi', title: 'Do you have free Wi-Fi here?', sub: '这儿有免费无线网吗？', desc: '杜 尤 嗨夫 福利 歪法伊 希尔', note: '餐厅 Wi-Fi 常需验证码或邮箱注册。', subject: '餐饮点餐', cat: '结账与账单' },
  { badge: '预约', title: 'Can I book a table for tomorrow evening?', sub: '能订明天晚上的位吗？', desc: '肯 艾 布克 阿 泰博尔 佛 图莫罗 衣晚宁', note: '说清人数与时间：six people at seven。', subject: '餐饮点餐', cat: '结账与账单' },

  /* ================= 交通与问路 · 出租与网约车 ================= */
  { badge: '打车', title: 'Could you take me to this address?', sub: '能送我去这个地址吗？', desc: '苦德 尤 特克 米 图 帝斯 埃德瑞斯', note: '把地址写在纸上或展示手机地图，比口头说更靠得住。', subject: '交通与问路', cat: '出租与网约车' },
  { badge: '打表', title: 'Use the meter, please.', sub: '请打表。', desc: '尤兹 的 米特，普利斯', note: '不打表的司机往往漫天要价；先问 fixed price（一口价）也行。', subject: '交通与问路', cat: '出租与网约车' },
  { badge: '价格', title: 'How much will it cost to the airport?', sub: '去机场大概多少钱？', desc: '豪 马奇 威尔 伊兹 考斯特 图 的 诶尔泡特', note: '得到报价后不合适就说 Thank you, that’s okay 然后下车。', subject: '交通与问路', cat: '出租与网约车' },
  { badge: '时间', title: 'How long will it take to get there?', sub: '到那儿要多久？', desc: '豪 隆 威尔 伊兹 特克 图 格特 戴尔', note: '赶时间说 I’m in a hurry（赶时间）或 Can you hurry?。', subject: '交通与问路', cat: '出租与网约车' },
  { badge: '行李', title: 'Do you have room for two big suitcases?', sub: '能放下两个大行李箱吗？', desc: '杜 尤 嗨夫 入姆 佛 图 比格 苏特凯斯兹', note: '机场排队人多时可直接要求 van / minibus（商务车）。', subject: '交通与问路', cat: '出租与网约车' },
  { badge: '停车', title: 'Please stop here. This is fine.', sub: '就停这里，可以了。', desc: '普利斯 斯道普 希尔。帝斯 伊兹 法恩', note: 'drop me off here（在这儿下我）也很常用。', subject: '交通与问路', cat: '出租与网约车' },
  { badge: '接单', title: 'My driver is on the way. Can you come out?', sub: '我的司机到了，你能出来一下吗？', desc: '迈 特赖沃尔 伊兹 昂 的 威。肯 尤 卡姆 阿乌特', note: '网约车常用：接机时把车牌 plate number 与车型确认后再上车。', subject: '交通与问路', cat: '出租与网约车' },
  { badge: '地址错', title: 'This is not the right way. Please stop.', sub: '这条路不对，请停车。', desc: '帝斯 伊兹 诺特 的 瑞特 威。普利斯 斯道普', note: '感觉不对就让他靠边停，宁可重新叫车；记下车牌号再下车。', subject: '交通与问路', cat: '出租与网约车' },

  /* ================= 交通与问路 · 公交与地铁 ================= */
  { badge: '车站', title: 'Where is the nearest bus stop / subway station?', sub: '最近的公交站 / 地铁站在哪儿？', desc: '韦尔依兹 的 尼尔依斯切 巴斯 斯道普 / 萨布威 斯泰申', note: '英式地铁说 underground / tube，美式说 subway / metro。', subject: '交通与问路', cat: '公交与地铁' },
  { badge: '买票', title: 'One ticket to the city center, please.', sub: '一张到市中心的票。', desc: '万 提克特 图 的 西提 森特，普利斯', note: '一天多程可问 day pass（一日票）或 a transport card（交通卡）。', subject: '交通与问路', cat: '公交与地铁' },
  { badge: '几路', title: 'Which bus goes to the museum?', sub: '哪路公交去博物馆？', desc: '维驰 巴斯 够兹 图 的 米乌济姆', note: '听到 line 24 / route 7 就是线路号。', subject: '交通与问路', cat: '公交与地铁' },
  { badge: '换乘', title: 'Do I need to transfer? Where do I change?', sub: '我要换乘吗？在哪儿换？', desc: '杜 艾 尼德 图 特兰斯佛？韦尔 杜 艾 切恩其', note: 'transfer 是换线；问 which line for ___?（去 ___ 坐哪条线）。', subject: '交通与问路', cat: '公交与地铁' },
  { badge: '车站', title: 'How many stops is it to the airport?', sub: '到机场还有几站？', desc: '豪 梅尼 斯道普兹 伊兹 伊特 图 的 诶尔泡特', note: '下车前可补一句 Could you tell me when we get there?（到时提醒我）。', subject: '交通与问路', cat: '公交与地铁' },
  { badge: '下车', title: 'Next stop, please.', sub: '下一站请让我下车。', desc: '奈克斯特 斯道普，普利斯', note: '部分地区要按 stop request 按钮或拉绳才停车。', subject: '交通与问路', cat: '公交与地铁' },
  { badge: '末班', title: 'What time is the last bus / train?', sub: '末班公交 / 火车几点？', desc: '沃特 太姆 伊兹 的 拉斯特 巴斯 / 特瑞恩', note: '高峰间隔常写 every 10 minutes（十分钟一班）；首班车 first bus。', subject: '交通与问路', cat: '公交与地铁' },
  { badge: '刷卡', title: 'Can I use this card here?', sub: '这张卡能在这儿用吗？', desc: '肯 艾 尤兹 帝斯 卡德 希尔', note: '交通卡常不互通，进站前先问 staff 或看自动售票机说明。', subject: '交通与问路', cat: '公交与地铁' },
  { badge: '拥挤', title: 'It’s very crowded. Is it faster by subway?', sub: '车上很挤，坐地铁会快点吗？', desc: '伊兹 维里 克罗伊迪德。伊兹 伊特 法斯特 拜 萨布威', note: '听到 rush hour 就是上下班高峰，能避则避。', subject: '交通与问路', cat: '公交与地铁' },

  /* ================= 交通与问路 · 火车与长途 ================= */
  { badge: '时刻', title: 'When is the next train to Kyoto?', sub: '去京都的下一班火车几点？', desc: '温 伊兹 的 奈克斯特 特瑞恩 凯头欧', note: 'departure 是出发，arrival 是到达；platform 是站台。', subject: '交通与问路', cat: '火车与长途' },
  { badge: '车票', title: 'Two round-trip tickets to Boston, please.', sub: '两张去波尔顿的往返票。', desc: '图 绕恩特鲁普 提克特斯 图 波斯顿，普利斯', note: '单程 one-way；指定座位可要 reserved seat，开放座 unreserved。', subject: '交通与问路', cat: '火车与长途' },
  { badge: '座位', title: 'Is seat 12A in this coach?', sub: '12A 座位在这个车厢吗？', desc: '伊兹 西特 图艾尔 因 帝斯 扣吃', note: 'coach / car 指车厢；上车前看电子屏对应车厢号。', subject: '交通与问路', cat: '火车与长途' },
  { badge: '晚点', title: 'Is this train on time? It looks delayed.', sub: '这班车准时吗？好像晚点了。', desc: '伊兹 帝斯 特瑞恩 昂 太姆？伊兹 路克斯 迪雷德', note: 'on time 正点、delayed 晚点、cancelled 取消、on schedule 按时刻。', subject: '交通与问路', cat: '火车与长途' },
  { badge: '改签', title: 'Can I change my ticket to a later train?', sub: '能把票改到后一班车吗？', desc: '肯 艾 切恩其 迈 提克特 图 阿 雷特 特瑞恩', note: '补一句 and get a refund for the difference（差价能退吗）。', subject: '交通与问路', cat: '火车与长途' },
  { badge: '直达', title: 'Is this a direct train, or do I have to change?', sub: '这是直达车，还是要换乘？', desc: '伊兹 帝斯 阿 迪瑞克特 特瑞恩，奥 杜 艾 哈夫 图 切恩其', note: 'direct / non-stop 直达；change once 需要换一次车。', subject: '交通与问路', cat: '火车与长途' },
  { badge: '行李', title: 'Where can I put my big suitcase?', sub: '大行李箱放哪儿？', desc: '韦尔 肯 艾 普特 迈 比格 苏特凯斯', note: '车头车尾有 luggage rack；无人看时自己拉住或上锁。', subject: '交通与问路', cat: '火车与长途' },
  { badge: '长途巴士', title: 'Do I need to book the bus in advance?', sub: '长途巴士要提前订票吗？', desc: '杜 艾 尼德 图 布克 的 巴斯 因 阿德万斯', note: '欧美城际巴士常需预订；上车时报名字或出示二维码。', subject: '交通与问路', cat: '火车与长途' },

  /* ================= 交通与问路 · 租车与自驾 ================= */
  { badge: '租车', title: 'I’d like to rent a car for three days.', sub: '我想租车三天。', desc: '艾德来克图 图 伦特 阿 卡 佛 斯瑞 戴兹', note: '会问自动挡 automatic 还是手动 stick shift / manual。', subject: '交通与问路', cat: '租车与自驾' },
  { badge: '保险', title: 'Is insurance included? What about excess?', sub: '含保险吗？自付额度多少？', desc: '伊兹 因舒伦斯 因克卢德德？沃特 阿鲍特 埃克塞斯', note: 'excess/deductible 是出事自付部分，买全险可降为零。', subject: '交通与问路', cat: '租车与自驾' },
  { badge: '证件', title: 'Here is my license and passport.', sub: '这是我的驾照和护照。', desc: '希尔依兹 迈 莱森斯 安德 帕斯泡特', note: '部分国家要求国际驾照翻译件，取车前先确认。', subject: '交通与问路', cat: '租车与自驾' },
  { badge: '加油', title: 'Where is the nearest gas station?', sub: '最近的加油站哪儿？', desc: '韦尔依兹 的 尼尔依斯切 加斯 斯泰申', note: '英式说 petrol station；加前先问 full or self（加满还是自助）。', subject: '交通与问路', cat: '租车与自驾' },
  { badge: '油号', title: 'Which fuel does this car take?', sub: '这车加哪种油？', desc: '维驰 费尤尔 达斯 帝斯 卡 特克', note: '柴油 diesel 不能误加；油箱盖上常写着型号。', subject: '交通与问路', cat: '租车与自驾' },
  { badge: '停车', title: 'Is it okay to park here? For how long?', sub: '能停这儿吗？可以停多久？', desc: '伊兹 伊特 欧开 图 帕克 希尔？佛 豪 隆', note: '看到 no parking / tow away zone 绝对不能停；分清 meter（咪表）限时。', subject: '交通与问路', cat: '租车与自驾' },
  { badge: '违章', title: 'I got a parking ticket. What should I do?', sub: '我被贴了罚单，该怎么办？', desc: '艾 格特 阿 帕克宁 提克特。沃特 书德 艾 杜', note: '一般按单据上的网址或地址在规定时间内缴纳，拖久会加价。', subject: '交通与问路', cat: '租车与自驾' },
  { badge: '路况', title: 'Sorry, I got lost. How do I get back to the highway?', sub: '抱歉我开错了，怎么回到高速？', desc: '萨尔瑞，艾 格特 洛斯特。豪 杜 艾 格特 巴克 图 的 海威', note: '别慌，找最近加油站问路最安全；highway 高速、exit 出口。', subject: '交通与问路', cat: '租车与自驾' },
  { badge: '事故', title: 'There was an accident. Nobody is hurt, but I need to call the police.', sub: '出了事故，人没事，但我需要报警。', desc: '德尔 沃斯 恩 埃克西登特。闹巴迪 伊兹 赫特，巴特 艾 尼德 图 考 的 普利斯', note: '先拍照取证、交换对方车牌与保险信息，再报保险与警方。', subject: '交通与问路', cat: '租车与自驾' },

  /* ================= 交通与问路 · 问路指位 ================= */
  { badge: '问路', title: 'Excuse me, how do I get to the train station?', sub: '打扰一下，去火车站怎么走？', desc: '依克斯丘兹 米，豪 杜 艾 格特 图 的 特瑞恩 斯泰申', note: '开口先说 Excuse me，对方一般会直接指方向。', subject: '交通与问路', cat: '问路指位' },
  { badge: '直走', title: 'Go straight and turn left at the corner.', sub: '一直走到拐角左转。', desc: '够 斯垂特 安德 特恩 来夫特 艾特 的 科尔勒', note: '听到 go straight（直走）、turn right（右转）、cross the street（过马路）就够了。', subject: '交通与问路', cat: '问路指位' },
  { badge: '远近', title: 'Is it far from here? Can I walk?', sub: '离这儿远吗？走着能到吗？', desc: '伊兹 伊特 法姆 弗洛姆 希尔？肯 艾 沃克', note: '回答 five minutes on foot 就是五分钟路程；too far 就打车。', subject: '交通与问路', cat: '问路指位' },
  { badge: '地标', title: 'Is it near the big museum?', sub: '在大的博物馆附近吗？', desc: '伊兹 伊特 尼尔 的 比格 米乌济姆', note: '报地标比报街名更容易被听懂，尤其老城小巷。', subject: '交通与问路', cat: '问路指位' },
  { badge: '确认', title: 'Am I going the right way?', sub: '我走的方向对吗？', desc: '阿姆 艾 够英 的 瑞特 威', note: '半路不确定就再问一次，比走冤枉路便宜。', subject: '交通与问路', cat: '问路指位' },
  { badge: '没听懂', title: 'Sorry, could you say that again more slowly?', sub: '抱歉，能慢速再说一遍吗？', desc: '萨尔瑞，苦德 尤 塞 帝斯 特 阿盖恩 莫尔 斯楼利', note: '比说 I don’t understand 更好用，对方会自动降语速。', subject: '交通与问路', cat: '问路指位' },
  { badge: '写字', title: 'Could you write it down for me?', sub: '能写下来给我吗？', desc: '苦德 尤 瑞特 伊特 道恩 佛 米', note: '配合手机地图选点 show me on the map 更保险。', subject: '交通与问路', cat: '问路指位' },
  { badge: '洗手间', title: 'Where’s the nearest toilet / pharmacy?', sub: '最近的洗手间 / 药店在哪儿？', desc: '卫尔斯 的 尼尔依斯切 托利特 / 法尔梅西', note: '美国药店说 drugstore / pharmacy，英国常用 chemist。', subject: '交通与问路', cat: '问路指位' },

  /* ================= 购物与退税 · 逛店与试穿 ================= */
  { badge: '随便看', title: 'I’m just looking, thank you.', sub: '我先随便看看，谢谢。', desc: '艾姆 贾斯特 鲁肯，桑克 尤', note: '店员跟进来时答这句就能脱身；just looking = 只是看看。', subject: '购物与退税', cat: '逛店与试穿' },
  { badge: '求推荐', title: 'I’m looking for a gift. Can you help me choose?', sub: '我想买个礼物，能帮我挑一下吗？', desc: '艾姆 鲁肯 佛 恩 给夫特。肯 尤 海尔普 米 丘兹', note: '补一句预算 under 50 dollars（50 刀以内），推荐会准很多。', subject: '购物与退税', cat: '逛店与试穿' },
  { badge: '试穿', title: 'Can I try this on?', sub: '我能试穿一下吗？', desc: '肯 艾 特赖 帝斯 安', note: 'try on 试穿衣物，try out 试用功能；试衣间是 fitting room。', subject: '购物与退税', cat: '逛店与试穿' },
  { badge: '试衣间', title: 'Where is the fitting room?', sub: '试衣间在哪里？', desc: '韦尔 伊兹 的 费停 入姆', note: '服装店可顺手问 How many can I take in?（能带几件进去）。', subject: '购物与退税', cat: '逛店与试穿' },
  { badge: '现货', title: 'Do you have this in stock?', sub: '这个有现货吗？', desc: '杜 尤 哈夫 帝斯 因 斯道克', note: 'in stock 有货、out of stock 断货，可再问 When will it be back?。', subject: '购物与退税', cat: '逛店与试穿' },
  { badge: '别的颜色', title: 'Does it come in other colors?', sub: '还有别的颜色吗？', desc: '达兹 伊特 卡姆 因 阿德尔 卡拉兹', note: '直接报色名最省事：black 黑 / white 白 / gray 灰 / navy 藏青。', subject: '购物与退税', cat: '逛店与试穿' },
  { badge: '折扣', title: 'Is there any discount right now?', sub: '现在有什么折扣吗？', desc: '伊兹 德尔 埃尼 迪斯刚特 瑞特 闹', note: 'sale 促销、discount 折扣、buy one get one free 买一送一。', subject: '购物与退税', cat: '逛店与试穿' },
  { badge: '再想想', title: 'I’ll come back later. Can I take my time?', sub: '我待会儿再来，可以先慢慢看吗？', desc: '艾尔德 卡姆 巴克 雷特。肯 艾 特克 买 太姆', note: '不想买又怕尴尬，说 I’m still deciding（还在决定）就够礼貌。', subject: '购物与退税', cat: '逛店与试穿' },

  /* ================= 购物与退税 · 尺码与材质 ================= */
  { badge: '大一号', title: 'Do you have this in a larger size?', sub: '有大一号的吗？', desc: '杜 尤 哈夫 帝斯 因 恩 拉戈尔 赛兹', note: 'small 小、medium 中、large 大、extra large 加大。', subject: '购物与退税', cat: '尺码与材质' },
  { badge: '报码数', title: 'I usually wear medium.', sub: '我一般穿中码。', desc: '艾 尤朱阿里 韦尔 米登', note: '鞋码说 size 42，服装说 S/M/L/XL，欧美码制不同要现换算。', subject: '购物与退税', cat: '尺码与材质' },
  { badge: '偏大偏小', title: 'Is this true to size or does it run small?', sub: '这个码标准吗，还是偏小？', desc: '伊兹 帝斯 楚 图 赛兹 奥 达兹 伊特 润 斯闹', note: 'run small 偏小、run large 偏大、true to size 正码，买鞋前必问。', subject: '购物与退税', cat: '尺码与材质' },
  { badge: '材质', title: 'What is it made of?', sub: '这是什么材质？', desc: '瓦特 伊兹 伊特 雷德 奥夫', note: '回答常见 cotton 棉、wool 羊毛、silk 真丝、linen 亚麻、polyester 化纤。', subject: '购物与退税', cat: '尺码与材质' },
  { badge: '洗法', title: 'Can I machine-wash this or does it need dry cleaning?', sub: '能机洗还是必须干洗？', desc: '肯 艾 马申沃什 帝斯 奥 达兹 伊特 尼德 德瑞 克林清', note: 'machine-wash 机洗、hand wash 手洗、dry clean 干洗。', subject: '购物与退税', cat: '尺码与材质' },
  { badge: '防水', title: 'Is this waterproof and windproof?', sub: '这个防水防风吗？', desc: '伊兹 帝斯 沃特普鲁夫 安德 温德普鲁夫', note: '户外服装看这两词；water-resistant 只是防泼水，不算真防水。', subject: '购物与退税', cat: '尺码与材质' },
  { badge: '半码', title: 'Do these shoes come in half sizes?', sub: '这双鞋有半码吗？', desc: '杜 帝兹 舒斯 卡姆 因 哈夫 赛兹', note: '脚背高可加一句 I have a wide foot（我脚偏宽）。', subject: '购物与退税', cat: '尺码与材质' },
  { badge: '换码', title: 'This doesn’t fit me well. Can I change it?', sub: '这个不太合身，能换吗？', note: 'fit 指合身、size 指码数；换码说 change the size，退货说 return。', desc: '帝斯 达兹恩特 菲特 米 威尔。肯 艾 亲金 伊特', subject: '购物与退税', cat: '尺码与材质' },
  { badge: '童装', title: 'Do you have this in a kids’ size?', sub: '有小孩尺码吗？', desc: '杜 尤 哈夫 帝斯 因 恩 凯兹 赛兹', note: '报年龄更快：for a 5-year-old（给五岁孩子穿）。', subject: '购物与退税', cat: '尺码与材质' },

  /* ================= 购物与退税 · 付款与议价 ================= */
  { badge: '刷卡', title: 'Do you take cards here?', sub: '这儿能刷卡吗？', desc: '杜 尤 特克 卡兹 希尔', note: '再问一句 Is there a minimum spend?（有最低消费吗），部分店刷卡要满额。', subject: '购物与退税', cat: '付款与议价' },
  { badge: '手机付', title: 'Do you accept WeChat Pay or Alipay?', sub: '收微信或支付宝吗？', desc: '杜 尤 阿克赛普 威差特 倍 奥 艾来拍', note: '境外受理点不多，别把移动支付当唯一手段，备一张 Visa 卡。', subject: '购物与退税', cat: '付款与议价' },
  { badge: '税', title: 'Is tax included in the price?', sub: '价格含税吗？', desc: '伊兹 塔克斯 因克鲁德 因 的 普莱斯', note: '美国标价通常不含税，结账会加 sales tax；含税会写 tax included。', subject: '购物与退税', cat: '付款与议价' },
  { badge: '讲价', title: 'Could you give me a better price?', sub: '能便宜一点吗？', desc: '苦德 尤 给夫 米 恩 贝德勒 普莱斯', note: '集市、小店、纪念品摊可以讲；商场与连锁店明码标价，讲了也没用。', subject: '购物与退税', cat: '付款与议价' },
  { badge: '打包', title: 'I’ll take it. Can I have a bag and a receipt?', sub: '买了，能给我袋子和收据吗？', desc: '艾尔德 特克 伊特。肯 艾 哈夫 恩 巴格 安德 恩 瑞西特', note: '很多地区购物袋收费；receipt 小票是退税与退换的唯一凭证，必须留。', subject: '购物与退税', cat: '付款与议价' },
  { badge: '退换', title: 'Can I get a refund if it doesn’t fit?', sub: '不合适能退款吗？', desc: '肯 艾 给特 恩 瑞方德 伊夫 伊特 达兹恩特 菲特', note: 'refund 退钱、exchange 换货、store credit 只能在本店再消费，三者差很远。', subject: '购物与退税', cat: '付款与议价' },
  { badge: '邮寄', title: 'Do you ship to China? How long and how much?', sub: '能寄回中国吗？多久、多少钱？', desc: '杜 尤 什普 图 切那？豪 隆 安德 豪 马奇', note: '问 shipping cost 运费、delivery time 时效，并确认关税由谁承担。', subject: '购物与退税', cat: '付款与议价' },
  { badge: '支付失败', title: 'The card payment failed. Can I try another one?', sub: '这张卡付不了，能换一张吗？', desc: '的 卡德 倍门特 菲尔德。肯 艾 特赖 阿纳泽 万', note: '反复失败会被银行风控锁卡，先让店员别重试，改现金或另一张卡。', subject: '购物与退税', cat: '付款与议价' },

  /* ================= 购物与退税 · 退税与保修 ================= */
  { badge: '退税单', title: 'Can I get a tax refund form?', sub: '能开退税单吗？', desc: '肯 艾 给特 恩 塔克斯 瑞方德 佛姆', note: '先确认店铺有 Tax Free / Global Blue 标识，没标识退不了。', subject: '购物与退税', cat: '退税与保修' },
  { badge: '退多少', title: 'How much tax will I get back?', sub: '能退回来多少税？', desc: '豪 马奇 塔克斯 威尔 艾 给特 巴克', note: '欧洲一般退商品价的 8%–12%，手续费另扣，别按全额期待。', subject: '购物与退税', cat: '退税与保修' },
  { badge: '机场退税', title: 'Where is the customs refund counter at the airport?', sub: '机场的海关退税柜台在哪儿？', desc: '韦尔 伊兹 的 卡斯特姆 瑞方德 康特 艾特 的 哎波特', note: '退税必须在值机托运之前办，海关可能要验货，早点到机场。', subject: '购物与退税', cat: '退税与保修' },
  { badge: '验货', title: 'Do I need to show the goods and my boarding pass?', sub: '要出示商品和登机牌吗？', desc: '杜 艾 尼德 图 修 的 古兹 安德 买 博丁 帕斯', note: '退税单、护照、登机牌、商品四样都要带，缺一样就白跑。', subject: '购物与退税', cat: '退税与保修' },
  { badge: '退到哪', title: 'Will the refund go to my card or as cash?', sub: '退税是打到卡上还是给现金？', desc: '威尔 的 瑞方德 够 图 买 卡德 奥 艾兹 凯什', note: '现金到账快但额度有限制；退卡通常 2–8 周，注意选对币种。', subject: '购物与退税', cat: '退税与保修' },
  { badge: '保修期', title: 'How long is the warranty?', sub: '保修期多久？', desc: '豪 隆 伊兹 的 沃润梯', note: 'warranty 保修、receipt 凭证；电子产品要问清 international warranty 是否全球联保。', subject: '购物与退税', cat: '退税与保修' },
  { badge: '回国能修吗', title: 'Does the warranty cover China?', sub: '保修在中国有效吗？', desc: '达兹 的 沃润梯 卡佛 切那', note: '很多相机、手表只限本地保修（region locked），买前一定确认。', subject: '购物与退税', cat: '退税与保修' },
  { badge: '找小票', title: 'I bought this last week. Here is my receipt.', sub: '我上周买的，小票在这儿。', desc: '艾 宝特 帝斯 拉斯特 威克。希尔 伊兹 买 瑞西特', note: '退换基本都认小票；纸质丢了可出示电子账单截图或银行卡交易记录。', subject: '购物与退税', cat: '退税与保修' },

  /* ================= 就医与买药 · 描述症状 ================= */
  { badge: '不舒服', title: 'I don’t feel well. I think I have a fever.', sub: '我不舒服，好像发烧了。', desc: '艾 多恩特 菲尔 威尔。艾 辛克 艾 哈夫 恩 费佛', note: 'fever 发烧、temperature 量体温；报一句数字 More than 38 degrees 更直接。', subject: '就医与买药', cat: '描述症状' },
  { badge: '头痛嗓子', title: 'I have a headache and a sore throat.', sub: '我头痛、嗓子痛。', desc: '艾 哈夫 恩 海德阿克 安德 恩 索尔 斯罗特', note: 'sore throat 嗓子痛、cough 咳嗽、runny nose 流鼻涕。', subject: '就医与买药', cat: '描述症状' },
  { badge: '肠胃', title: 'My stomach hurts. I threw up twice last night.', sub: '我胃疼，昨晚吐了两次。', desc: '买 斯达马克 赫次。艾 斯鲁 阿普 太伊斯 拉斯特 奈特', note: 'threw up / vomit 呕吐、nausea 恶心、diarrhea 腹泻、stomach cramps 绞痛。', subject: '就医与买药', cat: '描述症状' },
  { badge: '过敏', title: 'I’m allergic to penicillin and seafood.', sub: '我对青霉素和海鲜过敏。', desc: '艾姆 阿莱基克 图 佩尼西林 安德 西夫德', note: '就诊第一句就报过敏史，比描述症状更影响用药安全。', subject: '就医与买药', cat: '描述症状' },
  { badge: '痛点', title: 'It hurts when I press here.', sub: '我一按这儿就疼。', desc: '伊特 赫次 温 艾 普瑞斯 希尔', note: 'sharp pain 刺痛、dull pain 钝痛、it comes and goes 一阵一阵。', subject: '就医与买药', cat: '描述症状' },
  { badge: '多久了', title: 'I’ve had these symptoms for three days.', sub: '这些症状我已经有三天了。', desc: '艾夫 海德 帝兹 辛普汤姆斯 佛 斯瑞 戴兹', note: '医生几乎必问“多久了”，直接报天数，不报“前几天”。', subject: '就医与买药', cat: '描述症状' },
  { badge: '正在吃药', title: 'I take blood-thinning medicine every day.', sub: '我每天在吃抗凝药。', desc: '艾 特克 布拉德辛宁 梅德森 艾夫瑞 戴', note: '慢病、精神类、抗凝药必须主动说，否则会有药物相互作用风险。', subject: '就医与买药', cat: '描述症状' },
  { badge: '皮痒', title: 'I have a rash and it’s very itchy.', sub: '我起疹子了，很痒。', desc: '艾 哈夫 恩 拉什 安德 伊茨 维利 伊奇', note: 'rash 皮疹、itchy 痒、swollen 肿了；被虫咬说 bug bite。', subject: '就医与买药', cat: '描述症状' },

  /* ================= 就医与买药 · 挂号与就诊 ================= */
  { badge: '预约', title: 'I’d like to see a doctor. Do I need an appointment?', sub: '我想看医生，需要预约吗？', desc: '艾德 来克 图 西 恩 多克特。杜 艾 尼德 恩 阿泡特门特', note: 'appointment 预约、walk-in 直接挂号；小诊所多数只看预约号。', subject: '就医与买药', cat: '挂号与就诊' },
  { badge: '急诊', title: 'Can I go to the emergency room directly?', sub: '能直接去急诊吗？', desc: '肯 艾 够 图 的 伊莫坚西 入姆 德勒克特里', note: '急诊贵且慢；不致命先去 urgent care（即时诊所），便宜一半。', subject: '就医与买药', cat: '挂号与就诊' },
  { badge: '分科', title: 'Which department should I visit? I have a skin problem.', sub: '我该挂哪个科？皮肤有问题。', desc: '维驰 迪帕特门特 书德 艾 维斯特？艾 哈夫 恩 斯金 普罗不雷姆', note: 'dermatology 皮肤、ENT 耳鼻喉、gastroenterology 肠胃、orthopedics 骨科。', subject: '就医与买药', cat: '挂号与就诊' },
  { badge: '证件', title: 'Here is my insurance card and passport.', sub: '这是我的医保卡和护照。', desc: '希尔 伊兹 买 因苏润斯 卡德 安德 帕斯泡特', note: '没买旅游医保时，先问 How much will it cost me out of pocket?（自费多少）。', subject: '就医与买药', cat: '挂号与就诊' },
  { badge: '说不清', title: 'Doctor, I’m not sure what’s wrong with me.', sub: '医生，我也不确定自己哪儿不对。', desc: '多克特，艾姆 诺特 舒尔 瓦茨 朗 威兹 米', note: '把症状、天数、部位三件写纸上递过去，比临时口述效率高。', subject: '就医与买药', cat: '挂号与就诊' },
  { badge: '要不要手术', title: 'Am I going to need surgery?', sub: '我需要手术吗？', desc: '阿姆 艾 够英 图 尼德 色瑞居', note: '可追一句 Can it wait until I go back home?（能不能回国再处理）。', subject: '就医与买药', cat: '挂号与就诊' },
  { badge: '写下来', title: 'Please write down the medicine name and dosage.', sub: '请把药名和用量写下来。', desc: '普利斯 瑞特 道恩 的 梅德森 内姆 安德 道塞吉', note: 'dosage 用量、twice a day 一天两次、before meals 饭前。拿到药就把用法拍照存档。', subject: '就医与买药', cat: '挂号与就诊' },
  { badge: '复诊', title: 'I’ll follow up in three days. How do I book a return visit?', sub: '我三天后复诊，怎么约？', desc: '艾尔特 法拉 阿普 因 斯瑞 戴兹。豪 杜 艾 布克 恩 瑞图恩 维斯特', note: 'follow-up 复诊、refill 续方；处方药回国续不到，走前可多要一次 refill。', subject: '就医与买药', cat: '挂号与就诊' },

  /* ================= 就医与买药 · 药店买药 ================= */
  { badge: '处方药', title: 'Do I need a prescription for this?', sub: '这个需要处方吗？', desc: '杜 艾 尼德 恩 普瑞斯克里普神 佛 帝斯', note: 'prescription 处方；柜台直接能买的叫 over the counter，不需处方。', subject: '就医与买药', cat: '药店买药' },
  { badge: '推荐', title: 'Can you recommend something for a cold?', sub: '能推荐治感冒的药吗？', desc: '肯 尤 瑞克门德 萨姆辛 佛 恩 扣尔德', note: '感冒药按症状买：fever 发烧、cough 咳嗽、congestion 鼻塞。', subject: '就医与买药', cat: '药店买药' },
  { badge: '会困吗', title: 'Does this medicine make me sleepy? Can I drive after taking it?', sub: '这药吃了犯困吗？吃完能开车吗？', desc: '达兹 帝斯 梅德森 梅克思 米 斯利皮？肯 艾 德赖夫 阿夫特 特克因 伊特', note: '抗过敏、晕车、止咳药都可能嗜睡，自驾前必问。', subject: '就医与买药', cat: '药店买药' },
  { badge: '用量', title: 'How many times a day should I take it?', sub: '一天吃几次？', desc: '豪 梅尼 太姆兹 恩 戴 书德 艾 特克 伊特', note: 'every 8 hours 每 8 小时一次；最大量问 What’s the maximum daily dose?。', subject: '就医与买药', cat: '药店买药' },
  { badge: '饭前饭后', title: 'Should I take it before or after meals?', sub: '饭前还是饭后服？', desc: '书德 艾 特克 伊特 比佛 奥 阿夫特 米欧兹', note: 'on an empty stomach 空腹、with food 随餐、at bedtime 睡前。', subject: '就医与买药', cat: '药店买药' },
  { badge: '儿童剂型', title: 'Do you have a children’s version?', sub: '有儿童剂型吗？', desc: '杜 尤 哈夫 恩 齐尔德伦兹 维热恩', note: 'children’s 儿童版、syrup 糖浆、drops 滴剂；报体重比报年龄更准。', subject: '就医与买药', cat: '药店买药' },
  { badge: '止痛消炎', title: 'I need something for pain and inflammation.', sub: '我需要止痛消炎的药。', desc: '艾 尼德 萨姆辛 佛 佩恩 安德 因夫雷梅申', note: 'ibuprofen 布洛芬（止痛兼消炎）、paracetamol / acetaminophen 退烧止痛。', subject: '就医与买药', cat: '药店买药' },
  { badge: '晕车晕机', title: 'Do you have pills for motion sickness?', sub: '有晕车药吗？', desc: '杜 尤 哈夫 皮尔斯 佛 莫申 西克尼斯', note: 'motion sickness 晕车晕船、jet lag 倒时差、altitude sickness 高原反应。', subject: '就医与买药', cat: '药店买药' },

  /* ================= 就医与买药 · 牙科与急诊 ================= */
  { badge: '牙疼', title: 'My tooth hurts a lot. I think I have a cavity.', sub: '我牙很疼，好像蛀了。', desc: '买 图斯 赫次 恩 洛特。艾 辛克 艾 哈夫 恩 卡维提', note: 'cavity 蛀牙、toothache 牙疼、root canal 根管；牙科急诊很贵，能预约就预约。', subject: '就医与买药', cat: '牙科与急诊' },
  { badge: '崩牙', title: 'I broke a tooth last night. Can I come in today?', sub: '昨晚崩了一块牙，今天能看吗？', desc: '艾 布洛克 恩 图斯 拉斯特 奈特。肯 艾 卡姆 因 特戴', note: '崩牙碎片用牛奶或生理盐水带着，部分情况能直接粘回。', subject: '就医与买药', cat: '牙科与急诊' },
  { badge: '牙冠掉了', title: 'My crown fell off.', sub: '我的牙冠掉了。', desc: '买 克朗 菲尔 奥夫', note: 'crown 牙冠、filling 补料；先收好别吞，当天回诊所能装回。', subject: '就医与买药', cat: '牙科与急诊' },
  { badge: '同伴倒了', title: 'My friend just collapsed. I need urgent care!', sub: '我同伴刚失去了意识，需要紧急处理！', desc: '买 弗兰德 贾斯特 考拉普斯德。艾 尼德 欧真特 凯尔', note: 'conscious 清醒、unconscious 昏迷；先报状态再报人数与地址。', subject: '就医与买药', cat: '牙科与急诊' },
  { badge: '叫救护车', title: 'Please call an ambulance.', sub: '请叫救护车。', desc: '普利斯 考 恩 安布伦斯', note: '救护车在多数国家收费，1500–3000 美元很常见，旅游险要含这一项。', subject: '就医与买药', cat: '牙科与急诊' },
  { badge: '多少钱', title: 'How much will the treatment cost?', sub: '治疗大概多少钱？', desc: '豪 马奇 威尔 的 特瑞特门特 考斯特', note: '先报价再动手，要求书面 estimate（估价），后续账单不一致可以申诉。', subject: '就医与买药', cat: '牙科与急诊' },
  { badge: '先止痛', title: 'Can you give me something for the pain first?', sub: '能先给我止痛吗？', desc: '肯 尤 给夫 米 萨姆辛 佛 的 佩恩 佛斯特', note: 'painkiller 止痛药、injection 打针、local anesthesia 局部麻醉。', subject: '就医与买药', cat: '牙科与急诊' },
  { badge: '要不要缝针', title: 'Do I need stitches?', sub: '我需要缝针吗？', desc: '杜 艾 尼德 斯提切兹', note: 'stitch 缝针、bandage 绷带、tetanus shot 破伤风针——金属划伤、被动物咬都要问。', subject: '就医与买药', cat: '牙科与急诊' },

  /* ================= 紧急与求助 · 报警与失窃 ================= */
  { badge: '报警', title: 'I’d like to report a theft. My phone was stolen.', sub: '我要报案，我的手机被偷了。', desc: '艾德 来克 图 瑞泡特 恩 赛夫特。买 佛恩 沃斯 斯投伦', note: '先说 report a theft（报案说被偷），再补时间地点；保险理赔离不开报警回执。', subject: '紧急与求助', cat: '报警与失窃' },
  { badge: '包没了', title: 'My bag was taken from the bus.', sub: '我的包在公交上被人拿走了。', desc: '买 巴格 沃斯 特肯 弗洛姆 的 巴斯', note: 'picked pocket 摸包、snatched 抢夺、left behind 落在车上，三者说法不同。', subject: '紧急与求助', cat: '报警与失窃' },
  { badge: '失物招领', title: 'I left my wallet in a taxi. Where is the lost and found?', sub: '钱包落在出租车了，失物招领处在哪？', desc: '艾 来夫特 买 沃斯雷特 因 恩 太克西。韦尔 伊兹 的 洛斯 安德 方德', note: '报车牌、上车时间与上下车地点，找回概率最高；车上丢了直接联系车队公司。', subject: '紧急与求助', cat: '报警与失窃' },
  { badge: '被入室', title: 'Someone broke into my room.', sub: '有人进了我房间。', desc: '萨姆万 布洛克 因图 买 入姆', note: '不要碰现场、不要自己清点损失，先叫酒店前台并报警。', subject: '紧急与求助', cat: '报警与失窃' },
  { badge: '去警局', title: 'Please take me to the police station.', sub: '请带我去警察局。', desc: '普利斯 特克 米 图 的 普利斯 斯特申', note: '警局可要求一份 police report（报案记录），报保险与补证件都需要。', subject: '紧急与求助', cat: '报警与失窃' },
  { badge: '要回执', title: 'I need a police report for my insurance.', sub: '我需要一份报案记录给保险公司。', desc: '艾 尼德 恩 普利斯 瑞泡特 佛 买 因苏润斯', note: '问清 claim number（报案号）与 24 小时电话，国内报案也能补。', subject: '紧急与求助', cat: '报警与失窃' },
  { badge: '护照被盗', title: 'My passport was stolen. I need to contact the embassy.', sub: '护照被盗了，我需要联系使馆。', desc: '买 帕斯泡特 沃斯 斯投伦。艾 尼德 图 康塔克特 的 埃姆巴西', note: '护照被盗/遗失第一时间报警拿回执，再联系使馆补办，回执不可省。', subject: '紧急与求助', cat: '报警与失窃' },
  { badge: '听到回应', title: 'Stay calm. I’ll help you. Is anyone hurt?', sub: '（对方常说）别慌，我会帮你。有人受伤吗？', desc: '斯戴 康姆。艾尔德 海尔普 尤。伊兹 埃尼万 赫特', note: '听得懂回应才算会求助：Yes, one person is unconscious（有人昏迷）要第一时间说。', subject: '紧急与求助', cat: '报警与失窃' },

  /* ================= 紧急与求助 · 证件与钱包 ================= */
  { badge: '护照丢了', title: 'I lost my passport. What should I do first?', sub: '我护照丢了，应先做什么？', desc: '艾 洛斯 买 帕斯泡特。瓦特 书德 艾 杜 佛斯特', note: '报警拿回执 → 联系使馆 → 补办旅行证；手机里存好护照照片与首页页码。', subject: '紧急与求助', cat: '证件与钱包' },
  { badge: '补办', title: 'Where can I get a replacement passport?', sub: '去哪儿能补办护照？', desc: '韦尔 肯 艾 给特 恩 瑞普雷斯门特 帕斯泡特', note: 'consulate 领事馆比 embassy 大使馆办事快；部分国家要预约，先上官网。', subject: '紧急与求助', cat: '证件与钱包' },
  { badge: '旅行证', title: 'I need an emergency travel document.', sub: '我需要一份紧急旅行证件。', desc: '艾 尼德 恩 伊莫坚西 特瑞沃 达克优门特', note: '回国的加急证件一般 1–4 个工作日，需两张白底证件照。', subject: '紧急与求助', cat: '证件与钱包' },
  { badge: '交材料', title: 'Here are my ID copy, photo and application form.', sub: '这是我的身份证复印件、照片和申请表。', desc: '希尔 阿 买 艾迪 卡皮，佛头 安德 阿普里凯申 佛姆', note: '把复印件与证件照分开放在两个包里，出事时不会一起丢。', subject: '紧急与求助', cat: '证件与钱包' },
  { badge: '卡被盗', title: 'My credit card was stolen. I need to block it.', sub: '信用卡被盗了，我要挂失。', desc: '买 克雷迪特 卡德 沃斯 斯投伦。艾 尼德 图 布洛克 伊特', note: 'App 一键锁卡最快；挂失时间点决定被盗刷责任能否免除。', subject: '紧急与求助', cat: '证件与钱包' },
  { badge: '冻账户', title: 'Can I freeze the account and get new cards?', sub: '能冻结账户并补新卡吗？', desc: '肯 艾 弗瑞兹 的 额考恩特 安德 给特 纽 卡兹', note: '报卡号后四位即可挂失；补卡一般寄不回国内，回国后自取。', subject: '紧急与求助', cat: '证件与钱包' },
  { badge: '证明身份', title: 'I need to prove my identity. Is this document enough?', sub: '我需要证明身份，这份材料够吗？', desc: '艾 尼德 图 普鲁夫 买 艾登提提。伊兹 帝斯 达克优门特 伊纳夫', note: '驾照、复印件、护照照片都可辅证身份，但正式入境、买房签合同只认原件。', subject: '紧急与求助', cat: '证件与钱包' },
  { badge: '使馆下班', title: 'What time does the embassy close?', sub: '使馆几点下班？', desc: '瓦特 太姆 达兹 的 埃姆巴西 克劳斯', note: '使馆中午也休息，且节假日常闭馆，去之前一定先查公告。', subject: '紧急与求助', cat: '证件与钱包' },

  /* ================= 紧急与求助 · 银行与支付 ================= */
  { badge: '换钱', title: 'Where can I exchange money? What’s today’s rate?', sub: '去哪儿换钱？今天汇率多少？', desc: '韦尔 肯 艾 克斯切恩吉 马尼？瓦茨 图戴兹 瑞特', note: '机场汇率最差；银行、市区换汇所、ATM 取现三者实际成本差 3%–8%。', subject: '紧急与求助', cat: '银行与支付' },
  { badge: '只收当地钱', title: 'Do you accept RMB, or only local currency?', sub: '收人民币吗，还是只收当地货币？', desc: '杜 尤 特克 阿尔艾姆比 奥 恩里 洛克尔 科伦西', note: '邻国边境（如中印、东南亚）部分商家收人民币或美元，但汇率不划算。', subject: '紧急与求助', cat: '银行与支付' },
  { badge: '卡被吞', title: 'My card was swallowed by the ATM.', sub: '卡被 ATM 吞了。', desc: '买 卡德 沃斯 斯瓦洛德 拜 的 诶踢诶姆踢', note: '原地等 5 分钟看是否退回，没退回马上打银行电话挂失，不要反复尝试。', subject: '紧急与求助', cat: '银行与支付' },
  { badge: '取现', title: 'Which ATM accepts foreign cards?', sub: '哪台 ATM 能取外国卡？', desc: '维驰 诶踢诶姆踢 阿克赛普斯 佛润 卡兹', note: '认准 Plus / Cirrus / Mastercard / Visa 标识；选“本地货币结算”避开动态换汇坑。', subject: '紧急与求助', cat: '银行与支付' },
  { badge: '手续费', title: 'How much is the withdrawal fee?', sub: '取现手续费多少？', desc: '豪 马奇 伊兹 的 威抖绕尔 菲', note: '两道收费：银行收 + ATM 运营商收；后者常不提示，可一次多取点更划算。', subject: '紧急与求助', cat: '银行与支付' },
  { badge: '重复扣款', title: 'I was charged twice. Can I cancel this payment?', sub: '我被重复扣款了，能取消这笔吗？', desc: '艾 沃斯 切尔德 太伊斯。肯 艾 坎塞尔 帝斯 倍门特', note: '先找商家退款（refund），不行再向发卡行申请 chargeback（拒付）。', subject: '紧急与求助', cat: '银行与支付' },
  { badge: '优惠卡', title: 'Do you offer a student or tourist discount card?', sub: '有学生卡或游客卡吗？', desc: '杜 尤 奥佛 恩 斯图登特 奥 图瑞斯特 迪斯刚特 卡德', note: '城市交通卡、景点年票（如 Paris Museum Pass）提前买能省一大截。', subject: '紧急与求助', cat: '银行与支付' },

  /* ================= 紧急与求助 · 网络与通讯 ================= */
  { badge: '断网', title: 'The Wi-Fi isn’t working. What’s the password?', sub: 'Wi-Fi 用不了，密码是什么？', desc: '的 歪费 伊兹恩特 沃肯。瓦茨 的 帕斯沃德', note: '先问 Is it the guest network?（是客人网络吗），酒店常有多个同名信号。', subject: '紧急与求助', cat: '网络与通讯' },
  { badge: '电话卡', title: 'I need a local SIM card. Do I need registration?', sub: '我要买当地电话卡，需要实名登记吗？', desc: '艾 尼德 恩 洛克尔 西姆 卡德。杜 艾 尼德 瑞吉斯特雷申', note: '很多国家要护照实名；问清 APN 设置、有效期与能否充值。', subject: '紧急与求助', cat: '网络与通讯' },
  { badge: '流量包', title: 'Where can I buy a data plan?', sub: '在哪儿买流量包？', desc: '韦尔 肯 艾 拜 恩 戴塔 普兰', note: '也可开国内运营商的境外日包，落地就能用，但单价贵不少。', subject: '紧急与求助', cat: '网络与通讯' },
  { badge: '没信号', title: 'My phone has no signal. Can you check the settings?', sub: '我手机没信号，能看一下设置吗？', desc: '买 佛恩 哈兹 闹 西格闹。肯 尤 切克 的 塞丁', note: '先关飞航模式、再手动选网络；地下室、山区、海上没信号属正常。', subject: '紧急与求助', cat: '网络与通讯' },
  { badge: '充电线', title: 'Do you have a charger for Type-C or iPhone?', sub: '有 Type-C 或苹果充电线吗？', desc: '杜 尤 哈夫 恩 查杰尔 佛 泰普西 奥 爱冯', note: '充电宝带上飞机必须随身、不托运，额定能量不超过 100Wh。', subject: '紧急与求助', cat: '网络与通讯' },
  { badge: '网卡', title: 'The internet is very slow. Can you restart the router?', sub: '网很慢，能重启一下路由器吗？', desc: '的 因特尔耐特 伊兹 维利 斯楼。肯 尤 瑞斯达特 的 入特', note: '先测 speed test 再报修，截图保留网速证据，酒店可能补偿房费。', subject: '紧急与求助', cat: '网络与通讯' },
  { badge: '开热点', title: 'Can I use my phone’s hotspot here? Is it allowed?', sub: '这儿能开手机热点吗？允许吗？', desc: '肯 艾 尤兹 买 佛恩兹 霍特斯泡特 希尔？伊兹 伊特 额劳德', note: '博物馆、飞机、部分会议室禁用热点或飞行模式，开之前先问。', subject: '紧急与求助', cat: '网络与通讯' },

  /* ================= 紧急与求助 · 请人帮忙 ================= */
  { badge: '开口语', title: 'Excuse me, do you speak English or Chinese?', sub: '打扰一下，你会说英语或中文吗？', desc: '伊克斯克尤兹 米，杜 尤 斯皮克 英格利什 奥 切那', note: '会中文的对象不多，得到否定回答后直接改用手机翻译，别纠缠。', subject: '紧急与求助', cat: '请人帮忙' },
  { badge: '读牌', title: 'Could you help me read this sign?', sub: '能帮我看看这个牌子写的什么吗？', desc: '苦德 尤 海尔普 米 瑞德 帝斯 赛恩', note: '直接把手机递上拍牌子比描述位置快；请人读菜单也是这一句。', subject: '紧急与求助', cat: '请人帮忙' },
  { badge: '指地图', title: 'Can you show me on the map?', sub: '能在地图上指给我看吗？', desc: '肯 尤 修 米 昂 的 迈普', note: '对方比划半天时，这一句能强制把信息落在地图上，歧义最小。', subject: '紧急与求助', cat: '请人帮忙' },
  { badge: '别拍孩子', title: 'Please don’t take photos of my child.', sub: '请不要拍我孩子。', desc: '普利斯 东特 特克 佛投斯 奥夫 买 切尔德', note: '在欧洲街头拍照要钱、拍照避让人像权都受法律支持，可以直接说。', subject: '紧急与求助', cat: '请人帮忙' },
  { badge: '求拍照', title: 'Could you take a photo of us?', sub: '能帮我们拍张照吗？', desc: '苦德 尤 特克 恩 佛投 奥夫 阿斯', note: '先把手机调到拍照页、拉开距离递过去，能省掉一半重拍。', subject: '紧急与求助', cat: '请人帮忙' },
  { badge: '安全吗', title: 'I’m travelling alone. Is this area safe at night?', sub: '我一个人旅行，这一带晚上安全吗？', desc: '艾姆 特拉维灵 额龙。伊兹 帝斯 埃瑞 赛夫 艾特 奈特', note: '前台、警察、店主都可问；听到 avoid this area 就立刻换路线。', subject: '紧急与求助', cat: '请人帮忙' },
  { badge: '抬箱子', title: 'Could you help me with my suitcase? It’s heavy.', sub: '能帮我抬一下箱子吗？很重。', desc: '苦德 尤 海尔普 米 威兹 买 苏特凯斯？伊茨 黑维', note: '地铁站楼梯、酒店门口常需要，先说 It’s heavy 对方就知道怎么帮。', subject: '紧急与求助', cat: '请人帮忙' },
  { badge: '道谢', title: 'Thank you so much. You’ve been very helpful.', sub: '太谢谢了，你帮了我很多。', desc: '桑克 尤 索 马奇。尤夫 宾 维利 海尔普佛', note: '求助收尾必道谢；北美对小费敏感，帮大忙可能需请喝杯咖啡或给 5–10 美元。', subject: '紧急与求助', cat: '请人帮忙' },

  /* ================= 观光与日常交流 · 门票与预约 ================= */
  { badge: '买票', title: 'Two tickets to the observation deck, please.', sub: '两张观景台门票。', desc: '图 提克儿 图 的 奥布泽维申 得克，普利斯', note: '报人数 + 想去的地方即可；adult 成人、child 儿童、infant 免票婴儿。', subject: '观光与日常交流', cat: '门票与预约' },
  { badge: '预约', title: 'Do I need to book online in advance?', sub: '需要提前在网上预约吗？', desc: '杜 艾 尼德 图 布克 昂赖恩 因 额德凡斯', note: '热门景点（卢浮宫、乌菲兹、故宫）不预约基本进不去，至少提前一天。', subject: '观光与日常交流', cat: '门票与预约' },
  { badge: '优惠票', title: 'Is there a student or senior discount?', sub: '有学生票或老人票吗？', desc: '伊兹 德尔 恩 斯图登特 奥 西尼尔 迪斯刚特', note: '学生证要带 ISIC 国际学生证，国内学生证在部分场馆不认。', subject: '观光与日常交流', cat: '门票与预约' },
  { badge: '停止入场', title: 'What time is the last entry?', sub: '最晚几点入场？', desc: '瓦特 太姆 伊兹 的 拉斯特 恩崔', note: 'last entry 停止入场比 closing time 早 30–60 分钟，别按关门时间赶。', subject: '观光与日常交流', cat: '门票与预约' },
  { badge: '分时票', title: 'Is this ticket for a fixed time slot?', sub: '这张票是固定时段的吗？', desc: '伊兹 帝斯 提克特 佛 恩 菲克斯特 太姆 斯劳特', note: 'fixed slot 过时作废，可改问 flexible / open-dated ticket（不限时段）。', subject: '观光与日常交流', cat: '门票与预约' },
  { badge: '导览器', title: 'Do you have an audio guide in Chinese?', sub: '有中文导览器吗？', desc: '杜 尤 哈夫 恩 奥迪奥 盖德 因 切那', note: '押金需护照或现金；也可提前在手机装好官方语音包。', subject: '观光与日常交流', cat: '门票与预约' },
  { badge: '再入场', title: 'Can we re-enter with this ticket?', sub: '这张票能再次入场吗？', desc: '肯 威 瑞因特 威兹 帝斯 提克特', note: 're-entry 二次入场：主题园区常可，展馆多不行；盖章或留票根是关键。', subject: '观光与日常交流', cat: '门票与预约' },
  { badge: '能不能拍', title: 'Is photography allowed inside?', sub: '里面可以拍照吗？', desc: '伊兹 佛投格拉菲 额劳德 因赛德', note: 'no photography 禁止拍照，no flash 只是禁止闪光灯，两者差别很大。', subject: '观光与日常交流', cat: '门票与预约' },

  /* ================= 观光与日常交流 · 拍照与向导 ================= */
  { badge: '找人拍', title: 'Could you take a photo of us from here?', sub: '能从这里帮我们拍一张吗？', desc: '苦德 尤 特克 恩 佛投 奥夫 阿斯 弗洛姆 希尔', note: '直接指出机位比只说 take a photo 更省事，能少拍三四张废片。', subject: '观光与日常交流', cat: '拍照与向导' },
  { badge: '自拍', title: 'Is it okay to take a selfie here?', sub: '这儿能自拍吗？', desc: '伊兹 伊特 欧开 图 特克 恩 赛尔菲 希尔', note: '博物馆、宗教场所、儿童与路人特写都容易踩红线，先问再拍。', subject: '观光与日常交流', cat: '拍照与向导' },
  { badge: '机位', title: 'Where is the best viewpoint for the sunset?', sub: '拍日落最好的观景点在哪儿？', desc: '韦尔 伊兹 的 贝斯特 维尤泡因特 佛 的 森塞特', note: '当地人说 sunset spot（日落点）、photo spot（网红机位），报这两个词最好使。', subject: '观光与日常交流', cat: '拍照与向导' },
  { badge: '时间短', title: 'We have only one hour. What is the must-see?', sub: '我们只有一小时，必看的是什么？', desc: '威 哈夫 欧里 万 奥尔。瓦特 伊兹 的 马斯西', note: 'must-see 必看、worth it 值得、skip it 可以跳过，三词能完成全部取舍。', subject: '观光与日常交流', cat: '拍照与向导' },
  { badge: '请向导', title: 'Is a guided tour available in Chinese?', sub: '有中文讲解的导览团吗？', desc: '伊兹 恩 盖德 图尔 额维拉宝 因 切那', note: '问清 duration 时长、group size 人数、tip included 是否含小费。', subject: '观光与日常交流', cat: '拍照与向导' },
  { badge: '给小费', title: 'How much do we tip you?', sub: '我们应该给您多少小费？', desc: '豪 马奇 杜 威 提普 尤', note: '北美向导每人 5–10 美元、司机 10%–15%；日本与韩国不给小费。', subject: '观光与日常交流', cat: '拍照与向导' },
  { badge: '可以了', title: 'Please stop here. This is enough. Thank you!', sub: '拍到这里就好了，谢谢！', desc: '普利斯 斯达特 希尔。帝斯 伊兹 伊纳夫。桑克 尤', note: '拍照想收尾时直接说 I think we have enough，不尴尬。', subject: '观光与日常交流', cat: '拍照与向导' },
  { badge: '本地人推荐', title: 'Can you recommend somewhere locals actually go?', sub: '能推荐本地人真正会去的地方吗？', desc: '肯 尤 瑞克门德 萨姆韦尔 罗考兹 阿克车阿里 够', note: '避开游客陷阱的万能句；next to the station 限定距离还能少跑一段。', subject: '观光与日常交流', cat: '拍照与向导' },

  /* ================= 观光与日常交流 · 天气与闲聊 ================= */
  { badge: '天气', title: 'What’s the weather like tomorrow?', sub: '明天天气怎么样？', desc: '瓦茨 的 威德尔 来克 图莫楼', note: 'trip 计划靠这句：rain 下雨、windy 风大、cloudy 阴、snow 下雪。', subject: '观光与日常交流', cat: '天气与闲聊' },
  { badge: '会下雨吗', title: 'Is it going to rain this afternoon?', sub: '今天下午会下雨吗？', desc: '伊兹 伊特 够英 图 瑞恩 帝斯 阿夫特努恩', note: '山区、海边天气变化快，听到 shower 阵雨就先把户外项目往前调。', subject: '观光与日常交流', cat: '天气与闲聊' },
  { badge: '带外套', title: 'Do I need a jacket tonight?', sub: '今晚需要外套吗？', desc: '杜 艾 尼德 恩 杰克特 图奈特', note: '昼夜温差大的地方必问；cold snap 寒流、heat wave 高温天。', subject: '观光与日常交流', cat: '天气与闲聊' },
  { badge: '好热', title: 'It’s so hot today. Is it always this warm here?', sub: '今天好热，这儿一直这么热吗？', desc: '伊茨 索 哈特 图戴。伊兹 伊特 奥尔威兹 帝斯 沃姆 希尔', note: '一句抱怨就能打开话匣子，闲聊从天气切入最自然。', subject: '观光与日常交流', cat: '天气与闲聊' },
  { badge: '接话', title: 'Beautiful day, isn’t it?', sub: '天气真好，是吧？', desc: '比优特佛 戴，伊兹恩特 伊特', note: '反义疑问句尾音上扬就是提问，回答 Yes, it is 即可接下去。', subject: '观光与日常交流', cat: '天气与闲聊' },
  { badge: '哪来的', title: 'Where are you from? I’m visiting from China.', sub: '你们从哪儿来？我从中国来旅行。', desc: '韦尔 阿 尤 弗洛姆？艾姆 维西丁 弗洛姆 切那', note: '听到 Where are you from? 不用防备，就是常见开场白。', subject: '观光与日常交流', cat: '天气与闲聊' },
  { badge: '怎么念', title: 'How do you say this in your language?', sub: '这个用你们的语言怎么说？', desc: '豪 杜 尤 赛 帝斯 因 尤尔 兰桂奇', note: '学会当地“谢谢”“你好”比会一百句英语更让人友好。', subject: '观光与日常交流', cat: '天气与闲聊' },
  { badge: '自来水', title: 'Is it safe to drink the tap water here?', sub: '这儿的自来水能直饮吗？', desc: '伊兹 伊特 赛夫 图 德林克 的 塔普沃特 希尔', note: '问 drinkable / potable 就是能直饮；要冰问 Is the ice made from purified water?。', subject: '观光与日常交流', cat: '天气与闲聊' },

  /* ================= 观光与日常交流 · 邀约与致谢 ================= */
  { badge: '邀约', title: 'Would you like to have dinner together tonight?', sub: '今晚一起吃饭吗？', desc: '伍德 尤 来克 图 哈夫 丁奈特 图盖德尔 图奈特', note: '民宿伙伴、同团客人都能约；对方只回 Maybe 基本就是推辞。', subject: '观光与日常交流', cat: '邀约与致谢' },
  { badge: '拼座', title: 'Do you mind if I sit here?', sub: '这儿能坐吗（有人吗）？', desc: '杜 尤 迈恩德 艾夫 艾 西特 希尔', note: '回答 No, not at all 才是“你坐”；Yes 反而表示有人。这是最容易听错的一句。', subject: '观光与日常交流', cat: '邀约与致谢' },
  { badge: '加微信', title: 'Can I add you on WeChat or Instagram?', sub: '能加个微信或 Ins 吗？', desc: '肯 艾 艾德 尤 昂 威差特 奥 因斯大格朗', note: '国外更常用 Instagram / WhatsApp，提前把二维码截图存好。', subject: '观光与日常交流', cat: '邀约与致谢' },
  { badge: '正式道谢', title: 'Thanks for your help. I really appreciate it.', sub: '多谢帮忙，真的很感激。', desc: '桑克斯 佛 尤尔 海尔普。艾 瑞阿里 额普瑞西诶特 伊特', note: '比单说 thank you 重，适合前台、司机、向导等服务结束。', subject: '观光与日常交流', cat: '邀约与致谢' },
  { badge: '夸回去', title: 'You’re very kind. Have a good trip!', sub: '你人真好，祝一路顺利！', desc: '尤尔 维利 开恩德。哈夫 恩 古德 特鲁普', note: 'Good trip / Safe travels 用于告别；Have a nice day 用于日常收尾。', subject: '观光与日常交流', cat: '邀约与致谢' },
  { badge: '我请', title: 'Let me treat you this time.', sub: '这次我请。', desc: '来特 米 特瑞特 尤 帝斯 太姆', note: 'It’s on me 也是“我付”；轮流请客时加一句 Next time it’s yours。', subject: '观光与日常交流', cat: '邀约与致谢' },
  { badge: '告别', title: 'It was nice meeting you. Safe travels!', sub: '很高兴认识你，一路顺风！', desc: '伊特 沃斯 奈斯 密停 尤。赛夫 特拉弗兹', note: '认识一天以内的新朋友用 Nice meeting you，老朋友才用 Nice seeing you。', subject: '观光与日常交流', cat: '邀约与致谢' },
  { badge: '先走一步', title: 'Sorry, I can’t stay long. I have an early flight.', sub: '抱歉不能久留，我明天一大早就有航班。', desc: '萨尔瑞，艾 坎特 斯戴 隆。艾 哈夫 恩 欧里弗莱特', note: 'early flight 早班机是全世界通用的得体离席理由。', subject: '观光与日常交流', cat: '邀约与致谢' },

  /* ================= 以下为本批新增：8 个场景各补一个二级分支 ================= */
  /* -------- 机场与航班 · 海关与申报 -------- */
  { badge: '申报', title: 'I have nothing to declare.', sub: '我没有需要申报的物品。', desc: '艾 哈夫 闹辛 图 迪克累尔', note: '听不懂时跟着指示牌走绿色通道 Nothing to declare；红色那侧是 Customs。', subject: '机场与航班', cat: '海关与申报' },
  { badge: '要报', title: 'I’d like to declare these items.', sub: '我想申报这几样东西。', desc: '艾德来克图 图 迪克累尔 帝兹 艾特姆斯', note: '主动申报最稳；柜台会问数量与价值，说大约金额即可。', subject: '机场与航班', cat: '海关与申报' },
  { badge: '免税', title: 'Is this duty-free?', sub: '这个是免税的吗？', desc: '伊兹 帝斯 丢提 弗里', note: 'duty-free 免税，customs duty 是关税；两者常被一起问。', subject: '机场与航班', cat: '海关与申报' },
  { badge: '现金', title: 'How much cash can I bring in?', sub: '我能带多少现金入境？', desc: '豪 马奇 凯什 肯 艾 布林 因', note: '多数国家超过等值 1 万美元需书面申报，别说“没带钱”又查出大量现金。', subject: '机场与航班', cat: '海关与申报' },
  { badge: '自用', title: 'This is for personal use, not for sale.', sub: '这是自用的，不是拿来卖的。', desc: '帝斯 伊兹 佛 普森诺 尤兹，闹特 佛 塞尔', note: '带多了同款商品会被认定货物，说 personal use 能解释大半。', subject: '机场与航班', cat: '海关与申报' },
  { badge: '超量', title: 'I’m carrying more than the duty-free limit.', sub: '我带的东西超过免税额度了。', desc: '艾姆 凯瑞英 摩尔 赞 的 丢提 弗里 立米特', note: '主动说明比被查出来好，通常补税放行。', subject: '机场与航班', cat: '海关与申报' },
  { badge: '表格', title: 'Where can I fill in the customs form?', sub: '海关申报单在哪儿填？', desc: '韦尔 肯 艾 菲尔 因 的 卡斯坦姆斯 佛姆', note: '取行李前的大厅常有桌子与笔，先填好再排队。', subject: '机场与航班', cat: '海关与申报' },
  { badge: '礼物', title: 'These are gifts for friends.', sub: '这些是给朋友带的礼物。', desc: '帝兹 阿 给夫茨 佛 弗伦兹', note: '拆封的样品与全新商品一起时，说明 gift 更容易放行。', subject: '机场与航班', cat: '海关与申报' },

  /* -------- 酒店入住 · 接驳与停车 -------- */
  { badge: '班车', title: 'Do you have an airport shuttle?', sub: '有机场班车吗？', desc: '杜 尤 哈夫 恩 艾厄波特 沙特尔', note: 'shuttle 是免费接送车；要收费的前台会说 taxi service。', subject: '酒店入住', cat: '接驳与停车' },
  { badge: '几点发', title: 'What time does the shuttle leave?', sub: '班车几点发车？', desc: '沃特 太姆 达斯 沙特尔 里夫', note: '问 frequency（几小时一班）比只问首班更有用。', subject: '酒店入住', cat: '接驳与停车' },
  { badge: '停车', title: 'Is parking free for guests?', sub: '客人停车免费吗？', desc: '伊兹 帕金 弗里 佛 盖斯特斯', note: 'downtown 酒店常按夜收费 valet parking（代客停车）。', subject: '酒店入住', cat: '接驳与停车' },
  { badge: '过夜', title: 'Can I leave my car here overnight?', sub: '车能在这儿停一晚吗？', desc: '肯 艾 里夫 迈 卡 希尔 欧沃奈特', note: '要车证 parking pass 时让前台写车牌号。', subject: '酒店入住', cat: '接驳与停车' },
  { badge: '补票', title: 'I’d like an extra parking ticket.', sub: '我想再买一张停车票。', desc: '艾德来克图 恩 艾克斯特鲁 帕金 提克特', note: '外出复进时出示旧票常能免二次费用。', subject: '酒店入住', cat: '接驳与停车' },
  { badge: '叫车', title: 'Could you book a taxi to the airport for me at six?', sub: '能帮我约一辆六点去机场的出租车吗？', desc: '苦德 尤 布克 阿 泰克西 图 的 艾厄波特 佛 米 艾特 塞克斯', note: '前台约车常说 airport transfer（接送）；要发票就说 receipt, please。', subject: '酒店入住', cat: '接驳与停车' },
  { badge: '地铁', title: 'Where is the nearest subway station from here?', sub: '从这儿到最近的地铁站怎么走？', desc: '韦尔 伊兹 的 尼尔依斯切 萨布威 斯泰申 弗洛姆 希尔', note: '听不懂就直接指着地图问 this one? ，前台会写路线。', subject: '酒店入住', cat: '接驳与停车' },
  { badge: '门口', title: 'Is there a bus stop near the entrance?', sub: '门口有公交站吗？', desc: '伊兹 德尔 阿 巴斯 斯道普 尼尔 的 恩特润斯', note: 'entrance 正门、side door 侧门、pickup point 上车点。', subject: '酒店入住', cat: '接驳与停车' },

  /* -------- 餐饮点餐 · 外带与打包 -------- */
  { badge: '打包', title: 'To go, please.', sub: '打包带走，谢谢。', desc: '图 高，普利斯', note: '美国点单常问 For here or to go?；英国说 takeaway。', subject: '餐饮点餐', cat: '外带与打包' },
  { badge: '饭盒', title: 'Could I have a box for this?', sub: '能给我一个打包盒吗？', desc: '苦德 艾 哈夫 阿 巴克斯 佛 帝斯', note: '剩菜要盒很正常；也可说 doggy bag（老说法）。', subject: '餐饮点餐', cat: '外带与打包' },
  { badge: '盖子', title: 'Can I get a lid and a fork with that?', sub: '能配个盖子和叉子吗？', desc: '肯 艾 盖特 阿 里德 安德 阿 佛克 威兹 戴特', note: '汤类要 lid（盖），餐具说 cutlery 或 napkin（纸巾）。', subject: '餐饮点餐', cat: '外带与打包' },
  { badge: '自取', title: 'I’ll pick it up at seven.', sub: '我七点来取。', desc: '艾尔德 皮克 艾特 阿普 艾特 塞文', note: '线上点单自取说 pickup，报订单号 order number。', subject: '餐饮点餐', cat: '外带与打包' },
  { badge: '还热吗', title: 'Will it still be hot if I take it away?', sub: '带走的话还热的吗？', desc: '维尔 伊特 斯提尔 比 哈特 伊夫 艾 特克 帝斯 阿威', note: '怕凉可要 a paper bag（纸袋）或 ask for no ice。', subject: '餐饮点餐', cat: '外带与打包' },
  { badge: '外送', title: 'Do you deliver? Where can I order?', sub: '你们外送吗？在哪儿能点？', desc: '杜 尤 迪里弗？韦尔 肯 艾 奥德', note: 'delivery 是送餐；minimum order 是起送金额。', subject: '餐饮点餐', cat: '外带与打包' },
  { badge: '少一份', title: 'My takeout is missing one item.', sub: '我的外卖少了一份。', desc: '迈 特克奥特 伊兹 米辛 万 艾特姆', note: '拍照留证，说 please send it over 或 refund this item 都行。', subject: '餐饮点餐', cat: '外带与打包' },
  { badge: '不用找', title: 'Keep the change, thanks.', sub: '不用找了，谢谢。', desc: '开普 的 切恩吉，桑克斯', note: '给小费国家的常用收尾；不想要小费则说 No tip, please。', subject: '餐饮点餐', cat: '外带与打包' },

  /* -------- 交通与问路 · 骑行与步行 -------- */
  { badge: '租车行', title: 'Are there bike rentals nearby?', sub: '附近有自行车租赁吗？', desc: '阿 德尔 拜克 伦塔兹 尼尔拜', note: '共享单车说 bike sharing，按 app 扫码开锁。', subject: '交通与问路', cat: '骑行与步行' },
  { badge: '钟点价', title: 'How much is it per hour for a bike?', sub: '自行车一小时多少钱？', desc: '豪 马奇 伊兹 伊特 佛 阿尔 佛 阿 拜克', note: 'per hour 按小时、per day 按天；押金说 deposit。', subject: '交通与问路', cat: '骑行与步行' },
  { badge: '停哪', title: 'Where can I park the bike?', sub: '自行车能停哪儿？', desc: '韦尔 肯 艾 帕克 的 拜克', note: '看到 bike rack 是停车架；乱停可能被 tow（拖走）。', subject: '交通与问路', cat: '骑行与步行' },
  { badge: '人行道', title: 'Is this path only for pedestrians?', sub: '这条路只给行人走吗？', desc: '伊兹 帝斯 帕斯 欧恩里 佛 普德斯特瑞恩兹', note: 'cyclists 是骑车人；走错道常被吹哨提醒。', subject: '交通与问路', cat: '骑行与步行' },
  { badge: '能走到吗', title: 'Can I walk there in ten minutes?', sub: '走路十分钟能到吗？', desc: '肯 艾 沃克 德尔 因 探 米尼茨', note: '对方答 It’s within walking distance 就是能步行到。', subject: '交通与问路', cat: '骑行与步行' },
  { badge: '夜路安全', title: 'Is it safe to walk around at night?', sub: '晚上在这一带走动安全吗？', desc: '伊兹 伊特 塞夫 图 沃克 阿饶恩德 艾特 奈特', note: '听到 avoid this area at night 就别走；说 which streets are busy? 换大道。', subject: '交通与问路', cat: '骑行与步行' },
  { badge: '看图', title: 'Could you show me the way on the map?', sub: '能在地图上指指路吗？', desc: '苦德 尤 秀 米 的 威 恩 的 迈普', note: '把手机地图递过去最省事；顺便问 Is it a long way?。', subject: '交通与问路', cat: '骑行与步行' },
  { badge: '走反了', title: 'I think we’re going the wrong way.', sub: '我们好像走错方向了。', desc: '艾 辛克 维尔 高英 的 朗 威', note: '跟司机说 wrong way / U-turn, please；走路时可直接找人问 back?。', subject: '交通与问路', cat: '骑行与步行' },

  /* -------- 购物与退税 · 免税与电子 -------- */
  { badge: '免税区', title: 'Is this the duty-free area after security?', sub: '过了安检这边是免税区吗？', desc: '伊兹 帝斯 的 丢提 弗里 艾瑞阿 艾夫特 西克瑞提', note: '免税店在出境区内，落地后要出不了；先逛再买。', subject: '购物与退税', cat: '免税与电子' },
  { badge: '能带吗', title: 'Can I bring this liquor on the plane?', sub: '这瓶酒能带上飞机吗？', desc: '肯 艾 布林 帝斯 利克 昂 的 普兰', note: '超过 100 毫升必须托运；转机时免税液体要封在 STEB 袋里。', subject: '购物与退税', cat: '免税与电子' },
  { badge: '有锁吗', title: 'Is this phone unlocked and does it work in China?', sub: '这台手机没网络锁、在中国能用吗？', desc: '伊兹 帝斯 佛恩 安拉克特 安德 达斯 伊特 沃克 因 切那', note: 'unlocked 无锁、SIM card size 卡槽大小、carrier 运营商。', subject: '购物与退税', cat: '免税与电子' },
  { badge: '保修', title: 'What’s the warranty on this?', sub: '这个保修多久？', desc: '瓦茨 的 沃朗提 恩 帝斯', note: 'international warranty 才能跨国修；小票 receipt 要留好。', subject: '购物与退税', cat: '免税与电子' },
  { badge: '插头', title: 'Do I need an adapter for the plug?', sub: '插头需要转换器吗？', desc: '杜 艾 尼德 恩 阿德普特 佛 的 普拉格', note: 'adapter 转接头、converter 变压器；电压不同才要 converter。', subject: '购物与退税', cat: '免税与电子' },
  { badge: '充电', title: 'Does this charger work with Chinese plugs?', sub: '这个充电器配中国插头能用吗？', desc: '达兹 帝斯 查杰尔 沃克 威兹 切奈斯 普拉格', note: '问 voltage 110 or 220 前先看清设备是否宽压 100-240V。', subject: '购物与退税', cat: '免税与电子' },
  { badge: '取货', title: 'Where do I collect the tax-free goods?', sub: '免税商品在哪儿取？', desc: '韦尔 杜 艾 考莱克特 的 塔克斯 弗里 古兹', note: '市区买、机场取的常说 pick up at the airport。', subject: '购物与退税', cat: '免税与电子' },
  { badge: '包装', title: 'Can you pack it as a gift?', sub: '能帮我包成礼物吗？', desc: '肯 尤 帕克 帝斯 艾兹 阿 给夫特', note: '礼品袋 gift bag 常收费；写张卡片说 gift note。', subject: '购物与退税', cat: '免税与电子' },

  /* -------- 就医与买药 · 儿童与慢病 -------- */
  { badge: '孩子发烧', title: 'My child has a fever. What should I give him?', sub: '孩子发烧了，该喂什么药？', desc: '迈 切尔德 哈兹 阿 费沃。沃特 书德 艾 给夫 希姆', note: '说清年龄与体温；38.5 度以上或持续不退要直接问 Do we need to come in?。', subject: '就医与买药', cat: '儿童与慢病' },
  { badge: '月龄', title: 'The baby is six months old.', sub: '宝宝六个月大。', desc: '的 贝比 伊兹 塞克斯 蒙斯 欧德', note: '喂药剂量按月龄体重算，主动补一句 He weighs about ___ kg.。', subject: '就医与买药', cat: '儿童与慢病' },
  { badge: '没吃喝', title: 'He hasn’t eaten or drunk anything since morning.', sub: '他从早上起没吃没喝。', desc: '希 哈兹恩特 伊腾 奥 德软克 埃尼辛 辛斯 摩尔宁', note: '孩子脱水是就诊重点信息，配合 no urine for six hours 一起说。', subject: '就医与买药', cat: '儿童与慢病' },
  { badge: '慢病史', title: 'I have high blood pressure and diabetes.', sub: '我有高血压和糖尿病。', desc: '艾 哈夫 海 布拉德 普雷舒 安德 戴亚悲提斯', note: '看病先说病史：asthma 哮喘、heart disease 心脏病、allergy 过敏。', subject: '就医与买药', cat: '儿童与慢病' },
  { badge: '长期药', title: 'I take these pills every morning.', sub: '这些药我每天早上吃。', desc: '艾 特克 帝兹 皮尔兹 艾夫瑞 摩尔宁', note: '把药盒拍照给医生看，比口头描述成分可靠得多。', subject: '就医与买药', cat: '儿童与慢病' },
  { badge: '疗程', title: 'How long does this course of medicine last?', sub: '这个疗程要吃多久？', desc: '豪 隆 达兹 帝斯 克斯 奥夫 梅德森 拉斯特', note: 'course of treatment 是疗程；问清楚要不要复查 follow-up。', subject: '就医与买药', cat: '儿童与慢病' },
  { badge: '续方', title: 'Can I get a refill of this prescription?', sub: '这个处方能续配吗？', desc: '肯 艾 盖特 阿 瑞菲尔 奥夫 帝斯 普瑞斯普申', note: 'refill 续配、prescription 处方、over the counter 非处方。', subject: '就医与买药', cat: '儿童与慢病' },
  { badge: '中文医生', title: 'Is there a Chinese-speaking doctor here?', sub: '这儿有会说中文的医生吗？', desc: '伊兹 德尔 阿 切奈斯 斯皮金 达克特 希尔', note: '没有就请医院派 interpreter（翻译），不少医院免费提供。', subject: '就医与买药', cat: '儿童与慢病' },

  /* -------- 紧急与求助 · 灾害与避险 -------- */
  { badge: '楼安全吗', title: 'Is the building safe to stay in?', sub: '这楼里还能待吗？', desc: '伊兹 的 比丁 塞夫 图 斯泰 因', note: '地震台风后常用；答复 stay away from the building 就要撤出。', subject: '紧急与求助', cat: '灾害与避险' },
  { badge: '安全出口', title: 'Where is the emergency exit?', sub: '紧急出口在哪儿？', desc: '韦尔 伊兹 的 伊莫坚西 艾克西特', note: '跟着 EXIT 绿色指示牌走；火警时别用电梯 elevator。', subject: '紧急与求助', cat: '灾害与避险' },
  { badge: '撤离', title: 'We need to evacuate now.', sub: '我们现在需要撤离。', desc: '维尔 尼德 图 伊发扣艾特 闹', note: 'evacuate 撤离、assembly point 集合点、headcount 数人数。', subject: '紧急与求助', cat: '灾害与避险' },
  { badge: '地震后', title: 'There was an earthquake. Are you hurt?', sub: '刚才地震了，你受伤了吗？', desc: '德尔 沃斯 恩 阿斯克威克。阿 尤 赫特', note: 'aftershock 是余震；问 any injuries? 是有没有人受伤。', subject: '紧急与求助', cat: '灾害与避险' },
  { badge: '能出去吗', title: 'Is it safe to go back outside?', sub: '现在出去安全吗？', desc: '伊兹 伊特 塞夫 图 高 巴克 奥特赛德', note: '暴雨常说 flood warning（洪水预警）、typhoon is passing 台风过境。', subject: '紧急与求助', cat: '灾害与避险' },
  { badge: '避难所', title: 'Where is the nearest shelter?', sub: '最近的避难所在哪儿？', desc: '韦尔 伊兹 的 尼尔依斯切 谢尔特', note: '学校、社区中心常作 shelter；前台与本地新闻会公布位置。', subject: '紧急与求助', cat: '灾害与避险' },
  { badge: '留在室内', title: 'The typhoon is coming. Should we stay inside?', sub: '台风要来了，我们待在室内吗？', desc: '的 泰丰 伊兹 卡明。书德 维尔 斯泰 因赛德', note: 'stay indoors 留在室内、stock up water 储水、power outage 停电。', subject: '紧急与求助', cat: '灾害与避险' },
  { badge: '联系使馆', title: 'I can’t get through to my embassy.', sub: '我联系不上使馆。', desc: '艾 坎特 盖特 斯鲁 图 迈 艾姆巴西', note: 'get through 是打通电话；说 consular protection 24-hour line 找领事保护值班。', subject: '紧急与求助', cat: '灾害与避险' },

  /* -------- 观光与日常交流 · 排队与讲解 -------- */
  { badge: '排多久', title: 'How long is the wait in line?', sub: '排队要等多久？', desc: '豪 隆 伊兹 的 外特 因 莱恩', note: 'in line 是美式、in the queue 是英式，意思一样。', subject: '观光与日常交流', cat: '排队与讲解' },
  { badge: '排对队', title: 'Is this the right line for tickets?', sub: '买票是排这一队吗？', desc: '伊兹 帝斯 的 瑞特 莱恩 佛 提克茨', note: 'ticket counter 柜台、self-service 自助机、members only 会员通道。', subject: '观光与日常交流', cat: '排队与讲解' },
  { badge: '加团', title: 'Can we join a guided tour now?', sub: '现在能加入讲解团吗？', desc: '肯 维尔 所因 阿 盖德 图尔 闹', note: 'guided tour 讲解团、audio guide 讲解器、meeting point 集合处。', subject: '观光与日常交流', cat: '排队与讲解' },
  { badge: '下场时间', title: 'What time does the next tour start?', sub: '下一场讲解几点开始？', desc: '沃特 太姆 达斯 的 奈克斯特 图尔 斯达特', note: 'duration 是时长；问 in English? 确认语种。', subject: '观光与日常交流', cat: '排队与讲解' },
  { badge: '能拍吗', title: 'Are photos allowed inside?', sub: '里面可以拍照吗？', desc: '阿 佛投斯 阿劳德 因赛德', note: 'No photography 是禁拍；flash off 关闪光灯，博物馆常用。', subject: '观光与日常交流', cat: '排队与讲解' },
  { badge: '寄存', title: 'Is there a cloakroom or locker here?', sub: '这儿有寄存处或储物柜吗？', desc: '伊兹 德尔 阿 克拉克鲁姆 奥 拉克 希尔', note: 'cloakroom 人工寄存、locker 自助柜，常按件收费。', subject: '观光与日常交流', cat: '排队与讲解' },
  { badge: '最晚入场', title: 'What’s the last entry time?', sub: '最晚几点能进场？', desc: '瓦茨 的 拉斯特 恩特瑞 太姆', note: 'last admission 同义；opening hours 是开放时间。', subject: '观光与日常交流', cat: '排队与讲解' },
  { badge: '附近推荐', title: 'Could you recommend something nearby?', sub: '能推荐个附近的好去处吗？', desc: '苦德 尤 瑞克门德 桑姆辛 尼尔拜', note: '问 within walking distance 限定步行可达；答 a must-see 是必去。', subject: '观光与日常交流', cat: '排队与讲解' }
];
