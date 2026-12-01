// 常用端口对照表页面：搜索 + 分类过滤 + 一键复制端口，数据来自本地 port-ref-data.js。
// 卡片展示 端口号徽章 + 服务名 + 协议 + 说明，复用状态码速查的列表结构。
const tools = require('../../../data/tools');
const storage = require('../../../utils/storage');
const source = require('./port-ref-data');

const TOOL_ID = 'port-ref';
const categories = ['全部'].concat(source.categories);

// 按协议映射徽章色调
function toneOf(proto) {
  if (proto === 'UDP') return 'tone-udp';
  if (proto.indexOf('TCP/UDP') !== -1) return 'tone-both';
  return 'tone-tcp';
}

// 按端口号映射网络动画类型、服务器图标、是否有双向通信/失败
// 参考真实网络交互：请求-响应、双向通信、失败重试等
function animOf(port, service) {
  const s = (service || '').toUpperCase();
  
  // HTTP/HTTPS：单向请求（只有 forward）
  if (port === 80 || port === 8080 || port === 8000 || port === 5000 || port === 9000 || port === 3000) 
    return { type: 'http', serverIcon: '🌍', hasResponse: false, hasFail: false };
  if (port === 443 || port === 8443) 
    return { type: 'https', serverIcon: '🔒', hasResponse: false, hasFail: false };
  
  // SSH/Telnet：交互式会话（双向）
  if (port === 22) 
    return { type: 'ssh', serverIcon: '⌨', hasResponse: true, hasFail: false };
  if (port === 23) 
    return { type: 'telnet', serverIcon: '💻', hasResponse: true, hasFail: false };
  
  // 邮件协议：请求-响应
  if (port === 25 || port === 465 || port === 587) 
    return { type: 'smtp', serverIcon: '✉', hasResponse: true, hasFail: false };
  if (port === 110 || port === 995 || port === 143 || port === 993) 
    return { type: 'mail', serverIcon: '📧', hasResponse: true, hasFail: false };
  
  // DNS：查询-响应（可能失败）
  if (port === 53) 
    return { type: 'dns', serverIcon: '', hasResponse: true, hasFail: true };
  
  // FTP：文件传输（双向）
  if (port === 21 || port === 20) 
    return { type: 'ftp', serverIcon: '📁', hasResponse: true, hasFail: false };
  
  // 数据库：查询-结果（双向）
  if (port === 3306 || port === 5432 || port === 1433 || port === 1521 || port === 27017) 
    return { type: 'db', serverIcon: '🗄', hasResponse: true, hasFail: false };
  
  // 缓存：GET-SET（双向）
  if (port === 6379 || port === 11211) 
    return { type: 'cache', serverIcon: '⚡', hasResponse: true, hasFail: false };
  
  // 搜索引擎：查询-结果
  if (port === 9200 || port === 9300) 
    return { type: 'search', serverIcon: '🔍', hasResponse: true, hasFail: false };
  
  // ZooKeeper：协调服务（双向）
  if (port === 2181) 
    return { type: 'coord', serverIcon: '🔗', hasResponse: true, hasFail: false };
  
  // 远程桌面：持续双向
  if (port === 3389 || port === 5900) 
    return { type: 'rdp', serverIcon: '🖥', hasResponse: true, hasFail: false };
  
  // DHCP：发现-提供-请求-确认（多步）
  if (port === 67 || port === 68) 
    return { type: 'dhcp', serverIcon: '📡', hasResponse: true, hasFail: true };
  
  // NTP：时间同步（双向）
  if (port === 123) 
    return { type: 'ntp', serverIcon: '🕐', hasResponse: true, hasFail: false };
  
  // MQTT：发布-订阅（双向）
  if (port === 1883 || port === 8883) 
    return { type: 'mqtt', serverIcon: '📶', hasResponse: true, hasFail: false };
  
  // Syslog：日志上报（单向）
  if (port === 514) 
    return { type: 'log', serverIcon: '', hasResponse: false, hasFail: false };
  
  // SMB：文件共享（双向）
  if (port === 445 || port === 139) 
    return { type: 'smb', serverIcon: '📂', hasResponse: true, hasFail: false };
  
  // 默认：通用 TCP/UDP
  return { type: 'generic', serverIcon: '', hasResponse: false, hasFail: false };
}

// 把一条端口记录加工成卡片展示模型
function buildCard(item, index) {
  const anim = animOf(item.port, item.service);
  return {
    id: 'port-' + index,
    port: item.port,
    proto: item.proto,
    service: item.service,
    category: item.category,
    desc: item.desc || '',
    tone: toneOf(item.proto),
    animType: anim.type,
    serverIcon: anim.serverIcon,
    hasResponse: anim.hasResponse,
    hasFail: anim.hasFail
  };
}

const cards = source.ports.map(buildCard);

// 分批渲染：首屏只把前 BATCH 张卡片送进渲染层，触底再追加（与 Linux 速查同一范式）。
// 长列表一次性 setData 会明显拖慢首屏与首次滑动，未渲染的数据留在实例上（this._filtered）。
const BATCH = 24;

Page({
  data: {
    categories,
    activeCategory: '全部',
    keyword: '',
    cards: [],
    matchedCount: 0,
    totalCount: cards.length,
    isSticky: false,
    showBackToTop: false,
    scrollTop: 0,
    isFavorite: false
  },

  onLoad() { this._filtered = cards; this._renderCount = BATCH; this.refreshFavorite(); this.filterCards(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this._filtered = null; this._renderCount = BATCH; this.setData({ keyword: '', activeCategory: '全部' }); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },

  // 滚动：搜索栏吸顶状态 + 回顶按钮显隐（仅在状态变化时 setData，规范 2.4）
  onScrollView(e) {
    const scrollTop = e.detail.scrollTop;
    const isSticky = scrollTop > 180;
    const showBackToTop = scrollTop > 200;
    if (isSticky !== this.data.isSticky || showBackToTop !== this.data.showBackToTop) {
      this.setData({ isSticky, showBackToTop });
    }
  },
  scrollToTop() { this.setData({ scrollTop: 0 }); },
  // 下滑到底：追加下一批卡片（已渲染完则不再变更）
  onScrollToLower() {
    const total = this._filtered ? this._filtered.length : 0;
    if (this._renderCount >= total) return;
    this._renderCount = Math.min(this._renderCount + BATCH, total);
    this.applyBatch();
  },

  // 只把「过滤全量」的前 renderCount 条写入 data，其余不进渲染层
  applyBatch() {
    const list = this._filtered || [];
    this.setData({ cards: list.slice(0, this._renderCount), matchedCount: list.length });
  },


  selectCategory(e) { this.setData({ activeCategory: e.currentTarget.dataset.category }, () => this.filterCards()); },
  onSearchInput(e) { this.setData({ keyword: e.detail.value }, () => this.filterCards()); },
  clearSearch() { this.setData({ keyword: '' }, () => this.filterCards()); },

  filterCards() {
    const keyword = (this.data.keyword || '').trim().toLowerCase();
    let result = cards;
    if (this.data.activeCategory !== '全部') result = result.filter(item => item.category === this.data.activeCategory);
    if (keyword) {
      result = result.filter(item => (String(item.port) + ' ' + item.service + ' ' + item.proto + ' ' + item.desc).toLowerCase().indexOf(keyword) !== -1);
    }
    this._filtered = result;
    this._renderCount = BATCH;
    this.applyBatch();
  },

  // 已从首页目录并入「开发速查」，目录中取不到 port-ref 记录时引导收藏入口页
  toggleFavorite() {
    const tool = tools.find(item => item.id === TOOL_ID);
    if (!tool) { wx.showToast({ title: '已并入开发速查，请收藏入口页', icon: 'none' }); return; }
    try {
      const result = storage.toggleFavorite(tool);
      this.setData({ isFavorite: result.added });
      wx.showToast({ title: result.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  }
});
