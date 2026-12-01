// 身份证号模拟器的静态数据：省市行政区划代码（6 位地址码）、随机姓名用字库。
// 仅供本工具使用，与页面逻辑解耦。地址码取自常见 GB/T 2260 区县级代码，用于生成“格式合法”
// 的测试身份证号（非真实公民号码，仅项目开发/表单测试占位）。
// 每个省含若干代表性城市；城市 code 即身份证前 6 位。
const REGIONS = [
  { name: '北京', cities: [{ name: '北京市', code: '110101' }] },
  { name: '上海', cities: [{ name: '上海市', code: '310101' }] },
  { name: '天津', cities: [{ name: '天津市', code: '120101' }] },
  { name: '重庆', cities: [{ name: '重庆市', code: '500101' }] },
  {
    name: '广东', cities: [
      { name: '广州市', code: '440103' }, { name: '深圳市', code: '440305' },
      { name: '珠海市', code: '440402' }, { name: '东莞市', code: '441900' },
      { name: '佛山市', code: '440604' }
    ]
  },
  {
    name: '江苏', cities: [
      { name: '南京市', code: '320102' }, { name: '苏州市', code: '320505' },
      { name: '无锡市', code: '320202' }, { name: '常州市', code: '320402' }
    ]
  },
  {
    name: '浙江', cities: [
      { name: '杭州市', code: '330102' }, { name: '宁波市', code: '330203' },
      { name: '温州市', code: '330302' }, { name: '嘉兴市', code: '330402' }
    ]
  },
  {
    name: '山东', cities: [
      { name: '济南市', code: '370102' }, { name: '青岛市', code: '370202' },
      { name: '烟台市', code: '370602' }, { name: '潍坊市', code: '370702' }
    ]
  },
  {
    name: '四川', cities: [
      { name: '成都市', code: '510104' }, { name: '绵阳市', code: '510703' },
      { name: '宜宾市', code: '511502' }
    ]
  },
  {
    name: '湖北', cities: [
      { name: '武汉市', code: '420102' }, { name: '宜昌市', code: '420502' },
      { name: '襄阳市', code: '420602' }
    ]
  },
  {
    name: '湖南', cities: [
      { name: '长沙市', code: '430102' }, { name: '株洲市', code: '430202' },
      { name: '湘潭市', code: '430302' }
    ]
  },
  {
    name: '河南', cities: [
      { name: '郑州市', code: '410102' }, { name: '洛阳市', code: '410302' },
      { name: '南阳市', code: '411302' }
    ]
  },
  {
    name: '河北', cities: [
      { name: '石家庄市', code: '130102' }, { name: '唐山市', code: '130202' },
      { name: '保定市', code: '130602' }
    ]
  },
  {
    name: '山西', cities: [{ name: '太原市', code: '140105' }, { name: '大同市', code: '140202' }]
  },
  {
    name: '陕西', cities: [{ name: '西安市', code: '610102' }, { name: '咸阳市', code: '610402' }]
  },
  {
    name: '安徽', cities: [{ name: '合肥市', code: '340102' }, { name: '芜湖市', code: '340202' }]
  },
  {
    name: '福建', cities: [{ name: '福州市', code: '350102' }, { name: '厦门市', code: '350203' }]
  },
  {
    name: '江西', cities: [{ name: '南昌市', code: '360102' }, { name: '赣州市', code: '360702' }]
  },
  {
    name: '辽宁', cities: [{ name: '沈阳市', code: '210102' }, { name: '大连市', code: '210202' }]
  },
  {
    name: '吉林', cities: [{ name: '长春市', code: '220102' }, { name: '吉林市', code: '220202' }]
  },
  {
    name: '黑龙江', cities: [{ name: '哈尔滨市', code: '230102' }, { name: '大庆市', code: '230602' }]
  },
  {
    name: '广西', cities: [{ name: '南宁市', code: '450102' }, { name: '柳州市', code: '450202' }]
  },
  {
    name: '云南', cities: [{ name: '昆明市', code: '530102' }, { name: '大理市', code: '532901' }]
  },
  {
    name: '贵州', cities: [{ name: '贵阳市', code: '520102' }, { name: '遵义市', code: '520302' }]
  },
  {
    name: '甘肃', cities: [{ name: '兰州市', code: '620102' }]
  },
  {
    name: '内蒙古', cities: [{ name: '呼和浩特市', code: '150102' }, { name: '包头市', code: '150202' }]
  },
  {
    name: '新疆', cities: [{ name: '乌鲁木齐市', code: '650102' }]
  },
  {
    name: '西藏', cities: [{ name: '拉萨市', code: '540102' }]
  },
  {
    name: '海南', cities: [{ name: '海口市', code: '460105' }, { name: '三亚市', code: '460202' }]
  },
  {
    name: '青海', cities: [{ name: '西宁市', code: '630102' }]
  },
  {
    name: '宁夏', cities: [{ name: '银川市', code: '640104' }]
  }
];

// 随机姓名：常见姓氏 + 名字用字（仅用于填充演示姓名，非身份证组成部分）
const SURNAMES = ('赵钱孙李周吴郑王冯陈褚卫蒋沈韩杨朱秦尤许何吕施张孔曹严华金魏陶姜').split('');
const GIVEN = ('伟芳娜敏静丽强磊军洋勇艳杰娟涛明超秀兰霞平刚桂英华玉萍红鹏斌辉欣淼'.split(''));

module.exports = { REGIONS, SURNAMES, GIVEN };
