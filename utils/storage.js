// 本地缓存服务：统一处理收藏、游戏会话与各工具的本地缓存（历史/配置/模板/草稿）。
// 页面不要直接读写 storage key。
const config = require('../config/app-config');
const FAVORITES_KEY = config.storageKeys.favorites;
const PINNED_KEY = config.storageKeys.pinned;
const UNDERCOVER_KEY = config.storageKeys.undercoverSession;
const TOOL_CACHE_PREFIX = config.storageKeys.toolCachePrefix;
const SEARCH_HISTORY_KEY = 'search_history'; // 搜索历史 key

function getFavorites() {
  try {
    const value = wx.getStorageSync(FAVORITES_KEY);
    return Array.isArray(value) ? value : [];
  } catch (e) {
    console.warn('读取收藏失败', e);
    return [];
  }
}

function isFavorite(toolId) {
  return getFavorites().some(item => item.id === toolId);
}

function toggleFavorite(tool) {
  const favorites = getFavorites();
  const index = favorites.findIndex(item => item.id === tool.id);
  let next;
  let added;
  if (index >= 0) {
    next = favorites.filter(item => item.id !== tool.id);
    added = false;
  } else {
    // 收藏时间记录为毫秒时间戳；首页按收藏时间从新到旧排列。
    next = favorites.concat([{
      id: tool.id,
      favoritedAt: Date.now()
    }]);
    added = true;
  }
  try {
    wx.setStorageSync(FAVORITES_KEY, next);
  } catch (e) {
    console.error('保存收藏失败', e);
    throw e;
  }
  return { added, favorites: next };
}

/* ---------- 首页工具卡片置顶（与收藏独立的另一份有序列表） ---------- */

// 读取置顶列表；每项 { id, pinnedAt }，首页按 pinnedAt 从新到旧排在最前。
function getPins() {
  try {
    const value = wx.getStorageSync(PINNED_KEY);
    return Array.isArray(value) ? value : [];
  } catch (e) {
    console.warn('读取置顶失败', e);
    return [];
  }
}

function isPinned(toolId) {
  return getPins().some(item => item.id === toolId);
}

// 切换置顶：已置顶则取消，未置顶则追加并记录时间戳（越晚置顶越靠前）。
function togglePin(tool) {
  const pins = getPins();
  const index = pins.findIndex(item => item.id === tool.id);
  let next;
  let added;
  if (index >= 0) {
    next = pins.filter(item => item.id !== tool.id);
    added = false;
  } else {
    next = pins.concat([{ id: tool.id, pinnedAt: Date.now() }]);
    added = true;
  }
  try {
    wx.setStorageSync(PINNED_KEY, next);
  } catch (e) {
    console.error('保存置顶失败', e);
    throw e;
  }
  return { added, pins: next };
}

/* ---------- 谁是卧底游戏会话（与收藏隔离的独立持久化） ---------- */

// 读取进行中的游戏会话；无或异常时返回 null，页面据此决定是否需要恢复房间。
function getGameSession() {
  try {
    const value = wx.getStorageSync(UNDERCOVER_KEY);
    // 只认可包含房间码的对象，脏数据一律视为无会话。
    return value && typeof value === 'object' && value.code ? value : null;
  } catch (e) {
    console.warn('读取游戏会话失败', e);
    return null;
  }
}

// 保存游戏会话（房间码、人数、卧底数、成员名单等）。牌组由各端依据房间码本地推导，无需持久化。
function saveGameSession(session) {
  try {
    wx.setStorageSync(UNDERCOVER_KEY, session);
  } catch (e) {
    console.error('保存游戏会话失败', e);
    throw e;
  }
}

// 清除游戏会话：开新局、结束游戏或揭示完成后调用，不影响收藏。
function clearGameSession() {
  try {
    wx.removeStorageSync(UNDERCOVER_KEY);
  } catch (e) {
    console.warn('清除游戏会话失败', e);
  }
}

/* ---------- 通用工具本地缓存（历史/配置/模板/草稿，按工具 id 隔离命名空间） ---------- */

// 读取指定工具的本地缓存；无或异常时返回 null，页面据此决定是否使用默认值。
// 为什么不直接报错：缓存属于体验增强，脏数据只应退回默认态，不打断工具主流程。
function getToolCache(toolId) {
  try {
    const value = wx.getStorageSync(TOOL_CACHE_PREFIX + toolId);
    // 只认对象类型，脏数据（字符串/数组/空值）一律视为无缓存
    return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
  } catch (e) {
    console.warn('读取工具缓存失败', toolId, e);
    return null;
  }
}

// 保存指定工具的本地缓存（整体覆盖写入）；写入失败只告警不抛出，
// 缓存丢失不影响当前会话使用，避免存储异常阻断主流程。
function setToolCache(toolId, data) {
  try {
    wx.setStorageSync(TOOL_CACHE_PREFIX + toolId, data);
  } catch (e) {
    console.warn('保存工具缓存失败', toolId, e);
  }
}

// 清除指定工具的本地缓存：供页面「清空历史」类操作调用，不影响收藏。
function clearToolCache(toolId) {
  try {
    wx.removeStorageSync(TOOL_CACHE_PREFIX + toolId);
  } catch (e) {
    console.warn('清除工具缓存失败', toolId, e);
  }
}

/* ---------- 搜索历史记录（用于动态 Top8） ---------- */

// 获取搜索历史：返回 { keyword: count } 对象
function getSearchHistory() {
  try {
    const value = wx.getStorageSync(SEARCH_HISTORY_KEY);
    return value && typeof value === 'object' ? value : {};
  } catch (e) {
    console.warn('读取搜索历史失败', e);
    return {};
  }
}

// 记录一次搜索：keyword 为搜索词字符串
function recordSearch(keyword) {
  if (!keyword || typeof keyword !== 'string') return;
  const kw = keyword.trim();
  if (!kw) return;
  
  try {
    const history = getSearchHistory();
    history[kw] = (history[kw] || 0) + 1;
    wx.setStorageSync(SEARCH_HISTORY_KEY, history);
  } catch (e) {
    console.warn('保存搜索历史失败', e);
  }
}

// 获取 Top N 常用搜索词：按频率降序，返回数组 ['词1', '词2', ...]
function getTopSearches(n = 8) {
  const history = getSearchHistory();
  const entries = Object.entries(history);
  // 按频率降序排序
  entries.sort((a, b) => b[1] - a[1]);
  // 取前 N 个关键词
  return entries.slice(0, n).map(item => item[0]);
}

// 清空搜索历史
function clearSearchHistory() {
  try {
    wx.removeStorageSync(SEARCH_HISTORY_KEY);
  } catch (e) {
    console.warn('清除搜索历史失败', e);
  }
}

// 复制到剪贴板 + 轻振动反馈 + 页面视觉状态联动。
// text: 要复制的文本；pageCtx: 页面实例（可选，用于驱动按钮反馈）；
// field: 页面 data 中控制按钮文案的字段名（如 'copied'）；ms: 反馈持续毫秒数（默认 1200）。
// value: 可选，写入字段的具体值（用于多按钮场景区分哪个被复制），不传则用布尔 true/false。
function copyAndFlash(text, pageCtx, field, ms, value) {
  if (!text) return;
  wx.setClipboardData({
    data: text,
    success() {
      try { wx.vibrateShort({ type: 'light' }); } catch (e) {}
      if (pageCtx && field) {
        var upd = {}; upd[field] = value !== undefined ? value : true;
        pageCtx.setData(upd);
        setTimeout(function() {
          var rev = {}; rev[field] = value !== undefined ? '' : false;
          pageCtx.setData(rev);
        }, ms || 1200);
      }
    }
  });
}

module.exports = {
  getFavorites, isFavorite, toggleFavorite,
  getPins, isPinned, togglePin,
  getGameSession, saveGameSession, clearGameSession,
  getToolCache, setToolCache, clearToolCache,
  getSearchHistory, recordSearch, getTopSearches, clearSearchHistory,
  copyAndFlash
};
