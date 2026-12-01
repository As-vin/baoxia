// 中医二十八脉数据：名称 / 特征描述 / 振动模式 / 波形 CSS 类名。
// 振动模式用「v=振动ms, p=暂停ms」序列描述，页面按序执行 wx.vibrateShort。
// 波形类名对应 pulse.wxss 中的 CSS 动画，纯视觉示意，非实测波形。

// 振动档位：heavy=重(约400ms), medium=中(约200ms), light=轻(约100ms)
// 模式语法：每项 [档位, 持续ms] 或 ['pause', ms]；页面依次执行。

module.exports = [
  // ─── 浮沉类 ───
  {
    id: 'fu', name: '浮脉', desc: '轻取即得，重按稍减',
    detail: '脉位表浅，手指轻按即能感到脉搏跳动，重按反而减弱。多见于表证。',
    wave: 'wave-fu',
    pattern: [
      ['light', 120], ['pause', 480],
      ['light', 120], ['pause', 480],
      ['light', 120], ['pause', 480]
    ]
  },
  {
    id: 'chen', name: '沉脉', desc: '轻取不应，重按始得',
    detail: '脉位深沉，轻按感觉不到，重按才能触及。多见于里证。',
    wave: 'wave-chen',
    pattern: [
      ['pause', 300], ['heavy', 200], ['pause', 500],
      ['pause', 300], ['heavy', 200], ['pause', 500]
    ]
  },
  {
    id: 'chi', name: '迟脉', desc: '脉来迟缓，一息不足四至',
    detail: '脉搏缓慢，每分钟少于60次。多见于寒证。',
    wave: 'wave-chi',
    pattern: [
      ['medium', 150], ['pause', 900],
      ['medium', 150], ['pause', 900],
      ['medium', 150]
    ]
  },
  {
    id: 'shu', name: '数脉', desc: '脉来急促，一息五至以上',
    detail: '脉搏快速，每分钟超过90次。多见于热证。',
    wave: 'wave-shu',
    pattern: [
      ['light', 100], ['pause', 300],
      ['light', 100], ['pause', 300],
      ['light', 100], ['pause', 300],
      ['light', 100], ['pause', 300]
    ]
  },

  // ─── 虚实类 ───
  {
    id: 'hua', name: '滑脉', desc: '往来流利，如盘走珠',
    detail: '脉搏圆滑流利，像珠子在盘中滚动。多见于痰饮、食积、实热，也见于孕妇。',
    wave: 'wave-hua',
    pattern: [
      ['medium', 120], ['pause', 480],
      ['medium', 120], ['pause', 480],
      ['medium', 120], ['pause', 480],
      ['medium', 120], ['pause', 480]
    ]
  },
  {
    id: 'se', name: '涩脉', desc: '往来艰涩，如轻刀刮竹',
    detail: '脉搏不流利，有涩滞感，像轻刀刮竹子。多见于气滞血瘀、精伤血少。',
    wave: 'wave-se',
    pattern: [
      ['light', 60], ['pause', 40], ['light', 50], ['pause', 120],
      ['light', 70], ['pause', 30], ['light', 40], ['pause', 150],
      ['light', 55], ['pause', 50], ['light', 45], ['pause', 130]
    ]
  },
  {
    id: 'xu', name: '虚脉', desc: '三部脉举之无力，按之空虚',
    detail: '脉搏软弱无力，轻按重按都感觉不足。多见于虚证。',
    wave: 'wave-xu',
    pattern: [
      ['light', 80], ['pause', 320],
      ['light', 70], ['pause', 350],
      ['light', 75], ['pause', 330]
    ]
  },
  {
    id: 'shi', name: '实脉', desc: '三部脉举按均有力',
    detail: '脉搏充实有力，轻按重按都有力。多见于实证。',
    wave: 'wave-shi',
    pattern: [
      ['heavy', 150], ['pause', 250],
      ['heavy', 150], ['pause', 250],
      ['heavy', 150], ['pause', 250]
    ]
  },

  // ─── 长短类 ───
  {
    id: 'chang', name: '长脉', desc: '首尾端直，超过本位',
    detail: '脉搏搏动范围超过寸关尺三部，向两端延伸。多见于肝阳有余。',
    wave: 'wave-chang',
    pattern: [
      ['medium', 200], ['pause', 400],
      ['medium', 200], ['pause', 400],
      ['medium', 200]
    ]
  },
  {
    id: 'duan', name: '短脉', desc: '首尾俱短，不及本位',
    detail: '脉搏搏动范围短小，不满三部。多见于气虚或气郁。',
    wave: 'wave-duan',
    pattern: [
      ['medium', 80], ['pause', 520],
      ['medium', 80], ['pause', 520],
      ['medium', 80]
    ]
  },

  // ─── 洪微类 ───
  {
    id: 'hong', name: '洪脉', desc: '脉体宽大，来盛去衰',
    detail: '脉搏如波涛汹涌，来时强盛去时减弱。多见于热盛。',
    wave: 'wave-hong',
    pattern: [
      ['heavy', 200], ['pause', 100], ['light', 80], ['pause', 220],
      ['heavy', 200], ['pause', 100], ['light', 80], ['pause', 220]
    ]
  },
  {
    id: 'wei', name: '微脉', desc: '极细极软，若有若无',
    detail: '脉搏极其微弱，几乎感觉不到。多见于阳气衰微。',
    wave: 'wave-wei',
    pattern: [
      ['light', 40], ['pause', 560],
      ['light', 35], ['pause', 580],
      ['light', 38]
    ]
  },

  // ─── 细濡类 ───
  {
    id: 'xi', name: '细脉', desc: '脉细如线，应指明显',
    detail: '脉搏细小如丝线，但清晰可辨。多见于气血两虚、湿证。',
    wave: 'wave-xi',
    pattern: [
      ['light', 70], ['pause', 230],
      ['light', 70], ['pause', 230],
      ['light', 70], ['pause', 230],
      ['light', 70], ['pause', 230]
    ]
  },
  {
    id: 'ru', name: '濡脉', desc: '浮细而软',
    detail: '脉位浮浅，细软无力，像水上浮棉。多见于虚证、湿证。',
    wave: 'wave-ru',
    pattern: [
      ['light', 60], ['pause', 240],
      ['light', 55], ['pause', 250],
      ['light', 58], ['pause', 245]
    ]
  },
  {
    id: 'ruo', name: '弱脉', desc: '沉细无力',
    detail: '脉位深沉，细小无力。多见于气血不足。',
    wave: 'wave-ruo',
    pattern: [
      ['pause', 230], ['light', 70],
      ['pause', 230], ['light', 65],
      ['pause', 230], ['light', 68]
    ]
  },
  {
    id: 'san', name: '散脉', desc: '浮散无根，至数不齐',
    detail: '脉搏浮散，没有根底，节律不齐。多见于元气离散。',
    wave: 'wave-san',
    pattern: [
      ['light', 70], ['pause', 130], ['light', 50], ['pause', 280],
      ['light', 80], ['pause', 110], ['pause', 330],
      ['light', 60], ['pause', 200], ['light', 45]
    ]
  },

  // ─── 弦紧类 ───
  {
    id: 'xian', name: '弦脉', desc: '端直以长，如按琴弦',
    detail: '脉搏挺直有力，像按在琴弦上。多见于肝胆病、疼痛、痰饮。',
    wave: 'wave-xian',
    pattern: [
      ['medium', 120], ['pause', 280],
      ['medium', 120], ['pause', 280],
      ['medium', 120], ['pause', 280],
      ['medium', 120], ['pause', 280]
    ]
  },
  {
    id: 'jin', name: '紧脉', desc: '绷急弹指，如牵绳转索',
    detail: '脉搏紧张有力，像拉紧的绳索。多见于寒证、痛证。',
    wave: 'wave-jin',
    pattern: [
      ['heavy', 100], ['pause', 80], ['heavy', 80], ['pause', 140],
      ['heavy', 100], ['pause', 80], ['heavy', 80], ['pause', 140],
      ['heavy', 100]
    ]
  },
  {
    id: 'huan', name: '缓脉', desc: '一息四至，来去和缓',
    detail: '脉搏不快不慢，从容和缓。正常人脉象，也见于湿证。',
    wave: 'wave-huan',
    pattern: [
      ['medium', 120], ['pause', 280],
      ['medium', 120], ['pause', 280],
      ['medium', 120], ['pause', 280]
    ]
  },

  // ─── 芤革类 ───
  {
    id: 'kou', name: '芤脉', desc: '浮大中空，如按葱管',
    detail: '脉位浮浅，脉体宽大但中间空虚，像按葱管。多见于失血、伤阴。',
    wave: 'wave-kou',
    pattern: [
      ['medium', 80], ['pause', 60], ['heavy', 60], ['pause', 60], ['medium', 80], ['pause', 260],
      ['medium', 80], ['pause', 60], ['heavy', 60], ['pause', 60], ['medium', 80], ['pause', 260]
    ]
  },
  {
    id: 'ge', name: '革脉', desc: '浮而搏指，中空外坚',
    detail: '脉位浮浅，外坚内空，像按鼓皮。多见于亡血、失精。',
    wave: 'wave-ge',
    pattern: [
      ['heavy', 70], ['pause', 50], ['light', 50], ['pause', 50], ['heavy', 70], ['pause', 260],
      ['heavy', 70], ['pause', 50], ['light', 50], ['pause', 50], ['heavy', 70], ['pause', 260]
    ]
  },

  // ─── 牢伏类 ───
  {
    id: 'lao', name: '牢脉', desc: '沉按实大弦长',
    detail: '脉位深沉，实大有力，弦长不移。多见于阴寒内实。',
    wave: 'wave-lao',
    pattern: [
      ['pause', 250], ['heavy', 200], ['pause', 150],
      ['pause', 250], ['heavy', 200], ['pause', 150]
    ]
  },
  {
    id: 'fu2', name: '伏脉', desc: '重按推筋着骨始得',
    detail: '脉位极深，需要重按到骨才能触及。多见于邪闭、厥证、痛极。',
    wave: 'wave-fu2',
    pattern: [
      ['pause', 450], ['heavy', 120],
      ['pause', 450], ['heavy', 120],
      ['pause', 450], ['heavy', 120]
    ]
  },

  // ─── 动促结代疾类 ───
  {
    id: 'dong', name: '动脉', desc: '滑数有力，短如豆粒',
    detail: '脉搏滑数有力，短小如豆粒，多见于关部。多见于疼痛、惊恐。',
    wave: 'wave-dong',
    pattern: [
      ['medium', 90], ['pause', 70], ['medium', 90], ['pause', 280],
      ['medium', 90], ['pause', 70], ['medium', 90], ['pause', 280]
    ]
  },
  {
    id: 'cu', name: '促脉', desc: '数而时止，止无定数',
    detail: '脉搏快速但不时停顿，停顿没有规律。多见于阳盛热实。',
    wave: 'wave-cu',
    pattern: [
      ['light', 80], ['pause', 90],
      ['light', 80], ['pause', 90],
      ['light', 80], ['pause', 90],
      ['pause', 350],
      ['light', 80], ['pause', 90],
      ['light', 80], ['pause', 90],
      ['pause', 300],
      ['light', 80]
    ]
  },
  {
    id: 'jie', name: '结脉', desc: '缓而时止，止无定数',
    detail: '脉搏缓慢但不时停顿，停顿没有规律。多见于阴盛气结。',
    wave: 'wave-jie',
    pattern: [
      ['medium', 120], ['pause', 230],
      ['medium', 120], ['pause', 230],
      ['pause', 400],
      ['medium', 120], ['pause', 230],
      ['medium', 120], ['pause', 230],
      ['pause', 330],
      ['medium', 120]
    ]
  },
  {
    id: 'dai', name: '代脉', desc: '缓而时止，止有定数',
    detail: '脉搏缓慢，有规律地停顿。多见于脏气衰微。',
    wave: 'wave-dai',
    pattern: [
      ['medium', 120], ['pause', 230],
      ['medium', 120], ['pause', 230],
      ['pause', 450],
      ['medium', 120], ['pause', 230],
      ['medium', 120], ['pause', 230],
      ['pause', 450],
      ['medium', 120], ['pause', 230]
    ]
  },
  {
    id: 'ji', name: '疾脉', desc: '脉来急疾，一息七至以上',
    detail: '脉搏极快，每分钟超过120次。多见于阳极阴竭。',
    wave: 'wave-ji',
    pattern: [
      ['light', 60], ['pause', 70],
      ['light', 60], ['pause', 70],
      ['light', 60], ['pause', 70],
      ['light', 60], ['pause', 70],
      ['light', 60], ['pause', 70],
      ['light', 60], ['pause', 70],
      ['light', 60], ['pause', 70],
      ['light', 60]
    ]
  }
];
