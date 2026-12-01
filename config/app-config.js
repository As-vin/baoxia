// 全局视觉与布局配置。调整首页列数、间距等时，尽量只改这里。
module.exports = {
  appName: '藏宝侠',
  englishName: 'cangbaoxia',
  layout: {
    toolColumns: 4,       // 首页每行工具数量（当前样式按 4 列设计）
    iconSize: 92,         // 工具图标尺寸，单位 rpx
    gridGap: 22
  },
  colors: {
    primary: '#2E5478',        // 设计令牌里的钢蓝（旧值 #4F46E5 是《开发设计规范》4.1 明令禁用的「AI 紫」）
    background: '#F6F7FB',
    surface: '#FFFFFF',
    text: '#172033',
    muted: '#7B8497',
    border: '#E9ECF3'
  },
  storageKeys: {
    favorites: 'cangbaoxia_favorites_v1',
    // 首页工具卡片置顶：与收藏隔离的另一份有序列表，置顶项排在目录最前。
    pinned: 'cangbaoxia_pinned_v1',
    // 谁是卧底游戏会话：独立 key，与收藏完全隔离，退出/清收藏互不影响。
    undercoverSession: 'cangbaoxia_undercover_session_v1',
    // 工具本地缓存命名空间前缀：历史/配置/模板/草稿统一走 utils/storage.js 的 ToolCache 三件套，
    // 页面不直接拼接该 key，保证工具间缓存隔离、可一键清理。
    toolCachePrefix: 'cangbaoxia_tool_cache_'
  }
};
