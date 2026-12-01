// Linux 语法速查页面：只负责命令检索与展示，数据全部来自本地 linux-data.js。
// 内容取自《Linux速查备忘手册》，并补充「服务器登录与连接」实操步骤，方便直接连上服务器排查问题。
const tools = require('../../../data/tools');
const storage = require('../../../utils/storage');
const source = require('./linux-data');

// 默认命令提示符：普通语法卡片自动加前缀，让命令看起来像真实终端里敲出来的
const DEFAULT_PROMPT = '[root@server ~]# ';

// 分类首位固定为「全部」，与 SQL 工具保持一致的交互
const categories = ['全部'].concat(source.categories);

// 判断一行是否为「可执行命令行」：以常见终端提示符开头的行
// 支持 [root@server ~]# 、$ 、PS C:\> 、sftp> 、续行 > 等形式
const PROMPT_PATTERNS = [/^\[[^\]]*\]\s*[#$]/, /^\w+@[-\w]+[:\s]/, /^\$/, /^PS /, /^sftp>/, /^>/];
function isCommandLine(line) {
  return PROMPT_PATTERNS.some(re => re.test(line));
}

// 去掉行首提示符，只留下真正可执行的命令文本
const STRIP_PROMPT = [/^\[[^\]]*\]\s*[#$]\s*/, /^\$\s*/, /^PS [^>]*>\s*/, /^sftp>\s*/, /^>\s*/];
function stripPrompt(line) {
  let cmd = line.replace(DEFAULT_PROMPT, '');
  STRIP_PROMPT.forEach(re => { cmd = cmd.replace(re, ''); });
  return cmd;
}

// 把一条原始命令加工成卡片展示模型
// 输出：{ id, title, category, desc, lines: [{text, type}], copyText }
//   type: prompt=命令行（绿色） comment=注释行（灰色） echo=终端回显行（浅灰）
//   copyText: 一键复制的纯命令文本，已剔除注释与回显，并去掉行内尾注释
function buildCard(item, index) {
  const raw = item.cmd || item.title;
  // 普通语法卡片自动补默认提示符；卡片自带提示符（多步骤演示）时保持原样
  const withPrompt = line => (item.noPrompt || line.indexOf(' ') === 0 ? '' : DEFAULT_PROMPT) + line;
  const lines = raw.split('\n').map(line => {
    // 行首带空格的行视为上一条命令的续行，不重复打印提示符
    const text = withPrompt(line);
    let type;
    if (line.charAt(0) === '#') { type = 'comment'; }
    else if (isCommandLine(text)) { type = 'prompt'; }
    else { type = 'echo'; }
    return { text: text, type: type };
  });
  // 复制内容：只保留命令行本身，并去掉「命令   # 说明」形式的行内注释
  const copyText = lines
    .filter(line => line.type === 'prompt')
    .map(line => stripPrompt(line.text).replace(/\s{2,}#.*$/, '').replace(/\s+$/, ''))
    .join('\n');

  return {
    id: 'cmd-' + index,
    title: item.title,
    category: item.category,
    desc: item.desc || '',
    lines: lines,
    copyText: copyText
  };
}

// 预加工全量数据，避免每次筛选重复计算
const cards = source.commands.map(buildCard);

// 首屏只渲染前 BATCH 张卡片，下滑到底再追加：
// 263 张卡片（每张含终端窗与横向 scroll-view）一次性 setData 会明显拖慢首屏与首次滑动。
const BATCH = 24;

Page({
  data: {
    categories: categories,
    activeCategory: '全部',
    keyword: '',
    cards: [],
    matchedCount: 0,
    totalCount: cards.length,
    isFavorite: false,
    showBackToTop: false,
    isSticky: false, scrollTop: 0
  },

  onLoad() {
    // 初始化收藏状态并按当前（默认）条件生成列表
    this._filtered = cards;
    this._renderCount = BATCH;
    this.refreshFavorite();
    this.filterCards();
  },

  onShow() {
    // 收藏可能在首页被改动，回到页面时同步一次
    this.refreshFavorite();
  },

  onUnload() {
    // 只清理本次搜索输入与分批状态，收藏等持久化数据不动
    this._filtered = null;
    this._renderCount = BATCH;
    this.setData({ keyword: '', activeCategory: '全部' });
  },

  // 刷新收藏状态
  refreshFavorite() {
    this.setData({ isFavorite: storage.isFavorite('linux') });
  },

  // 页面滚动：搜索栏吸顶状态 + 回到顶部按钮显隐
  onScrollView(e) {
    const scrollTop = e.detail.scrollTop; this._scrollTop = scrollTop;
    const shouldBeSticky = scrollTop > 180;
    const showBackToTop = scrollTop > 200;
    if (shouldBeSticky !== this.data.isSticky || showBackToTop !== this.data.showBackToTop) {
      this.setData({ isSticky: shouldBeSticky, showBackToTop: showBackToTop });
    }
  },

  // 一键回到顶部
  scrollToTop() { this.setData({ scrollTop: this._scrollTop || 0 }, () => this.setData({ scrollTop: 0 })); },

  // 下滑到底：追加下一批卡片（未渲染完才追加，到顶后不再变更）
  onScrollToLower() {
    const total = this._filtered ? this._filtered.length : 0;
    if (this._renderCount >= total) return;
    this._renderCount = Math.min(this._renderCount + BATCH, total);
    this.applyBatch();
  },

  // 把「过滤全量」的前 renderCount 条写入 data，其余留在实例上，避免长列表整体进渲染层
  applyBatch() {
    const list = this._filtered || [];
    this.setData({
      cards: list.slice(0, this._renderCount),
      matchedCount: list.length
    });
  },

  // 切换分类标签
  selectCategory(e) {
    this.setData({ activeCategory: e.currentTarget.dataset.category },
      () => { this.filterCards(); });
  },

  // 搜索输入
  onSearchInput(e) {
    this.setData({ keyword: e.detail.value },
      () => { this.filterCards(); });
  },

  // 清空搜索
  clearSearch() {
    this.setData({ keyword: '' },
      () => { this.filterCards(); });
  },

  // 按分类 + 关键词过滤命令：结果存到实例并重置分批计数，只渲染首屏批次
  filterCards() {
    const keyword = (this.data.keyword || '').trim().toLowerCase();
    let result = cards;

    if (this.data.activeCategory !== '全部') {
      result = result.filter(item => item.category === this.data.activeCategory);
    }

    // 关键词同时命中命令名称、分类、说明和命令行本身
    if (keyword) {
      result = result.filter(item => {
        const text = (item.title + ' ' + item.category + ' ' + item.desc + ' ' + item.copyText).toLowerCase();
        return text.indexOf(keyword) !== -1;
      });
    }

    this._filtered = result;
    this._renderCount = BATCH;
    this.applyBatch();
  },

  // 一键复制命令：从 dataset 取纯命令文本
  copyCommand(e) {
    const command = e.currentTarget.dataset.command;
    if (!command) return;
    wx.setClipboardData({
      data: command,
      success: () => { wx.showToast({ title: '命令已复制', icon: 'success' }); },
      fail: () => { wx.showToast({ title: '复制失败', icon: 'none' }); }
    });
  },

  // 收藏/取消收藏
  toggleFavorite() {
    const tool = tools.find(item => item.id === 'linux');
    if (!tool) {
      wx.showToast({ title: '已并入开发速查，请收藏入口页', icon: 'none' });
      return;
    }
    try {
      const result = storage.toggleFavorite(tool);
      this.setData({ isFavorite: result.added });
      wx.showToast({
        title: result.added ? '已加入收藏' : '已取消收藏',
        icon: 'none'
      });
    } catch (e) {
      wx.showToast({ title: '收藏保存失败', icon: 'none' });
    }
  }
});
