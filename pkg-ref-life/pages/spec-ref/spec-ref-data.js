// 规格速查数据：纸张/开本/照片/视频/屏幕/平台图片/音频/分贝/尺码 9 组约 115 条。
// 字段：badge 徽章（尺寸/代号）| title 名称 | sub 关键参数 | desc 说明 | cat 分类；分类顺序即页面标签顺序。
module.exports.categories = ['A 系列纸张', 'B 系列纸张', '国内开本', '照片冲印尺寸', '视频规格', '屏幕与比例', '平台图片规格', '音频规格', '声音分贝参考', '衣物尺码'];

module.exports.items = [
  // ── A 系列纸张（ISO 216，宽×高 mm；300dpi 印刷像素） ──
  { cat: 'A 系列纸张', badge: 'A0', title: 'A0 展板', sub: '841 × 1189 mm', desc: '工程图纸、展板，面积约 1 ㎡；300dpi 约 9933×14043 px。' },
  { cat: 'A 系列纸张', badge: 'A1', title: 'A1 大图', sub: '594 × 841 mm', desc: '展架、大幅海报；300dpi 约 7016×9933 px。' },
  { cat: 'A 系列纸张', badge: 'A2', title: 'A2 海报', sub: '420 × 594 mm', desc: '中小型海报、图表展示；300dpi 约 4961×7016 px。' },
  { cat: 'A 系列纸张', badge: 'A3', title: 'A3 图纸', sub: '297 × 420 mm', desc: '两张 A4 拼接，工程图、海报、试卷大张常用；约 3508×4961 px。' },
  { cat: 'A 系列纸张', badge: 'A4', title: 'A4 标准纸', sub: '210 × 297 mm', desc: '日常文档、试卷、合同最常用；300dpi 约 2480×3508 px。' },
  { cat: 'A 系列纸张', badge: 'A5', title: 'A5 手册', sub: '148 × 210 mm', desc: '笔记本、小册子、说明书；约 1754×2480 px。' },
  { cat: 'A 系列纸张', badge: 'A6', title: 'A6 明信片', sub: '105 × 148 mm', desc: '明信片、卡片、宣传单页；约 1240×1748 px。' },
  { cat: 'A 系列纸张', badge: 'A7', title: 'A7 小卡', sub: '74 × 105 mm', desc: '票券、小卡片，A6 的一半。' },
  { cat: 'A 系列纸张', badge: 'A8', title: 'A8 袖珍', sub: '52 × 74 mm', desc: '袖珍手册、标签卡。' },
  { cat: 'A 系列纸张', badge: 'A9', title: 'A9 迷你', sub: '37 × 52 mm', desc: '小标签、卡片。' },
  { cat: 'A 系列纸张', badge: 'A10', title: 'A10 最小', sub: '26 × 37 mm', desc: 'ISO 216 定义的最小标准幅面。' },
  { cat: 'A 系列纸张', badge: 'DL', title: 'DL 信封', sub: '110 × 220 mm', desc: '标准长信封，A4 三等分可对折装入。' },
  { cat: 'A 系列纸张', badge: 'B5(ISO)', title: 'B5 信封纸', sub: '176 × 250 mm', desc: 'ISO B 系列，注意与日本 JIS B5(182×257) 不同。' },

  // ── B 系列纸张（ISO 216） ──
  { cat: 'B 系列纸张', badge: 'B0', title: 'B0 展板', sub: '1000 × 1414 mm', desc: '大幅展示、建筑底图。' },
  { cat: 'B 系列纸张', badge: 'B1', title: 'B1 海报', sub: '707 × 1000 mm', desc: '电影海报国际标准幅面之一。' },
  { cat: 'B 系列纸张', badge: 'B2', title: 'B2 海报', sub: '500 × 707 mm', desc: '商业海报常用幅面。' },
  { cat: 'B 系列纸张', badge: 'B3', title: 'B3 展板', sub: '353 × 500 mm', desc: '较大展示纸张、图集。' },
  { cat: 'B 系列纸张', badge: 'B4', title: 'B4 图纸', sub: '250 × 353 mm', desc: '图集、图表纸张；日本 JIS B4 为 257×364。' },
  { cat: 'B 系列纸张', badge: 'B5', title: 'B5 本册', sub: '176 × 250 mm', desc: '教材、笔记本常用，介于 A4 与 A5。' },
  { cat: 'B 系列纸张', badge: 'B6', title: 'B6 手册', sub: '125 × 176 mm', desc: '文库本、手册常用尺寸。' },
  { cat: 'B 系列纸张', badge: 'B7', title: 'B7 小卡', sub: '88 × 125 mm', desc: '卡片、便签。' },

  // ── 国内开本（正度 787×1092 mm / 大度 889×1194 mm） ──
  { cat: '国内开本', badge: '正全', title: '正度全开', sub: '787 × 1092 mm', desc: '印刷原纸整幅，即“大对开”母版。' },
  { cat: '国内开本', badge: '大全', title: '大度全开', sub: '889 × 1194 mm', desc: '胶印常用原纸整幅，多数彩刊母版。' },
  { cat: '国内开本', badge: '正对', title: '正度对开', sub: '545 × 787 mm', desc: '全开对折一次，海报、地图。' },
  { cat: '国内开本', badge: '大对', title: '大度对开', sub: '597 × 889 mm', desc: '大幅海报、报纸版面。' },
  { cat: '国内开本', badge: '正8', title: '正度 8 开', sub: '393 × 545 mm', desc: '画册、课表类。' },
  { cat: '国内开本', badge: '大8', title: '大度 8 开', sub: '420 × 597 mm', desc: '影集、画册常用。' },
  { cat: '国内开本', badge: '正16', title: '正度 16 开', sub: '185 × 260 mm', desc: '正度纸对折四次，图书杂志常见。' },
  { cat: '国内开本', badge: '大16', title: '大度 16 开', sub: '210 × 285 mm', desc: '大度纸对折四次，接近 A4 略大，期刊封面常用。' },
  { cat: '国内开本', badge: '正32', title: '正度 32 开', sub: '130 × 184 mm', desc: '口袋书、小册子。' },
  { cat: '国内开本', badge: '大32', title: '大度 32 开', sub: '203 × 140 mm', desc: '平装书常用开本。' },
  { cat: '国内开本', badge: '64开', title: '64 开', sub: '92 × 130 mm', desc: '袖珍手册、单词本。' },

  // ── 照片冲印尺寸（寸为照片对角线英寸，1寸≈2.54cm） ──
  { cat: '照片冲印尺寸', badge: '1寸', title: '1 寸照片', sub: '25 × 35 mm', desc: '证件照主力：工位证、报名照；300dpi 约 295×413 px。' },
  { cat: '照片冲印尺寸', badge: '2寸', title: '2 寸照片', sub: '35 × 49 mm', desc: '护照、签证常用；约 413×579 px。' },
  { cat: '照片冲印尺寸', badge: '小2寸', title: '小 2 寸(护照)', sub: '33 × 48 mm', desc: '中国护照规格：33×48mm，头部宽 15–22mm。' },
  { cat: '照片冲印尺寸', badge: '签证', title: '美国签证照', sub: '51 × 51 mm', desc: '2×2 英寸正方形，51×51mm，白底。' },
  { cat: '照片冲印尺寸', badge: '驾照', title: '中国驾驶证', sub: '22 × 32 mm', desc: '小 1 寸：22×32mm，白底证件照。' },
  { cat: '照片冲印尺寸', badge: '5寸', title: '5 寸(3R)', sub: '89 × 127 mm', desc: '最常见冲印尺寸，约 1050×1500 px(300dpi)。' },
  { cat: '照片冲印尺寸', badge: '6寸', title: '6 寸(4R)', sub: '102 × 152 mm', desc: '相册主流尺寸，约 1200×1800 px；6:4 照片正好裁切。' },
  { cat: '照片冲印尺寸', badge: '7寸', title: '7 寸(5R)', sub: '127 × 178 mm', desc: '放大摆台，约 1500×2100 px。' },
  { cat: '照片冲印尺寸', badge: '8寸', title: '8 寸(6R)', sub: '152 × 203 mm', desc: '墙饰照片，约 1800×2400 px。'},
  { cat: '照片冲印尺寸', badge: '12寸', title: '12 寸照片', sub: '254 × 305 mm', desc: '影集大片、近 A4 放大。' },

  // ── 视频规格（分辨率 / 帧率 / 码率） ──
  { cat: '视频规格', badge: '480P', title: 'SD 标清', sub: '854 × 480（16:9）', desc: '省流档，网络较差时的兜底清晰度。' },
  { cat: '视频规格', badge: '720P', title: 'HD 高清', sub: '1280 × 720（16:9）', desc: '网络直播、标清上常用，B 站推荐码率约 3–5 Mbps。' },
  { cat: '视频规格', badge: '1080P', title: 'FHD 全高清', sub: '1920 × 1080（16:9）', desc: '主流横屏，B 站/YouTube 常用，码率约 6–10 Mbps。' },
  { cat: '视频规格', badge: '竖屏', title: '短视频竖屏', sub: '1080 × 1920（9:16）', desc: '抖音、快手、视频号竖版，一般 30fps。' },
  { cat: '视频规格', badge: '2K', title: 'QHD 2K', sub: '2560 × 1440（16:9）', desc: '高细节横屏，剪辑工程常用；抖音竖版 1440×2560。' },
  { cat: '视频规格', badge: '4K', title: 'UHD 4K', sub: '3840 × 2160（16:9）', desc: '超高清，B 站推荐码率 15–45 Mbps，上传建议 ≥20 Mbps。' },
  { cat: '视频规格', badge: '8K', title: 'UHD 8K', sub: '7680 × 4320（16:9）', desc: '下一代超高清，对设备与码率要求极高(≥60 Mbps)。' },
  { cat: '视频规格', badge: '方形', title: '方形封面', sub: '1080 × 1080（1:1）', desc: '图文封面、九宫格配图。' },
  { cat: '视频规格', badge: '24fps', title: '电影帧率', sub: '24 / 23.976 fps', desc: '电影工业标准，动感模糊自然，影视感来源。' },
  { cat: '视频规格', badge: '30fps', title: '网络常规', sub: '30 / 29.97 fps', desc: '短视频、直播常用帧率。' },
  { cat: '视频规格', badge: '60fps', title: '流畅档', sub: '60 / 59.94 fps', desc: '运动、游戏画面，流畅但文件翻倍。' },
  { cat: '视频规格', badge: '120fps', title: '升格慢放', sub: '120 / 240 fps', desc: '拍摄后 4–8 倍慢放用，后期按 24/30fps 成片。' },

  // ── 屏幕与比例 ──
  { cat: '屏幕与比例', badge: '16:9', title: '宽屏主流', sub: '1920×1080 / 2560×1440', desc: '显示器与笔电主流比例，视频剪辑默认画布。' },
  { cat: '屏幕与比例', badge: '16:10', title: '生产力比例', sub: '2560×1600 / 2880×1800', desc: '近年笔电回潮比例，纵向内容更多，MacBook Air 13 为 2560×1664。' },
  { cat: '屏幕与比例', badge: '3:2', title: '拍照比例', sub: '3000×2000', desc: '华为/小米旗舰默认照片比例，接近 A4 打印。' },
  { cat: '屏幕与比例', badge: '4:3', title: 'iPad 屏', sub: '2048×1536 / 2360×1640', desc: '平板与阅读器比例，PPT 老式默认也是 4:3(1024×768)。' },
  { cat: '屏幕与比例', badge: '21:9', title: '带鱼屏', sub: '3440×1440', desc: '超宽曲面屏，多任务与电影 2.35:1 无损铺满。' },
  { cat: '屏幕与比例', badge: 'iPhone', title: 'iPhone 主流逻辑分辨率', sub: '390×844 / 430×932', desc: '开发适配基准：iPhone 14/15 为 390×844pt，Pro Max 430×932pt。' },
  { cat: '屏幕与比例', badge: 'Android', title: '安卓常见逻辑分辨率', sub: '360×780 dp', desc: '安卓适配最小基准宽度 360dp，主流高度 780–880dp。' },
  { cat: '屏幕与比例', badge: 'PPT', title: '演示文稿', sub: '16:9 1920×1080 / 4:3 1024×768', desc: '现代投影默认 16:9；老式会议室投影仍是 4:3。' },

  // ── 平台图片规格 ──
  { cat: '平台图片规格', badge: '公众号封面', title: '公众号首图', sub: '900 × 383（2.35:1）', desc: '会话内大图显示比例 2.35:1，次图 200×200 方图，主体居中防裁切。' },
  { cat: '平台图片规格', badge: '公众号正文', title: '正文配图', sub: '宽 1080 px', desc: '推荐宽度 1080，压缩后不失真；长图按 1 张发送上限 1 万px。' },
  { cat: '平台图片规格', badge: '微信头像', title: '微信头像', sub: '≥ 144 × 144', desc: '显示为圆形，四角信息会被裁掉，主体放中间。' },
  { cat: '平台图片规格', badge: '朋友圈', title: '朋友圈配图', sub: '1:1 / 3:4', desc: '九宫格缩略为正方形；竖图 3:4 显示最完整。' },
  { cat: '平台图片规格', badge: '视频号封面', title: '视频号封面', sub: '1128 × 720（16:9）横 / 622 × 828 竖', desc: '横竖两套封面分别上传，文字避开底部遮挡区。' },
  { cat: '平台图片规格', badge: '小红书', title: '小红书笔记图', sub: '3:4 1242 × 1660', desc: '信息流最大 3:4 竖图；头图建议 1:1 方图防裁切。' },
  { cat: '平台图片规格', badge: '抖音封面', title: '抖音作品封面', sub: '9:16 1080 × 1920', desc: '标题安全区在中部，底部约 300px 会被文案遮挡。' },
  { cat: '平台图片规格', badge: '微博头图', title: '微博封面图', sub: '1500 × 600', desc: '个人主页背景，移动端左右各裁约 10%。' },
  { cat: '平台图片规格', badge: 'B站封面', title: 'B 站封面图', sub: '1146 × 717（16:10）', desc: '建议 1146×717，UP 主常用 1920×1080 裁切。' },
  { cat: '平台图片规格', badge: 'favicon', title: '网站图标', sub: '32 × 32 / 180 × 180', desc: '浏览器标签 32px；iOS 主屏添加到桌面用 180px apple-touch-icon。' },
  { cat: '平台图片规格', badge: 'App图标', title: '应用商店图标', sub: 'iOS 1024 / Android 512', desc: 'iOS 上架 1024×1024 无圆角原图；安卓自适应图标前景安全区 66dp。' },
  { cat: '平台图片规格', badge: '电商主图', title: '淘宝/京东主图', sub: '800 × 800 以上', desc: '方图起步 800px 支持放大镜，白底/透明底各一张备用。' },

  // ── 音频规格 ──
  { cat: '音频规格', badge: '电话', title: '语音通话', sub: '8 kHz', desc: '窄带采样，人声可懂度优先。' },
  { cat: '音频规格', badge: 'FM', title: '广播级', sub: '32–44.1 kHz', desc: 'FM 广播与早期多媒体常用采样率。' },
  { cat: '音频规格', badge: 'CD', title: 'CD 音质', sub: '44.1 kHz / 16 bit', desc: '红皮书标准，音乐发行基准采样率。' },
  { cat: '音频规格', badge: '影视', title: '影视音频', sub: '48 kHz / 24 bit', desc: '视频、影视行业统一采样率，剪辑工程默认。' },
  { cat: '音频规格', badge: 'Hi-Res', title: '高解析', sub: '96 kHz / 24 bit', desc: '发烧级录音与母带处理。' },
  { cat: '音频规格', badge: '192kHz', title: '录音室顶级', sub: '192 kHz / 32 bit', desc: '专业录音棚规格，文件巨大，一般用户无感。' },
  { cat: '音频规格', badge: 'MP3', title: 'MP3 高码率', sub: '320 kbps', desc: '有损压缩常用上限，体积友好。' },
  { cat: '音频规格', badge: 'AAC', title: 'AAC 流媒体', sub: '128–320 kbps', desc: 'YouTube/Apple Music 主流有损编码，同码率优于 MP3。' },
  { cat: '音频规格', badge: 'FLAC', title: '无损压缩', sub: '700–1200 kbps', desc: 'FLAC/APE 无损封装，体积约 CD 原轨的 50–70%。' },
  { cat: '音频规格', badge: 'DSD', title: 'SACD 规格', sub: '2.8 MHz 1 bit', desc: 'DSD64 起，SACD 载体，发烧友专用。' },
  { cat: '音频规格', badge: '16bit', title: '动态范围', sub: '约 96 dB', desc: '位深每加 1 bit 动态范围 +6dB；24bit 约 144 dB。' },

  // ── 声音分贝参考（安全距离/危害） ──
  { cat: '声音分贝参考', badge: '20dB', title: '呼吸声', sub: '约 20 分贝', desc: '极安静，接近消声室环境。' },
  { cat: '声音分贝参考', badge: '30dB', title: '耳语', sub: '约 30 分贝', desc: '安静图书馆级别，安全。' },
  { cat: '声音分贝参考', badge: '40dB', title: '安静住宅', sub: '约 40 分贝', desc: '夜间卧室标准，大于 45dB 影响睡眠。' },
  { cat: '声音分贝参考', badge: '60dB', title: '正常交谈', sub: '约 60 分贝', desc: '日常对话，长期无害。' },
  { cat: '声音分贝参考', badge: '75dB', title: '繁忙街道', sub: '约 75 分贝', desc: '城市交通背景噪声，长期暴露开始有压力。' },
  { cat: '声音分贝参考', badge: '85dB', title: '噪声危害起点', sub: '≥ 85 分贝', desc: '长期暴露需防护，职业暴露限值起点（每日 8 小时）。' },
  { cat: '声音分贝参考', badge: '90dB', title: '摩托车/地铁', sub: '约 90 分贝', desc: '连续暴露 2 小时内应限流（NIOSH 标准）。' },
  { cat: '声音分贝参考', badge: '100dB', title: '电钻/演唱会前排', sub: '约 100 分贝', desc: '连续暴露数分钟即有损伤风险。' },
  { cat: '声音分贝参考', badge: '110dB', title: '摇滚现场', sub: '约 110 分贝', desc: '夜店、Livehouse 常见，建议佩戴耳塞。' },
  { cat: '声音分贝参考', badge: '120dB', title: '疼痛阈值', sub: '约 120 分贝', desc: '飞机起飞、鸣笛，即刻防护。' },
  { cat: '声音分贝参考', badge: '140dB', title: '枪声/爆炸', sub: '140+ 分贝', desc: '瞬时痛阈与听力永久损伤风险。' },

  // ── 衣物尺码（国标 GB/T 1335 与常用对照） ──
  { cat: '衣物尺码', badge: '女S', title: '女装 S 码', sub: '155/80A', desc: '胸围 80–84cm、腰围 61–65cm；A 为正常体型代号。' },
  { cat: '衣物尺码', badge: '女M', title: '女装 M 码', sub: '160/84A', desc: '胸围 84–88cm、腰围 66–70cm。' },
  { cat: '衣物尺码', badge: '女L', title: '女装 L 码', sub: '165/88A', desc: '胸围 88–92cm、腰围 71–75cm。' },
  { cat: '衣物尺码', badge: '女XL', title: '女装 XL 码', sub: '170/92A', desc: '胸围 92–96cm、腰围 76–80cm。' },
  { cat: '衣物尺码', badge: '男M', title: '男装 M 码', sub: '165/84A', desc: '胸围 84–88cm；欧码约 48。' },
  { cat: '衣物尺码', badge: '男L', title: '男装 L 码', sub: '170/88A', desc: '胸围 88–92cm；欧码约 50。' },
  { cat: '衣物尺码', badge: '男XL', title: '男装 XL 码', sub: '175/92A', desc: '胸围 92–96cm；欧码约 52。' },
  { cat: '衣物尺码', badge: '男2XL', title: '男装 XXL 码', sub: '180/96A', desc: '胸围 96–100cm；欧码约 54。' },
  { cat: '衣物尺码', badge: '衬衫', title: '男衬衫领围', sub: '38–45', desc: '以领围定码：38=S、39–40=M、41–42=L、43–44=XL、45=XXL。' },
  { cat: '衣物尺码', badge: '鞋码', title: '鞋码换算', sub: '220=34 / 245=39 / 265=43', desc: '国标以毫米数标注(如 245)，欧码≈脚长cm×2-10 向上取双数。' },
  { cat: '衣物尺码', badge: '童100', title: '童装 100 码', sub: '身高 96–104 cm', desc: '童装以身高定码：90/100/110/130/150，约对应 2–12 岁。' },
  { cat: '衣物尺码', badge: '体型', title: '体型代号 Y/A/B/C', sub: '胸腰差分级', desc: 'Y 偏瘦(胸腰差 16–21)、A 正常(11–16)、B 偏肚(7–10)、C 胖(2–6)。' }
];
