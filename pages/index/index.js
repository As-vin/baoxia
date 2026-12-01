// 首页：工具目录展示（抽屉式展开/折叠，支持手指实时拖动）。
// 折叠态：顶部区（藏宝侠标题/首页卡片/工具分类）正常展示，「全部工具」以左右翻页（每页 4 个）呈现。
// 展开态：工具面板作为不透明「抽屉层」从当前位置上滑，自底向上覆盖顶部区，顶部区按拖动比例逐渐透明。
// 拖动交互：在卡片区纵向拖动时抽屉 1:1 跟随手指（按住停留）；抬手时若过半程则向上吸顶展开，否则回落折叠。
// 交互：标题行「展开/收起」按钮走 setExpanded 动画吸附；卡片区拖动走 onSheetTouchMove/End。
const tools = require('../../data/tools');
const storage = require('../../utils/storage');
const navigation = require('../../utils/navigation');

// 折叠态每页展示的工具数量（2 列 × 2 行）。
const PAGE_SIZE = 4;
// 屏幕底部系统手势安全区高度（px）：全面屏从底部上划返回/切换时，起手写在该区域，
// 不接管为抽屉拖动，避免误触发。
const BOTTOM_SAFE_ZONE = 44;
// 翻转引导间隔（ms）：新用户未翻过卡片前，每 3 分钟把首页卡片上下轻翻一次（动作与真实翻转同轴同方向）。
const SWAY_INTERVAL = 180000;
// 引导动画时长（ms）：与 wxss 中 heroSway 动画保持一致，播完即撤 class。
const SWAY_MS = 1200;

Page({
  data: {
    categories: tools.categories,
    tools: [],
    visibleTools: [],
    // toolPages：折叠态翻页数据，把当前可见工具按 PAGE_SIZE 切片，一页对应一个 swiper 页面。
    toolPages: [],
    // currentPage：折叠态 swiper 当前页索引，用于同步页码指示点。
    currentPage: 0,
    // dotsActive：页码指示点是否处于按住状态（按住时放大，可左右拖动翻页）。
    dotsActive: false,
    favoriteTools: [],
    activeCategory: 'all',
    keyword: '',
    showFavorites: false,
    activeCategoryIndex: 0,
    // toolsExpanded：抽屉是否处于展开（覆盖顶部区）状态，默认折叠。
    toolsExpanded: false,
    // layoutReady：顶部区高度测量完成前，工具面板以普通文档流排布；测量后切换为 fixed 抽屉层。
    layoutReady: false,
    // dragging：手指拖动中。为 true 时禁用 top/opacity 的 CSS 过渡，让抽屉 1:1 实时跟随手指。
    dragging: false,
    // sheetTop：工具抽屉层的顶边位置（px），折叠=顶部区底部，展开=0，拖动时为实时值。
    // headerOpacity：顶部区透明度，与 sheetTop 成正比（折叠=1 清晰，展开=0 透明，拖动时渐变）。
    sheetTop: 0,
    headerOpacity: 1,
    // showBackTop：展开态列表滚动超过阈值时显示「↑ 顶部」按钮（折叠/拖动中不显示）。
    showBackTop: false,
    // scrollTopValue：驱动 scroll-view 的 scroll-top 属性，实现一键平滑回顶。
    scrollTopValue: 0,
    // listScrollY：scroll-view 内部纵向滚动开关，与 toolsExpanded 解耦——收起后一小段窗口内
    // 仍需保持 scroll-y 开启做回顶复核（惯性未停时程序化 scroll-top 会被忽略），由 _verifyTopZero 收尾关闭。
    listScrollY: false,
    // scrollAnim：控制 scroll-with-animation。折叠归位时临时关闭，让“跳回顶部”瞬时完成，
    // 避免深处的长途动画归位跑一半就切态（那正是内容被顶出视口、收起后一片空白的来源）。
    scrollAnim: true,
    // heroFlipped：首页卡片是否翻转到背面（联系作者）。
    heroFlipped: false,
    // heroTapped：用户是否翻转过卡片；只有从未翻转过（新装首启）才需要翻转引导，翻过一次即永久停止。
    heroTapped: false,
    // heroSway：本次引导动画是否生效（一次性 class，动画播完即撤，保证下次还能触发）。
    heroSway: false,
    // rewardOpen：打赏（收款码）弹窗是否显示。
    rewardOpen: false,
    // searchOpen：展开态底部搜索是否处于输入态；false 时只展示贴底玻璃胶囊。
    searchOpen: false,
    // searchFocus：输入框当前是否拿到焦点（只用于 focus 属性驱动与重推键盘的判定）。
    searchFocus: false,
    // kbHeight：键盘高度（px），由 wx.onKeyboardHeightChange 实时驱动输入条上移。
    kbHeight: 0,
    // searchResults：搜索的全量匹配结果（忽略当前分类，随 keyword 实时更新）。
    searchResults: [],
    // suggestions：常用搜索词（动态 Top8，按使用频率排序）。
    suggestions: [],
    copiedMail: false
  },

  onLoad() {
    // 抽屉几何与手势跟踪（均为实例属性，不参与渲染）。
    this._headerBottom = 0;   // 顶部区底边视口坐标 = 折叠时抽屉顶边
    this._listTop = 0;        // 展开态内部列表的滚动位置，用于「滚到顶才能下拉折叠」
    this._startX = 0;
    this._startY = 0;
    this._startTop = 0;       // 本次拖动开始时抽屉的 top（作为跟随基准）
    this._dragActive = false; // 本次手势是否已进入抽屉拖动（区分点击/左右翻页）
    this._ignoreGesture = false; // 本次手势是否落在底部系统手势区，应整段忽略
    // 获取视口高度用于底部手势安全区判定（优先新 API，兼容旧版回退）。
    try {
      const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      this._winH = info.windowHeight;
    } catch (e) {
      this._winH = 0;
    }
    // 翻转引导标记：翻过一次就写本地缓存，下次启动不再摇摆也不再显示提示角标。
    const prefs = storage.getToolCache('home') || {};
    if (prefs.heroTapped) this.setData({ heroTapped: true });
    // 键盘高度监听：输入条要精确落在键盘上沿，而不是让微信把整页顶起（input 已关 adjust-position）。
    // 高度同一轮输入里只涨不跌（见 applyKb）：候选词栏出现后键盘会变高，部分机型不再补回调，
    // 若跟着回调把高度改小或把抖动当成收键盘归零，输入框就会被键盘吃掉半截。
    this._kbPeak = 0;
    this._onKeyboard = (res) => this.applyKb(res && res.height ? res.height : 0);
    try {
      wx.onKeyboardHeightChange(this._onKeyboard);
    } catch (e) {
      this._onKeyboard = null;   // 不支持时退化为不上浮（仍能搜索，不阻断主流程）
    }
    
    // 加载动态 Top8 常用搜索建议
    this.loadTopSearches();
  },

  onUnload() {
    // 页面销毁：停掉摇摆定时器与键盘监听，避免离开首页后仍回调 setData。
    this.stopSwayGuide();
    if (this._onKeyboard) {
      try { wx.offKeyboardHeightChange(this._onKeyboard); } catch (e) {}
      this._onKeyboard = null;
    }
  },

  onReady() {
    // 首次渲染后顶部区处于完整可见状态，测量其底边坐标作为抽屉几何基准，并解锁 fixed 布局。
    this.measureHeader();
  },

  onShow() {
    // 每次回到首页刷新收藏状态，保证工具页内收藏后首页立即同步。
    // keepPage=true：从工具页返回时保持离开前的折叠页码（如第 3 个工具所在页），不跳回第一页。
    this.refreshDirectory(true);
    // 新用户引导：回到首页时重新启动摇摆节奏（翻过卡后 startSwayGuide 内部会自行短路）。
    this.startSwayGuide();
    // 刷新动态 Top8 常用搜索建议
    this.loadTopSearches();
  },

  onHide() {
    // 应用切后台（如全面屏底部上划）时，若抽屉停在拖动中间态，恢复到稳定态，避免回来卡在半途。
    this._dragActive = false;
    this._ignoreGesture = false;
    if (this.data.dragging) {
      const expanded = this.data.toolsExpanded;
      this.setData({
        dragging: false,
        sheetTop: expanded ? 0 : this._headerBottom,
        headerOpacity: expanded ? 0 : 1
      });
    }
    // 不可见时停摆并收起键盘态，回到首页后重新计时。
    this.stopSwayGuide();
    this._kbPeak = 0;
    if (this.data.searchFocus) this.setData({ searchFocus: false, kbHeight: 0 });
  },

  refreshDirectory(keepPage) {
    const favorites = storage.getFavorites();
    const pins = storage.getPins();
    const favoriteMap = {};
    favorites.forEach(item => { favoriteMap[item.id] = item.favoritedAt; });
    const pinMap = {};
    pins.forEach(item => { pinMap[item.id] = item.pinnedAt; });
    this._pinMap = pinMap; // 供 filterTools / 收藏视图置顶排序复用
    const enabledTools = tools.filter(tool => tool.enabled).map(tool => ({
      ...tool,
      isFavorite: Object.prototype.hasOwnProperty.call(favoriteMap, tool.id),
      isPinned: Object.prototype.hasOwnProperty.call(pinMap, tool.id)
    }));
    // 收藏视图同样置顶优先，其余按收藏时间从新到旧。
    const favoriteTools = this.applyPinOrder(
      enabledTools.filter(tool => tool.isFavorite).sort((a, b) => favoriteMap[b.id] - favoriteMap[a.id])
    );
    this.setData({ tools: enabledTools, favoriteTools }, () => this.filterTools(keepPage));
  },

  // 置顶优先：把已置顶工具排到列表最前（按置顶时间从新到旧），未置顶保持原有（分组）顺序。
  applyPinOrder(list) {
    const pinMap = this._pinMap || {};
    const pinned = list.filter(tool => tool.isPinned)
      .sort((a, b) => (pinMap[b.id] || 0) - (pinMap[a.id] || 0));
    const rest = list.filter(tool => !tool.isPinned);
    return pinned.concat(rest);
  },

  filterTools(keepPage) {
    const keyword = (this.data.keyword || '').trim().toLowerCase();
    let result = this.data.tools;
    if (this.data.activeCategory !== 'all') {
      result = result.filter(tool => tool.categoryId === this.data.activeCategory);
    }
    if (keyword) {
      result = result.filter(tool =>
        (tool.name + ' ' + tool.description + ' ' + (tool.tags || []).join(' '))
          .toLowerCase().includes(keyword)
      );
    }
    this._listTop = 0;
    this.setData({ visibleTools: this.applyPinOrder(result) }, () => this.updatePages(keepPage));
  },

  // 依据当前视图（收藏 / 全部）重建折叠态翻页数据；keepPage=true 时保留当前页（仅钳制到合法范围），
  // 否则回到第一页。收藏视图取 favoriteTools，其余取 visibleTools。
  // 同时重置 _listTop：展开态列表内容重建时 scroll-view 会回到顶部但不一定补发 scroll 事件，
  // 不清零会把旧滚动位置残留到下一次展开，导致到顶下滑折叠判定失效。
  updatePages(keepPage) {
    const source = this.data.showFavorites ? this.data.favoriteTools : this.data.visibleTools;
    const pages = this.buildPages(source);
    this._listTop = 0;
    // 保留页码时把当前页钳制到 [0, 页数-1]，避免数据变化后越界；页数变 0 时归零。
    let cur = 0;
    if (keepPage && pages.length) cur = Math.max(0, Math.min(this.data.currentPage, pages.length - 1));
    this.setData({ toolPages: pages, currentPage: cur });
  },

  // 将工具列表按每页 4 个切片，供折叠态 swiper 翻页；空列表返回空数组以展示空状态。
  buildPages(list) {
    if (!list.length) return [];
    const pages = [];
    for (let i = 0; i < list.length; i += PAGE_SIZE) {
      pages.push(list.slice(i, i + PAGE_SIZE));
    }
    return pages;
  },

  // 加载动态 Top8 常用搜索建议
  loadTopSearches() {
    const top8 = storage.getTopSearches(8);
    this.setData({ suggestions: top8 });
  },

  // swiper 左右翻页回调：记录当前页索引，同步底部页码指示点高亮。
  // 手指滑动、指示点拖动、点指示点跳页三条路径都会派发 bindchange，
  // 因此振动只在这里接入一次即可做到「翻一页振一下」且不会重复。
  onSwiperChange(e) {
    this.setData({ currentPage: e.detail.current });
    // 展开态与 refreshDirectory 复位页码时不振动，避免无翻页动作却反馈。
    if (!this.data.toolsExpanded) this.bump();
  },

  // 轻振动反馈：部分机型不支持 type 参数，回退无参调用；再失败则静默（不影响主流程）。
  bump() {
    try {
      wx.vibrateShort({ type: 'light', fail: () => {
        try { wx.vibrateShort({ fail: () => {} }); } catch (e) {}
      } });
    } catch (e) {}
  },

  // 页码指示点：点击某个点直接跳到该页。
  gotoPage(e) {
    const idx = e.currentTarget.dataset.index;
    if (idx !== this.data.currentPage) this.setData({ currentPage: idx });
  },

  // 页码指示点按住拖动：按下时放大（dotsActive=true），左右拖动每超过阈值切换一页。
  onDotsTouchStart(e) {
    if (this.data.toolPages.length < 2) return;
    this._dotX = e.touches[0].clientX;
    this._dotMoved = false;
    this.setData({ dotsActive: true });
  },
  onDotsTouchMove(e) {
    if (this.data.toolPages.length < 2 || !this.data.dotsActive) return;
    const x = e.touches[0].clientX;
    const dx = x - this._dotX;
    if (Math.abs(dx) < 24) return;              // 未过拖动阈值：不翻页（与点击区分）
    this._dotMoved = true;
    const dir = dx < 0 ? -1 : 1;                // 右拖→下一页，左拖→上一页（符合拖动方向直觉）
    const total = this.data.toolPages.length;
    let np = this.data.currentPage + dir;
    if (np < 0) np = 0; else if (np > total - 1) np = total - 1;
    if (np !== this.data.currentPage) this.setData({ currentPage: np });
    this._dotX = x;                             // 重置基准，支持连续滑过多页
  },
  onDotsTouchEnd() {
    if (!this.data.dotsActive) return;
    this.setData({ dotsActive: false });
  },

  // 测量顶部区底边视口坐标：折叠态抽屉顶边紧贴顶部区下方，展开态顶边升至 0 覆盖顶部区。
  measureHeader() {
    wx.createSelectorQuery().select('#header').boundingClientRect(rect => {
      if (!rect) return;
      this._headerBottom = rect.top + rect.height;
      // 测量完成后才切到 fixed 抽屉层，并让折叠顶边对齐测量值，切换前后位置一致、无跳变。
      if (!this.data.layoutReady) {
        this.setData({ layoutReady: true, sheetTop: this._headerBottom, headerOpacity: 1 });
      }
    }).exec();
  },

  // 展开 / 折叠的统一状态切换入口（按钮使用；手势走拖动吸顶逻辑）。
  setExpanded(next) {
    if (next === this.data.toolsExpanded) return;
    // 递增代号：让上一轮尚未跑完的折叠归位复核立即作废，避免在新状态下误触发回顶。
    const gen = (this._topGen = (this._topGen || 0) + 1);
    this._listTop = 0; // 切换后重置列表滚动位置，保证下次判定从顶部开始
    const applyState = () => this.setData({
      dragging: false,
      toolsExpanded: next,
      // 折叠态没有底部搜索条的立足之地，收起时一并退回初始态（避免回展开时键盘浮层悬空）
      searchOpen: next ? this.data.searchOpen : false,
      searchFocus: next ? this.data.searchFocus : false,
      kbHeight: next ? this.data.kbHeight : 0,
      sheetTop: next ? 0 : this._headerBottom,
      headerOpacity: next ? 0 : 1,
      // 展开即开内部纵向滚动；折叠时 scroll-y 不归这里管，交给归位流程收尾（见 _verifyTopZero）。
      listScrollY: next ? true : this.data.listScrollY,
      scrollAnim: next ? true : this.data.scrollAnim
    });
    // 折叠前归位内部滚动：展开态用户可能已滚动长列表，若带着旧偏移切到内容更短的折叠态，
    // 视口会落在超出内容的空白区（表现为“收起后什么都不显示”）。
    // 旧实现以绑定值 _listTop 为准、且靠带动画的归位，有两个盲区：
    // 1) 内容重建/惯性滑动后绑定值与真实位置脱节，cur=0 时直接跳过归位；
    // 2) scroll-with-animation 打开时，深处的归位是长途动画，setData 回调切态时动画没跑完、偏移停在半途。
    // 现在改为实测真实位置 + 临时关动画瞬时归位 + 有限次复核（_resetTopForCollapse）。
    if (!next) this._resetTopForCollapse(gen, applyState);
    else applyState();
  },

  // 折叠归位：实测 .tools-scroll 的真实 scrollTop（不信任可能脱节的 _listTop）；
  // 未到顶则“关动画 → scroll-top 抬到真实值（制造绑定值变化，视觉不动）→ 写 0 瞬时跳回顶部”，
  // 归位后立即切折叠态不阻塞手感，再交给 _verifyTopZero 复核（惯性滚动期间 scroll-top 会被忽略）。
  _resetTopForCollapse(gen, applyState) {
    wx.createSelectorQuery().select('.tools-scroll').scrollOffset().exec(res => {
      if (gen !== this._topGen) return; // 已被更新的展开/折叠取代
      const top = res && res[0] ? res[0].scrollTop : 0;
      if (top <= 1) {
        this.setData({ listScrollY: false });
        applyState();
        return;
      }
      this.setData({ scrollAnim: false, scrollTopValue: Math.round(top) }, () => {
        this.setData({ scrollTopValue: 0 }, () => {
          applyState();
          this._verifyTopZero(gen, 0);
        });
      });
    });
  },

  // 折叠后的有界复核：惯性未止时程序化 scroll-top 可能被忽略、位置被重新带离，
  // 每隔约 110ms 重读真实位置，未到顶就再“抬 → 写 0”，最多 5 次；到顶或到达上限后收尾（恢复动画、关内部滚动）。
  _verifyTopZero(gen, attempt) {
    if (gen !== this._topGen) return;
    if (attempt >= 5) { this.setData({ scrollAnim: true, listScrollY: false }); return; }
    setTimeout(() => {
      if (gen !== this._topGen) return;
      wx.createSelectorQuery().select('.tools-scroll').scrollOffset().exec(res => {
        const top = res && res[0] ? res[0].scrollTop : 0;
        if (top <= 1) { this.setData({ scrollAnim: true, listScrollY: false }); return; }
        this.setData({ scrollTopValue: Math.round(top) }, () => {
          this.setData({ scrollTopValue: 0 }, () => this._verifyTopZero(gen, attempt + 1));
        });
      });
    }, 110);
  },

  // 标题行「N 项」左侧按钮：手动展开/收起（带动画吸附）。
  toggleToolsExpand() {
    this.setExpanded(!this.data.toolsExpanded);
  },

  // 手势开始：记录起点，重置拖动标志。不立即进入拖动，避免误抢点击/左右翻页。
  onSheetTouchStart(e) {
    const t = e.touches[0];
    this._startX = t.clientX;
    this._startY = t.clientY;
    this._startTop = this.data.sheetTop;
    this._dragActive = false;
    // 起点落在屏幕底部系统手势区（全面屏上划返回/切换）→ 整段忽略，不驱动抽屉。
    this._ignoreGesture = this._winH ? (t.clientY > this._winH - BOTTOM_SAFE_ZONE) : false;
  },

  // 手势拖动：抽屉 1:1 跟随手指。
  // 先判定意图：纵向占主导且幅度足够，且处于可拖场景才进入拖动：
  //   折叠态上滑→展开；展开态列表已滚到顶且下滑→折叠。否则不接管（交给 swiper 翻页 / 列表滚动）。
  // 进入后实时 setData sheetTop（clamp 在 [0, 顶部区底部]），顶部区透明度同步按比例变透明。
  onSheetTouchMove(e) {
    if (this._ignoreGesture) return;   // 底部系统手势：不接管。
    const t = e.touches[0];
    const dy = t.clientY - this._startY;
    const dx = t.clientX - this._startX;
    if (!this._dragActive) {
      // 横向意图或幅度太小：不接管，保留左右翻页与点击。
      if (Math.abs(dy) <= Math.abs(dx) || Math.abs(dy) < 8) return;
      const expanded = this.data.toolsExpanded;
      const canDrag = (!expanded && dy < 0) || (expanded && dy > 0 && this._listTop <= 2);
      if (!canDrag) return;
      this._dragActive = true;
      this._startTop = this.data.sheetTop;
      this.setData({ dragging: true }); // 关闭过渡，后续 top/opacity 实时跟随
    }
    const hb = this._headerBottom;
    let top = this._startTop + dy;      // 上滑 dy<0 → top 变小（抽屉上升）；下滑反之
    if (top < 0) top = 0; else if (top > hb) top = hb;
    this.setData({ sheetTop: top, headerOpacity: hb ? top / hb : 1 });
  },

  // 手势抬起：根据当前 top 是否过半决定吸附目标（过半向上吸顶展开，否则回落折叠）。
  onSheetTouchEnd() {
    if (this._ignoreGesture) { this._ignoreGesture = false; return; }
    this._snapFromDrag();
  },

  // 手势被系统打断（接管）/页面切换时会触发 touchcancel（没有 touchend）。
  // 若不处理，抽屉会停在被拖到的中间位置；这里同样按中点吸附到一个稳定态。
  onSheetTouchCancel() {
    if (this._ignoreGesture) { this._ignoreGesture = false; return; }
    this._snapFromDrag();
  },

  // 拖动结束的统一处理：先关 dragging 恢复过渡，下一帧再写回目标值，保证吸附是平滑动画而非瞬跳。
  _snapFromDrag() {
    if (!this._dragActive) return;      // 未进入拖动：当作点击，不做处理。
    this._dragActive = false;
    const gen = (this._topGen = (this._topGen || 0) + 1);
    const hb = this._headerBottom;
    const target = this.data.sheetTop < hb * 0.5 ? 0 : hb;
    this._listTop = 0;
    const apply = () => this.setData({
      toolsExpanded: target === 0,
      sheetTop: target,
      headerOpacity: target === 0 ? 0 : 1,
      listScrollY: target === 0 ? true : this.data.listScrollY,
      scrollAnim: target === 0 ? true : this.data.scrollAnim
    });
    // 同 setExpanded：拖拽吸合到折叠态时，先实测归位内部滚动再切态，
    // 避免旧偏移把内容更短的折叠层顶出视口（收起后一片空白）。
    this.setData({ dragging: false }, () => {
      if (target === 0) apply();
      else this._resetTopForCollapse(gen, apply);
    });
  },

  // 展开态内部列表滚动位置跟踪：
  // 1) 用于「滚到顶后继续下滑才拖折叠」，避免与正常浏览冲突；
  // 2) 超过阈值时控制「↑ 顶部」按钮显隐（拖动中不显示，避免吸附回顶后按钮闪现残留）。
  onListScroll(e) {
    this._listTop = e.detail.scrollTop;
    if (this.data.dragging) return;
    const show = this.data.toolsExpanded && e.detail.scrollTop > 200;
    if (show !== this.data.showBackTop) {
      this.setData({ showBackTop: show });
    }
  },

  // 一键回顶：需要同时解决两种“点第一下没反应”的场景——
  // 1) scroll-top 只在「绑定值」变化时才触发，而手指滑动不回写绑定值，故需先抬到当前真实值再归零制造变化；
  // 2) 惯性（动量）滚动尚未停止时，scroll-view 会忽略这一次程序化 scroll-top，导致单次点击只“停住”而没回顶。
  // 方案：读真实 scrollTop 驱动重试——已接近顶部就收尾归零；否则先把绑定值抬到真实位置、下一帧写 0 触发动画，
  // 并在惯性未止、尚未到顶时有限次重试，确保“点一下”就能到顶部（含下滑过程中直接点按钮）。
  backToTop() {
    if (!this.data.toolsExpanded) return;
    this.setData({ showBackTop: false });
    this._pumpToTop(0);
  },

  // 强力回顶重试：靠 scrollOffset 读取真实滚动位置判断是否已到底，避免依赖会被惯性覆盖的旧绑定值。
  _pumpToTop(attempt) {
    wx.createSelectorQuery().select('.tools-scroll').scrollOffset().exec(res => {
      const top = res && res[0] ? res[0].scrollTop : 0;
      if (top <= 1 || attempt >= 6) {
        this._listTop = 0;
        this.setData({ scrollTopValue: 0 });
        return;
      }
      // 先把绑定值抬到当前真实位置（与实际齐平，视觉不动），再下一帧归零触发回顶动画；
      // 隔一小段再读一次，若惯性把位置又带离了就重试，直到真正停在顶部。
      this.setData({ scrollTopValue: top });
      setTimeout(() => {
        this.setData({ scrollTopValue: 0 });
        setTimeout(() => this._pumpToTop(attempt + 1), 110);
      }, 20);
    });
  },


  // 关键词统一入口：顶部搜索框与全屏搜索层共用 keyword。
  // filterTools 负责底层抽屉列表（受当前分类约束）过滤，runSearch 负责搜索层的全量结果。
  applyKeyword(keyword) {
    this.setData({ keyword, searchResults: this.runSearch(keyword) }, () => this.filterTools());
    
    // 记录搜索历史（用于动态 Top8）
    if (keyword && typeof keyword === 'string') {
      storage.recordSearch(keyword.trim());
    }
  },

  // 全量搜索：在所有已启用工具中按「名称 + 描述 + 标签」匹配，忽略当前分类筛选（贴近 iOS 设置搜索）。
  runSearch(keyword) {
    const kw = (keyword || '').trim().toLowerCase();
    if (!kw) return [];
    return this.data.tools.filter(tool =>
      (tool.name + ' ' + tool.description + ' ' + (tool.tags || []).join(' '))
        .toLowerCase().includes(kw)
    );
  },

  clearSearch() {
    this.applyKeyword('');
  },

  onSearchInput(e) {
    this.applyKeyword(e.detail.value);
  },

  /* ---------- 首页个性化入口：打赏 / 卡片翻转 / 底部搜索条 ---------- */
  openReward() { this.setData({ rewardOpen: true }); },
  closeReward() { this.setData({ rewardOpen: false }); },

  // hero 卡片点击翻转：正面↔背面（联系作者）；背面「翻转回去」由同一处理实现。
  // 翻转即为「用户已知晓此卡片可翻」的信号：写本地缓存后，摇摆引导与角标永久停止。
  toggleHeroFlip() {
    const next = !this.data.heroFlipped;
    if (next && !this.data.heroTapped) {
      storage.setToolCache('home', { heroTapped: true });
      this.stopSwayGuide();
      this.setData({ heroFlipped: next, heroTapped: true, heroSway: false });
      return;
    }
    this.setData({ heroFlipped: next });
  },

  /* ---------- 翻转引导（仅从未翻转过的用户，翻一次即永久结束） ----------
   * 每 SWAY_INTERVAL 给卡片挂一次 is-swaying class，动画播完立即撤掉，
   * 使同一动画可反复播放；挂在最外层容器上且只做小幅 rotateX，避开与 .hero-inner 翻转 transform 相互覆盖。 */
  startSwayGuide() {
    if (this.data.heroTapped || this._swayTimer) return;
    // 首屏刚渲染完就先翻一下（此时用户还没开始读卡片，动感最容易被注意到）
    this._swayFirst = setTimeout(() => this.swayOnce(), 900);
    this._swayTimer = setInterval(() => this.swayOnce(), SWAY_INTERVAL);
  },
  swayOnce() {
    // 翻到背面时不播（背面本来就无需再教）、正在播时不叠加
    if (this.data.heroTapped || this.data.heroFlipped || this.data.heroSway) return;
    this.setData({ heroSway: true });
    this._swayEnd = setTimeout(() => this.setData({ heroSway: false }), SWAY_MS);
  },
  stopSwayGuide() {
    if (this._swayFirst) { clearTimeout(this._swayFirst); this._swayFirst = 0; }
    if (this._swayEnd) { clearTimeout(this._swayEnd); this._swayEnd = 0; }
    if (this._swayTimer) { clearInterval(this._swayTimer); this._swayTimer = 0; }
    if (this.data.heroSway) this.setData({ heroSway: false });
  },

  copyMail() {
    storage.copyAndFlash('1225574300@qq.com', this, 'copiedMail');
  },

  /* ---------- 底部悬浮搜索条 ----------
   * 两段状态：胶囊（searchOpen=false）↔ 输入层（searchOpen=true）。
   * 上浮距离只由 wx.onKeyboardHeightChange 的键盘高度驱动（input 已关 adjust-position，不让微信顶页），
   * 所以上浮与焦点标记无关，第二遍、第三遍点输入框同样会浮到键盘上方。
   * 取消/返回按钮全部不需要：点空白 / 点 × / 空白区下滑 / 选中结果，四个入口统一走 closeSearch（关键词一起清掉）。 */
  openSearch() {
    // 进入输入态：input 挂载时即 focus，键盘随即弹起；_wantKb 标记「用户想要键盘」，
    // 后续若被 chip 点击 / 列表滑动意外抢走焦点，据此重新推起（见 ensureKeyboard）。
    this._wantKb = true;
    this._kbPeak = 0;
    this.setData({ searchOpen: true, searchFocus: true, kbHeight: 0, searchResults: this.runSearch(this.data.keyword) });
  },

  // 统一收起：点空白 / 点 × / 空白区下滑 / 选中结果，都是「关掉输入框 + 清关键词 + 回全部工具列表」。
  // 输入框随整层卸载而自然失焦（微信小程序里 focus 改 false 不保证能收键盘，卸载是最稳的）。
  closeSearch() {
    this._wantKb = false;
    this._kbPeak = 0;
    this.setData({ searchOpen: false, searchFocus: false, kbHeight: 0, keyword: '', searchResults: [] }, () => this.filterTools());
  },

  // 键盘高度只认「同一轮里的最大值」：两个来源（全局监听 + input 自己的 keyboardheightchange）
  // 谁报得高听谁的，避免候选栏导致的高度变化被后到的旧值刷掉，把输入框埋进键盘里。
  applyKb(h) {
    if (!h || h <= this._kbPeak) return;
    this._kbPeak = h;
    this.setData({ kbHeight: h });
  },
  // input 自带的高度回调：比全局监听更贴合当前这个输入框（候选栏开合都会报）。
  onInputKeyboard(e) {
    const d = (e && e.detail) || {};
    this.applyKb(d.height || 0);
  },

  // 输入框拿到焦点：只把上浮交给 kbHeight 驱动（见行内 style），这里只同步 focus 标记。
  onSearchFocus() { this.setData({ searchFocus: true }); },
  // 系统抢走焦点（例如滚动结果列表）时保持输入层不收起，关键词与结果都在，随时可继续输；
  // 键盘真收下去了才把上浮量归零（同时放开「只涨不跌」锁，下次弹起重新量）。
  onSearchBlur() { this._kbPeak = 0; this.setData({ searchFocus: false, kbHeight: 0 }); },

  // 键盘“应该在却没在”时重推一次焦点：先置 false 再置 true 才能触发 focus 属性变化。
  // 严格限定条：监听可用 + 输入层开着 + 已标记想要键盘 + 当前键盘高度为 0，避免正常输入时闪一下。
  ensureKeyboard() {
    if (!this._onKeyboard || !this.data.searchOpen || !this._wantKb) return;
    if (this.data.kbHeight > 0 || this._kbBusy) return;
    this._kbBusy = true;
    this.setData({ searchFocus: false }, () => {
      setTimeout(() => {
        if (!this.data.searchOpen) { this._kbBusy = false; return; }
        this.setData({ searchFocus: true });
        this._kbBusy = false;
      }, 80);
    });
  },

  // 结果列表滑动会抢焦点：滑动时限流检查，发现键盘掉了就补回来，保持待输入状态。
  onResultsScroll() {
    if (this._scrollKbTimer) return;
    this._scrollKbTimer = setTimeout(() => {
      this._scrollKbTimer = null;
      this.ensureKeyboard();
    }, 220);
  },

  // 搜索框回车：直接打开第一条匹配结果（无结果时不动作）。
  fsConfirmFirst() {
    const first = this.data.searchResults[0];
    if (!first) return;
    this.closeSearch();
    navigation.openTool(first);
  },

  // 空白区下滑手势：整层直接落回胶囊（比连点两下更干脆）。
  onFsTouchStart(e) {
    const t = e.touches[0];
    this._fsX = t.clientX;
    this._fsY = t.clientY;
  },
  onFsTouchEnd(e) {
    const t = (e.changedTouches && e.changedTouches[0]) || null;
    if (!t) return;
    const dy = t.clientY - this._fsY;
    const dx = t.clientX - this._fsX;
    if (dy > 60 && dy > Math.abs(dx)) this.closeSearch();
  },

  // 搜索层结果点击：收起输入层并清词（返回首页时是完整列表），再打开对应工具。
  fsOpenTool(e) {
    const id = e.currentTarget.dataset.id;
    const tool = this.data.tools.find(item => item.id === id);
    if (!tool) return;
    this.closeSearch();
    navigation.openTool(tool);
  },

  // 常用搜索建议：点击 chip 填入并即时搜索，同时把键盘补回（chip 在输入框外，默认会把焦点带走）。
  onSuggestTap(e) {
    this.applyKeyword(e.currentTarget.dataset.kw);
    this.ensureKeyboard();
  },

  // 遮罩 catchtouchmove 挂钩：阻止弹层下页面滚动穿透。
  noop() {},

  selectCategory(e) {
    const category = e.currentTarget.dataset.id;
    const categoryIndex = this.data.categories.findIndex(item => item.id === category);
    this.setData({ activeCategory: category, activeCategoryIndex: categoryIndex, showFavorites: false }, () => this.filterTools());
  },

  toggleFavoritesView() {
    this.setData({ showFavorites: !this.data.showFavorites }, () => this.updatePages());
  },

  openTool(e) {
    const id = e.currentTarget.dataset.id;
    const tool = this.data.tools.find(item => item.id === id);
    navigation.openTool(tool);
  },

  toggleFavorite(e) {
    const id = e.currentTarget.dataset.id;
    const tool = this.data.tools.find(item => item.id === id);
    if (!tool) return;
    try {
      storage.toggleFavorite(tool);
      // refreshDirectory 会重建翻页数据，保证收藏后首页立即同步；keepPage=true 避免点收藏时跳回第一页。
      this.refreshDirectory(true);
      wx.showToast({ title: tool.isFavorite ? '已取消收藏' : '已加入收藏', icon: 'none' });
    } catch (err) {
      wx.showToast({ title: '保存失败，请检查本地存储', icon: 'none' });
    }
  },

  // 卡片置顶：切换该工具是否固定在目录最前；置顶列表与收藏相互独立。
  togglePin(e) {
    const id = e.currentTarget.dataset.id;
    const tool = this.data.tools.find(item => item.id === id);
    if (!tool) return;
    try {
      const result = storage.togglePin(tool);
      this.refreshDirectory(true);
      wx.showToast({ title: result.added ? '已置顶' : '已取消置顶', icon: 'none' });
    } catch (err) {
      wx.showToast({ title: '保存失败，请检查本地存储', icon: 'none' });
    }
  }
});
