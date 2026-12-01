// 企业系统整理说明数据：12 大系统（9 大经典 + LIMS/QMS/SaaS）。
// 字段：id / name / fullName / english / category / tagline / summary
//        features[{label, desc}] / tips[] / scenarios[] / oneLiner / color
//        users[]（典型使用角色）/ scale（适合规模）/ period（实施周期）/ related[]（关联系统 id）

module.exports.categories = ['办公管理', '生产制造', '供应链', '客户营销', '数据分析', '质量合规', '平台架构'];

module.exports.systems = [
  // ────────── 办公管理 ──────────
  {
    id: 'oa',
    name: 'OA',
    fullName: '办公自动化',
    english: 'Office Automation System',
    category: '办公管理',
    tagline: '审批 / 文档 / 协同',
    summary: 'OA 是企业数字化的第一块砖，也是员工日常感知最强的系统。',
    features: [
      { label: '流程审批', desc: '请假、报销、用章等流程线上流转' },
      { label: '公文文档', desc: '制度、通知、档案统一管理' },
      { label: '沟通协同', desc: '公告、任务、日程一体化' },
      { label: '移动办公', desc: '手机端随时随地处理工作' }
    ],
    tips: [
      '先梳理优化流程，再固化到系统，别照搬线下做法',
      '审批层级宜少不宜多，层级过多效率骤降',
      '移动端体验决定使用率，选型时重点实测'
    ],
    scenarios: ['请假审批', '报销流程', '用章申请', '会议纪要', '任务协作'],
    users: ['全员', '行政', '人事'],
    scale: '任何规模，10 人小团队到万人集团都适用',
    period: '2 周 ~ 2 个月',
    related: ['erp', 'crm'],
    oneLiner: 'OA 让「跑签字」变成「点屏幕」，流程透明、进度可查、责任到人。',
    color: '#5B9BD5'
  },

  // ────────── 生产制造 ──────────
  {
    id: 'erp',
    name: 'ERP',
    fullName: '企业管理',
    english: 'Enterprise Resource Planning',
    category: '生产制造',
    tagline: '财务 / 生产 / 供应链',
    summary: 'ERP 是企业的中枢神经，把人、财、货、账串成一条线。',
    features: [
      { label: '财务管理', desc: '总账、应收应付、成本核算' },
      { label: '生产管理', desc: '生产计划与执行一体化' },
      { label: '供应链', desc: '采购、销售、库存业务联动' },
      { label: '仓储管理', desc: '出入库与库存实时记账' }
    ],
    tips: [
      'ERP 是一把手工程，高层不下决心很难落地',
      '先固化业务流程再上系统，否则边跑边改代价大',
      '物料、BOM 等基础数据准确，是系统的生命线'
    ],
    scenarios: ['财务月结', '生产排程', '采购下单', '销售出库'],
    users: ['财务', '采购', '生产计划', '管理层'],
    scale: '50 人以上、业务流程基本稳定的企业',
    period: '3 ~ 12 个月',
    related: ['mes', 'wms', 'scm', 'bi', 'oa'],
    oneLiner: '核心价值是「业财一体、数据同源」：业务一发生，财务账自动跟上，全公司只记一本账。',
    color: '#F0B429'
  },
  {
    id: 'mes',
    name: 'MES',
    fullName: '生产执行',
    english: 'Manufacturing Execution System',
    category: '生产制造',
    tagline: '数据采集 / 追溯',
    summary: 'MES 是连接计划层与车间执行层的桥梁。',
    features: [
      { label: '数据采集', desc: '实时采集设备与生产数据' },
      { label: '订单管理', desc: '工单派工与进度跟踪' },
      { label: '资源调度', desc: '人员、设备、物料动态调配' },
      { label: '质量追溯', desc: '全过程记录，问题可回查' }
    ],
    tips: [
      '与 ERP 打通是关键，生产计划才能真正落到车间',
      '条码 / RFID 是数据采集入口，先把物料标识做好',
      '先解决追溯与透明，再谈智能排产与优化'
    ],
    scenarios: ['工单派工', '进度看板', '质量追溯', '设备联动'],
    users: ['车间主管', '工艺员', '生产员工'],
    scale: '离散/流程制造企业，车间 100 人以上价值最明显',
    period: '3 ~ 9 个月',
    related: ['erp', 'scada', 'qms'],
    oneLiner: 'ERP 管「做什么」，MES 管「怎么做」：把计划变成车间里每一条可追踪的执行记录。',
    color: '#E87722'
  },
  {
    id: 'scada',
    name: 'SCADA',
    fullName: '数据采集与监控',
    english: 'Supervisory Control And Data Acquisition',
    category: '生产制造',
    tagline: '监控 / 组态 / 传输',
    summary: 'SCADA 让设备开口说话，生产现场尽在掌握。',
    features: [
      { label: '数据采集', desc: '采集 PLC、传感器等设备数据' },
      { label: '监视控制', desc: '集中监控，远程下发指令' },
      { label: '组态开发', desc: '拖拽式搭建监控画面' },
      { label: '数据传输', desc: '多协议转换，稳定上报' }
    ],
    tips: [
      '协议兼容性是选型第一关，先盘点现有设备清单',
      '报警要分级分类，否则值班员会被告警淹没',
      '数据先采准采全，再谈上层的分析与优化'
    ],
    scenarios: ['设备监控', '远程启停', '报警管理', '趋势分析'],
    users: ['设备/运维', '车间值班', '能源管理'],
    scale: '设备密集型企业（流程工业、园区、公用事业）',
    period: '1 ~ 4 个月（单产线更快）',
    related: ['mes', 'bi'],
    oneLiner: 'SCADA 是车间的「眼睛和手」：看得见设备状态，也能远程操作；MES 依赖它采集底层数据。',
    color: '#2ECC71'
  },

  // ────────── 供应链 ──────────
  {
    id: 'wms',
    name: 'WMS',
    fullName: '仓库管理',
    english: 'Warehouse Management System',
    category: '供应链',
    tagline: '出入库 / 盘点',
    summary: '账实一致，是仓库管理永远的第一底线。',
    features: [
      { label: '入库管理', desc: '收货、质检、上架全流程' },
      { label: '出库管理', desc: '拣货、复核、发运不出错' },
      { label: '库存监控', desc: '库位级实时数据与预警' },
      { label: '盘点报表', desc: '循环盘点与差异分析' }
    ],
    tips: [
      '库位精细到「区—巷—排—位」，找货不再靠经验',
      '先进先出（FIFO）规则要由系统强制控制',
      '与 ERP、运输系统联动，出入库才真正高效'
    ],
    scenarios: ['收货上架', '拣货出库', '循环盘点', '库位优化'],
    users: ['仓管员', '拣货员', '物流主管'],
    scale: 'SKU 数百以上、有独立仓库的团队即可考虑',
    period: '1 ~ 3 个月',
    related: ['erp', 'scm'],
    oneLiner: '规范化仓库上线 WMS 后，库存准确率通常可达 99%+。',
    color: '#9B59B6'
  },
  {
    id: 'scm',
    name: 'SCM',
    fullName: '供应链管理',
    english: 'Supply Chain Management',
    category: '供应链',
    tagline: '计划 / 采购 / 配送',
    summary: '未来的竞争，是企业供应链与供应链之间的竞争。',
    features: [
      { label: '计划', desc: '需求预测与产销协同' },
      { label: '采购', desc: '寻源、下单与供应商协同' },
      { label: '制造', desc: '生产排程与执行协同' },
      { label: '配送与退货', desc: '物流履约与逆向退货' }
    ],
    tips: [
      '计划是龙头，计划不准全链条都跟着乱',
      '在库存成本与缺货风险之间找动态平衡',
      '与核心供应商做数据协同，交付才更稳'
    ],
    scenarios: ['需求计划', '供应商协同', '安全库存', '逆向物流'],
    users: ['采购', '计划', '供应商管理员'],
    scale: '多级供应商、跨工厂协作的中大型链主企业',
    period: '4 ~ 12 个月',
    related: ['erp', 'wms'],
    oneLiner: 'SCM 把「采购—生产—配送」串成一条响应链，让企业对市场变化更快、更稳。',
    color: '#3498DB'
  },

  // ────────── 客户营销 ──────────
  {
    id: 'crm',
    name: 'CRM',
    fullName: '客户关系管理',
    english: 'Customer Relationship Management',
    category: '客户营销',
    tagline: '销售 / 营销 / 服务',
    summary: '把客户资产沉淀在公司，而不是留在销售手里。',
    features: [
      { label: '销售管理', desc: '商机漏斗与跟进记录' },
      { label: '商务管理', desc: '报价、合同、回款全流程' },
      { label: '市场营销', desc: '线索获取、培育与转化' },
      { label: '客户服务', desc: '工单与满意度管理' }
    ],
    tips: [
      '商机分阶段管理，业绩预测才有依据',
      '录入习惯是最大难点，制度 + 激励双管齐下',
      '销售与服务打通，客户体验才不断档'
    ],
    scenarios: ['商机跟进', '报价审批', '客户画像', '售后工单'],
    users: ['销售', '售前', '客服', '市场'],
    scale: '销售驱动型、团队 10 人以上即有明显价值',
    period: '1 ~ 4 个月',
    related: ['erp', 'bi'],
    oneLiner: 'CRM 的核心不是「管客户」，而是让商机可看、过程可控、回款可查，离职交接也不丢客户。',
    color: '#E74C3C'
  },

  // ────────── 数据分析 ──────────
  {
    id: 'plm',
    name: 'PLM',
    fullName: '产品生命周期管理',
    english: 'Product Lifecycle Management',
    category: '数据分析',
    tagline: '图纸 / BOM / 变更',
    summary: '让产品数据只有一个真相来源（Single Source of Truth）。',
    features: [
      { label: '图文档管理', desc: '图纸文档版本受控可查' },
      { label: 'BOM 管理', desc: '设计 BOM 到制造 BOM 转换' },
      { label: '变更管理', desc: '工程变更全流程闭环' },
      { label: '项目协同', desc: '研发任务与进度协同' }
    ],
    tips: [
      'BOM 准确率是 PLM 的生命线，错了全链条跟着错',
      '变更必须闭环：发起—评审—执行—通知缺一不可',
      '与 CAD、ERP 集成，避免数据二次录入出错'
    ],
    scenarios: ['图纸版本管理', 'BOM 转换', '工程变更', '研发协同'],
    users: ['研发', '工艺', '产品项目经理'],
    scale: '有自主研发、产品结构复杂（多 BOM）的制造企业',
    period: '4 ~ 12 个月',
    related: ['erp', 'mes'],
    oneLiner: 'PLM 管产品从概念到退市的全生命周期，确保每个版本、每次变更都有据可查。',
    color: '#E84393'
  },
  {
    id: 'bi',
    name: 'BI',
    fullName: '商业智能系统',
    english: 'Business Intelligence',
    category: '数据分析',
    tagline: '分析 / 挖掘 / 备份',
    summary: 'BI 的终点不是做报表，而是让每个决策有据可依。',
    features: [
      { label: '分析处理', desc: '多维度钻取的在线分析' },
      { label: '数据挖掘', desc: '发现隐藏的模式与规律' },
      { label: '数据备份', desc: '保障数据资产安全' },
      { label: '数据恢复', desc: '故障后快速还原业务' }
    ],
    tips: [
      '先统一指标口径，再谈数据分析，否则各说各话',
      '数据治理是前提，垃圾进垃圾出',
      '别把 BI 做成报表堆，聚焦关键决策场景'
    ],
    scenarios: ['经营看板', '销售分析', '成本分析', '异常预警'],
    users: ['管理层', '经营分析', '业务运营'],
    scale: '已有多业务系统、数据开始沉淀的企业（一般 100 人以上）',
    period: '1 ~ 6 个月（取决于数据治理成熟度）',
    related: ['erp', 'mes', 'crm'],
    oneLiner: 'BI 是企业的「驾驶舱」：ERP、MES、CRM 等系统产生的数据，最终在这里变成老板能看懂的决策依据。',
    color: '#2ECC71'
  },

  // ────────── 质量合规 ──────────
  {
    id: 'lims',
    name: 'LIMS',
    fullName: '实验室信息管理',
    english: 'Laboratory Information Management System',
    category: '质量合规',
    tagline: '检测 / 报告 / 合规',
    summary: 'LIMS 让实验室从「纸质记录」走向「数字化全流程管控」。',
    features: [
      { label: '样品管理', desc: '样品登记、流转、留样全生命周期' },
      { label: '检测管理', desc: '任务分配、数据采集、结果审核' },
      { label: '报告管理', desc: '自动生成检测报告，电子签名' },
      { label: '合规追溯', desc: '满足 ISO 17025、GMP 等法规要求' }
    ],
    tips: [
      '仪器对接是落地关键，先梳理实验室现有设备接口',
      '检测方法标准化是前提，否则系统只是电子表格',
      '审计追踪（Audit Trail）是合规刚需，选型时必须验证'
    ],
    scenarios: ['来料检测', '过程检验', '成品放行', '环境监测'],
    users: ['实验室管理员', '检测员', '质量工程师'],
    scale: '第三方检测/制药/食品/化工等有实验室的企业',
    period: '3 ~ 8 个月',
    related: ['qms', 'mes'],
    oneLiner: 'LIMS 是实验室的「数字大脑」：样品从进来到报告出去，每一步都有记录、可追溯、符合法规。',
    color: '#1ABC9C'
  },
  {
    id: 'qms',
    name: 'QMS',
    fullName: '质量管理系统',
    english: 'Quality Management System',
    category: '质量合规',
    tagline: '体系 / 改进 / 审核',
    summary: 'QMS 把质量管理从「事后检验」升级为「全过程预防」。',
    features: [
      { label: '体系管理', desc: 'ISO 9001 等体系文件与流程管控' },
      { label: '不合格管理', desc: 'NCR 记录、评审、处置闭环' },
      { label: 'CAPA', desc: '纠正与预防措施全流程跟踪' },
      { label: '审核管理', desc: '内审、外审、管理评审计划与执行' }
    ],
    tips: [
      'QMS 不是文档库，核心在于 PDCA 闭环真正跑起来',
      'CAPA 的有效性验证是关键，不能只写措施不跟踪结果',
      '与 MES、LIMS 联动，质量数据才能从源头流入体系'
    ],
    scenarios: ['内审计划', '客户投诉处理', '供应商审核', '管理评审'],
    users: ['质量经理', '体系专员', '各部门负责人'],
    scale: '已通过或正申请 ISO 等体系认证的中制造企业',
    period: '2 ~ 6 个月',
    related: ['lims', 'mes'],
    oneLiner: 'QMS 是质量管理的「骨架」：让体系不再停留在文件柜里，而是变成每天在跑的流程。',
    color: '#8E44AD'
  },

  // ────────── 平台架构 ──────────
  {
    id: 'saas',
    name: 'SaaS',
    fullName: '软件即服务',
    english: 'Software as a Service',
    category: '平台架构',
    tagline: '云端 / 订阅 / 多租户',
    summary: 'SaaS 不是某个系统，而是一种交付模式——上述所有系统都可以 SaaS 化。',
    features: [
      { label: '云端部署', desc: '无需自建服务器，开箱即用' },
      { label: '订阅付费', desc: '按年/按月付费，降低初期投入' },
      { label: '多租户架构', desc: '数据隔离，共享基础设施' },
      { label: '持续更新', desc: '厂商统一升级，用户无感迭代' }
    ],
    tips: [
      '数据安全与合规是选型第一问，确认数据存储位置与加密方式',
      '关注 SLA（服务等级协议），宕机赔偿与数据导出权必须写进合同',
      'SaaS 适合标准化需求，高度定制化场景仍需评估私有化方案'
    ],
    scenarios: ['OA 云化', 'CRM 云端', 'ERP 云部署', 'BI 在线分析'],
    users: ['IT 负责人', '财务（预算）', '业务决策人'],
    scale: '轻资产、快速上线的中小企业尤其受益',
    period: '1 周 ~ 2 个月（开通即用）',
    related: ['oa', 'crm', 'bi'],
    oneLiner: 'SaaS 让企业从「买软件」变成「买服务」：轻资产启动、快速上线、按需扩展。',
    color: '#2C3E50'
  }
];

// 选型思路：按业务诉求指路对应系统（ids 指向 systems.id）
module.exports.guide = [
  { need: '财务与业务只记一本账', ids: ['erp'], note: '先把业财一体化跑通，这是一切数据准确的地基。' },
  { need: '管好人、财、物的日常流程', ids: ['oa', 'erp'], note: '审批/协同用 OA，账务与资源用 ERP，两者打通最省事。' },
  { need: '把车间生产透明、可追溯', ids: ['mes', 'scada'], note: 'SCADA 采底层设备数据，MES 组织工单与追溯，配合落地。' },
  { need: '管好货：仓库与上下游供应', ids: ['wms', 'scm'], note: '仓内精准靠 WMS，跨企业计划与采购协同靠 SCM。' },
  { need: '管好客户与销售过程', ids: ['crm'], note: '商机漏斗、报价回款、售后服务一条龙沉淀客户资产。' },
  { need: '管好产品与研发数据', ids: ['plm'], note: '图纸、BOM、变更的唯一真相来源，向 ERP/MES 输送准确 BOM。' },
  { need: '守住质量与合规底线', ids: ['qms', 'lims'], note: 'QMS 管体系与改进闭环，LIMS 管实验室检测数据与报告合规。' },
  { need: '让决策有据可依', ids: ['bi'], note: '在业务系统数据沉淀后，用 BI 把它变成看得懂的经营看板。' },
  { need: '预算有限、想快速上线', ids: ['saas'], note: '优先选 SaaS 化交付，轻资产起步，标准化需求满足后再谈定制。' }
];
