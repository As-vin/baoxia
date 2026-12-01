// IP 子网计算器：输入 IPv4 地址 + 子网掩码，按 32 位运算推导网络/广播/可用范围/主机数/CIDR。
// 掩码支持点分十进制或直接前缀长度（如 24）；全部本机计算，不联网。
const storage = require('../../../utils/storage');

const TOOL_ID = 'ip-calc';
const EXAMPLE_IP = '192.168.1.100';
const EXAMPLE_MASK = '255.255.255.0';

// 点分十进制 → 无符号 32 位整数；非法返回 null
function ipToInt(str) {
  const parts = String(str).trim().split('.');
  if (parts.length !== 4) return null;
  let v = 0;
  for (let i = 0; i < 4; i++) {
    if (!/^\d{1,3}$/.test(parts[i])) return null;
    const n = Number(parts[i]);
    if (n < 0 || n > 255) return null;
    v = (v * 256) + n;
  }
  return v >>> 0;
}

// 无符号 32 位整数 → 点分十进制
function intToIp(v) {
  return [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255].join('.');
}

// 前缀长度 → 掩码整数（左补 1 右补 0）
function prefixToMask(p) {
  if (p === 0) return 0;
  return ((~0) << (32 - p)) >>> 0;
}

// 掩码整数 → 前缀长度；非连续掩码返回 -1
function maskToPrefix(m) {
  let p = 0;
  for (let i = 31; i >= 0; i--) {
    if ((m >>> i) & 1) p++;
    else break;
  }
  // 校验低位必须全 0（连续掩码）
  if ((m >>> 0) !== prefixToMask(p)) return -1;
  return p;
}

Page({
  data: {
    isFavorite: false,
    ip: EXAMPLE_IP,
    mask: EXAMPLE_MASK,
    result: null,   // { network, broadcast, maskDot, cidr, wildcard, first, last, total, usable }
    error: '',
    copiedField: ''
  },

  onLoad() { this.refreshFavorite(); this.run(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this.data.ip = ''; this.data.mask = ''; },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  onIp(e) { this.setData({ ip: e.detail.value }); this.run(); },
  onMask(e) { this.setData({ mask: e.detail.value }); this.run(); },

  run() {
    const ipNum = ipToInt(this.data.ip);
    if (ipNum === null) { this.setData({ result: null, error: 'IPv4 地址格式不正确' }); return; }
    // 掩码可写点分十进制，也可写纯数字前缀（如 24）
    let maskNum;
    const rawMask = (this.data.mask || '').trim();
    if (/^\d{1,2}$/.test(rawMask)) {
      const p = Number(rawMask);
      if (p < 0 || p > 32) { this.setData({ result: null, error: '前缀长度需在 0–32 之间' }); return; }
      maskNum = prefixToMask(p);
    } else {
      maskNum = ipToInt(rawMask);
    }
    if (maskNum === null) { this.setData({ result: null, error: '子网掩码格式不正确' }); return; }
    const prefix = maskToPrefix(maskNum);
    if (prefix < 0) { this.setData({ result: null, error: '子网掩码必须为连续位' }); return; }

    const network = (ipNum & maskNum) >>> 0;
    const broadcast = (network | (~maskNum >>> 0)) >>> 0;
    const hostBits = 32 - prefix;
    const total = Math.pow(2, hostBits);   // 该网段地址总数（含网络/广播）
    let usable, first, last;
    if (prefix === 32) { usable = 1; first = network; last = network; }
    else if (prefix === 31) { usable = 2; first = network; last = broadcast; }   // 点对点链路
    else { usable = total - 2; first = network + 1; last = broadcast - 1; }
    const wildcard = (~maskNum) >>> 0;

    this.setData({
      error: '',
      result: {
        network: intToIp(network),
        broadcast: intToIp(broadcast),
        maskDot: intToIp(maskNum),
        cidr: '/' + prefix,
        wildcard: intToIp(wildcard),
        first: intToIp(first),
        last: intToIp(last),
        total: String(total),
        usable: String(usable)
      }
    });
  },

  copyField(e) {
    const text = e.currentTarget.dataset.text || '';
    if (!text) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(text, this, 'copiedField', 1200, text);
  },
  clearAll() { this.setData({ ip: '', mask: '', result: null, error: '' }); },
  loadExample() { this.setData({ ip: EXAMPLE_IP, mask: EXAMPLE_MASK }); this.run(); }
});
