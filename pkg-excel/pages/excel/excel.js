// Excel 解析器：本地解析 Excel 文件（XLSX / XLS / CSV），以卡片形式浏览数据。
// 解析引擎依赖 SheetJS（pkg-excel/utils/xlsx.min.js），需先运行项目根目录下的 setup-excel 脚本下载。
// 本页面位于独立分包 pkg-excel/：861KB 的解析引擎只随本分包按需加载，不占主包 2MB 额度。
// 页面只处理 Excel 解析业务，不把逻辑写进首页或公共组件。

// ====== 依赖引入 ======
const tools = require('../../../data/tools');       // 工具目录（用于收藏功能查找本工具元数据）
const storage = require('../../../utils/storage');  // 收藏读写（统一走 storage.js，不直接操作缓存 key）

// ====== 尝试加载 XLSX 解析引擎 ======
// 使用 try-catch 包裹 require：如果 xlsx.min.js 尚未下载，不会导致页面崩溃，
// 而是在用户点击「选择文件」时给出明确的安装引导提示。
let XLSX = null;
try {
  XLSX = require('../../utils/xlsx.min.js');
} catch (e) {
  console.warn('XLSX 库未安装，Excel 解析器暂不可用。请运行 setup-excel.sh 下载依赖。');
}

// ====== 常量配置 ======
// 支持的 Excel 文件扩展名（小写），用于选择文件后的格式校验
const SUPPORTED_EXTENSIONS = ['xlsx', 'xls', 'csv'];
// 文件大小上限：10MB
const MAX_FILE_SIZE = 10 * 1024 * 1024;
// 卡片列表最大展示条数，超出部分引导用户使用搜索缩小范围
// 原因：小程序 setData 数据量过大会导致性能下降，限制展示条数保证流畅
const MAX_DISPLAY = 2000;
// 每张卡片预览的字段数量上限，超出部分折叠到详情弹窗中展示
const PREVIEW_FIELDS = 5;

// ====== Lucide 图标（base64 SVG data URI，小程序 image 组件支持） ======
// copy 图标：前页完整方形 + 后页 3 条边（标准「复制」语义）
const ICON_COPY = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9IiM4QTkyQTUiIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cmVjdCB3aWR0aD0iMTQiIGhlaWdodD0iMTQiIHg9IjgiIHk9IjgiIHJ4PSIyIiByeT0iMiIvPjxwYXRoIGQ9Ik00IDE2Yy0xLjEgMC0yLS45LTItMlY0YzAtMS4xLjktMiAyLTJoMTBjMS4xIDAgMiAuOSAyIDIiLz48L3N2Zz4=';
// check 图标：对号（复制成功后临时替换，紫色与主色调一致）
const ICON_CHECK = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9IiM0RjQ2RTUiIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIiBzdHJva2UtbGluZWpvaW49InJvdW5kIj48cGF0aCBkPSJNMjAgNiA5IDE3bC01LTUiLz48L3N2Zz4=';

Page({
  data: {
    // ------ 收藏状态 ------
    isFavorite: false,

    // ------ 文件选择状态 ------
    fileName: '',           // 当前选中的文件名
    fileSize: '',           // 格式化的文件大小（如 "1.2 MB"）

    // ------ 解析进度状态 ------
    showProgress: false,    // 是否显示进度区域
    isParsing: false,       // 是否正在解析中（控制「取消」按钮显隐）
    progressPercent: 0,     // 进度百分比 0-100
    stageText: '',          // 当前阶段文案（如 "读取文件"）
    stageSubText: '',       // 阶段补充说明（如 "正在处理：Sheet1"）
    progressLeftText: '',   // 进度条左侧详情
    retryText: '',          // 重试提示文案
    errorMessage: '',       // 错误信息（为空时不展示）

    // ------ 解析结果状态 ------
    showResults: false,     // 是否显示结果区域
    sheets: [],             // 工作表列表 [{ name, rows }]
    allRecords: [],         // 全部解析记录（内部使用，不直接绑定视图）
    filteredRecords: [],    // 经过搜索/筛选后的记录（用于计数展示）
    displayRecords: [],     // 实际渲染的记录（限制条数，保证性能）
    activeSheet: '__all',   // 当前选中的工作表筛选值，'__all' 表示全部
    keyword: '',            // 搜索关键词

    // ------ 详情弹窗状态 ------
    showDetail: false,      // 是否显示详情弹窗
    detailTitle: '',        // 弹窗标题（“工作表名 · 第 N 行”）
    detailFields: [],       // 弹窗内的键值对列表 [{ key, value }]
    copiedKey: '',          // 当前展示对号图标的字段 key（刚复制成功的那个）
    iconCopy: ICON_COPY,    // 默认图标（copy）
    iconCheck: ICON_CHECK,  // 刚复制后展示的图标（check）

    // ------ 内容区滚动状态 ------
    contentScrollTop: 0,    // 内容区滚动位置（用于回到顶部）
    showContentTopBtn: false,   // 是否显示“回到顶部”按钮

    // ------ 常量（模板中需要引用） ------
    MAX_DISPLAY: MAX_DISPLAY
  },

  // ====== 内部状态（不放在 data 中，避免触发视图更新） ======
  _parseToken: 0,           // 解析令牌，每次发起新解析时递增，用于判断是否已取消
  _cancelled: false,         // 当前解析是否已被用户取消
  _searchTimer: null,        // 搜索防抖定时器（避免频繁 setData 导致卡顿）

  // ====== 生命周期 ======

  onLoad() {
    // 页面首次加载：初始化收藏状态
    // 放在 onLoad 而非 onShow，因为收藏状态只在进入时读取一次即可
    this._refreshFavorite();
  },

  onShow() {
    // 每次回到页面时刷新收藏状态
    // 原因：用户可能在工具页内取消收藏，返回首页后再进来需要同步
    this._refreshFavorite();
  },

  onUnload() {
    // 页面销毁时清理临时数据
    // 注意：只清理解析结果等临时状态，不清理收藏（收藏是持久化数据）
    this._cancelled = true;
    this._parseToken++;
    this._clearTempData();
  },

  // ====== 收藏功能 ======

  /**
   * 刷新收藏状态（内部方法）
   * 通过 storage.js 查询当前工具是否已被收藏
   */
  _refreshFavorite() {
    this.setData({ isFavorite: storage.isFavorite('excel') });
  },

  /**
   * 切换收藏状态
   * 调用 storage.js 的统一收藏接口，不直接操作 wx.setStorageSync
   */
  toggleFavorite() {
    const tool = tools.find(function(item) { return item.id === 'excel'; });
    if (!tool) {
      wx.showToast({ title: '工具配置不存在', icon: 'none' });
      return;
    }
    try {
      const result = storage.toggleFavorite(tool);
      this.setData({ isFavorite: result.added });
      wx.showToast({ title: result.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) {
      wx.showToast({ title: '收藏保存失败', icon: 'none' });
    }
  },

  // ====== 文件选择 ======

  /**
   * 选择 Excel 文件
   * 使用 wx.chooseMessageFile 从聊天会话中选择文件
   * （微信小程序不支持直接浏览本地文件系统，需通过会话/消息选择）
   */
  chooseFile() {
    // 前置检查：XLSX 解析引擎是否已安装
    if (!XLSX || typeof XLSX.read !== 'function') {
      wx.showModal({
        title: '解析引擎未安装',
        content: 'Excel 解析器需要 SheetJS 库支持。请在电脑上运行项目根目录下的 setup-excel.ps1 脚本，将 xlsx.min.js 下载到 pkg-excel/utils 目录中。',
        showCancel: false,
        confirmText: '我知道了'
      });
      return;
    }

    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      // 注意：不设置 extension 过滤参数。
      // 原因：部分微信版本中 extension 过滤会导致文件列表显示为空，
      // 即使文件确实存在且格式正确。改为选择文件后再校验扩展名，兼容性更好。
      success: function(res) {
        var file = res.tempFiles[0];
        // 选择后校验文件扩展名
        var ext = file.name.split('.').pop().toLowerCase();
        if (SUPPORTED_EXTENSIONS.indexOf(ext) === -1) {
          wx.showToast({ title: '不支持的文件格式，请选择 xlsx/xls/csv', icon: 'none', duration: 2000 });
          return;
        }
        // 校验文件大小
        if (file.size > MAX_FILE_SIZE) {
          wx.showToast({ title: '文件不能超过 10MB', icon: 'none' });
          return;
        }
        // 校验通过，展示文件信息并开始解析
        this.setData({
          fileName: file.name,
          fileSize: this._formatSize(file.size)
        });
        this._parseFile(file.path);
      }.bind(this),
      // 用户取消选择或选择失败时的处理
      fail: function(err) {
        // err.errMsg 包含 'cancel' 表示用户主动取消，不展示提示
        if (err && err.errMsg && err.errMsg.indexOf('cancel') !== -1) {
          return;
        }
        wx.showToast({ title: '选择文件失败，请重试', icon: 'none' });
      }
    });
  },

  /**
   * 格式化文件大小为可读文案
   * @param {number} bytes 文件字节数
   * @returns {string} 如 "1.2 MB"、"356 KB"
   */
  _formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  },

  // ====== 文件解析核心逻辑 ======

  /**
   * 读取文件为 ArrayBuffer
   * 微信小程序的文件操作通过 FileSystemManager 完成
   * 注意：开发者工具中 chooseMessageFile 返回的是本地 Windows 路径，
   *       FileSystemManager 无法读取，会触发超时。此限制仅影响开发者工具，
   *       真机上 chooseMessageFile 返回的是微信虚拟文件系统路径，可正常读取。
   * @param {string} filePath 临时文件路径
   * @returns {Promise<ArrayBuffer>} 文件二进制内容
   */
  _readFileAsArrayBuffer(filePath) {
    return new Promise(function(resolve, reject) {
      // 超时保护：10 秒内未返回则判定为读取失败
      var timeout = setTimeout(function() {
        reject(new Error('文件读取超时，请重新选择文件再试。'));
      }, 10000);

      console.log('[Excel] 开始读取文件:', filePath);
      var fs = wx.getFileSystemManager();
      fs.readFile({
        filePath: filePath,
        success: function(res) {
          clearTimeout(timeout);
          console.log('[Excel] 文件读取成功, 大小:', res.data.byteLength, 'bytes');
          resolve(res.data);
        },
        fail: function(err) {
          clearTimeout(timeout);
          console.error('[Excel] 文件读取失败:', err);
          reject(new Error('读取文件失败：' + (err.errMsg || '文件可能被占用或损坏')));
        }
      });
    });
  },

  /**
   * 将单元格值规范化为字符串
   * Excel 中可能包含日期、数字、布尔值、对象等多种类型，统一转为字符串展示
   * @param {*} value 原始单元格值
   * @returns {string} 规范化后的字符串
   */
  _normalizeValue(value) {
    if (value === null || value === undefined) return '';
    // 日期对象转为本地化字符串
    if (value instanceof Date) return value.toLocaleString('zh-CN');
    // 对象类型转为 JSON 字符串
    if (typeof value === 'object') {
      try { return JSON.stringify(value); } catch (e) { return String(value); }
    }
    return String(value);
  },

  /**
   * 从单个工作表中提取数据行
   * 第一行非空行作为表头，后续行按表头映射为键值对
   * @param {object} worksheet SheetJS 工作表对象
   * @param {string} sheetName 工作表名称
   * @param {number} token 当前解析令牌，用于检测是否已取消
   * @returns {Array} 解析出的记录数组
   */
  _extractRowsFromSheet(worksheet, sheetName, token) {
    // 将工作表转为二维数组（header:1 表示按行读取，defval 为空字符串默认值）
    var aoa = XLSX.utils.sheet_to_json(worksheet, {
      header: 1,
      defval: '',
      raw: false  // 使用格式化后的值，而非原始值
    });
    if (!aoa.length) return [];

    // 跳过前导空行，找到第一行非空行作为表头
    var headerIndex = 0;
    while (headerIndex < aoa.length && aoa[headerIndex].every(function(x) { return String(x).trim() === ''; })) {
      headerIndex++;
    }
    if (headerIndex >= aoa.length) return [];

    // 构建表头：空表头自动命名为 "字段 N"
    var rawHeaders = aoa[headerIndex];
    var headers = rawHeaders.map(function(h, i) { return String(h || '').trim() || ('字段 ' + (i + 1)); });

    var rows = [];
    // 从表头下一行开始逐行解析
    for (var r = headerIndex + 1; r < aoa.length; r++) {
      // 每次循环检查取消令牌：如果用户已取消或发起了新解析，立即中断
      if (token !== this._parseToken || this._cancelled) return rows;

      var arr = aoa[r] || [];
      var values = {};
      var nonEmpty = false;

      // 将每列的值映射到对应表头
      headers.forEach(function(h, i) {
        var v = this._normalizeValue(arr[i]);
        values[h] = v;
        if (v !== '') nonEmpty = true;
      }.bind(this));

      // 只保留至少有一个非空值的行（跳过完全空行）
      if (nonEmpty) {
        rows.push({ sheet: sheetName, rowNumber: r + 1, values: values });
      }
    }
    return rows;
  },

  /**
   * 解析 Excel 文件主流程
   * 包含：读取文件 → 解析工作簿 → 逐工作表提取数据 → 构建视图数据
   * 支持取消操作和自动重试（最多 3 次）
   * @param {string} filePath 临时文件路径
   * @param {number} attempt 当前重试次数（从 1 开始）
   */
  _parseFile(filePath, attempt) {
    attempt = attempt || 1;
    // 每次发起新解析时递增令牌，使旧的解析任务自动失效
    var token = ++this._parseToken;
    this._cancelled = false;

    // 重置进度和错误状态
    this.setData({
      showProgress: true,
      showResults: false,
      isParsing: true,
      progressPercent: 0,
      stageText: '准备解析',
      stageSubText: '正在初始化解析引擎',
      progressLeftText: '等待开始',
      retryText: attempt > 1 ? ('自动重试第 ' + (attempt - 1) + ' 次') : '',
      errorMessage: ''
    });

    // 使用 Promise 链式调用，方便在每个阶段更新进度
    // 同时通过 token 检查，确保中途取消后不再继续后续步骤
    var self = this;

    this._updateProgress(3, '加载引擎', '正在准备 Excel 解析引擎')
      .then(function() {
        if (self._isCancelled(token)) return null;
        console.log('[Excel] XLSX 库状态:', typeof XLSX, 'read 方法:', typeof (XLSX && XLSX.read));
        return self._readFileAsArrayBuffer(filePath);
      })
      .then(function(buf) {
        if (!buf || self._isCancelled(token)) return null;
        self._updateProgress(35, '读取文件', '正在解析文件结构');
        // 让出主线程一帧，使进度条 UI 有机会刷新
        return new Promise(function(resolve) { setTimeout(function() { resolve(buf); }, 50); });
      })
      .then(function(buf) {
        if (!buf || self._isCancelled(token)) return null;
        self._updateProgress(40, '解析工作簿', '正在识别工作表和表头');

        // 核心解析：使用 SheetJS 读取二进制数据
        var workbook = XLSX.read(buf, { type: 'array', cellDates: true });
        var sheetNames = workbook.SheetNames;
        var sheets = sheetNames.map(function(name) { return { name: name, rows: 0 }; });
        var allRows = [];

        // 逐工作表提取数据
        for (var i = 0; i < sheetNames.length; i++) {
          if (self._isCancelled(token)) break;
          var name = sheetNames[i];
          var ws = workbook.Sheets[name];
          // 更新进度：解析阶段占总进度的 40%-80%
          var pct = 42 + ((i + 1) / sheetNames.length) * 38;
          self._updateProgress(pct, '解析工作表', '正在处理：' + name, (i + 1) + ' / ' + sheetNames.length + ' 个工作表');
          var rows = self._extractRowsFromSheet(ws, name, token);
          sheets[i].rows = rows.length;
          allRows = allRows.concat(rows);
        }

        return { sheets: sheets, allRows: allRows };
      })
      .then(function(result) {
        if (!result || self._isCancelled(token)) return;

        // 检查是否有解析到有效数据
        if (result.allRows.length === 0) {
          self.setData({
            isParsing: false,
            showProgress: false,
            errorMessage: '没有解析到有效数据。请确认第一行包含字段名，并检查工作表是否为空。'
          });
          return;
        }

        // 构建视图数据并展示结果
        self._updateProgress(90, '生成视图', '正在整理 ' + result.allRows.length + ' 条记录');

        // 为每条记录添加唯一 ID 和预览字段，用于卡片展示
        var records = result.allRows.map(function(row, idx) {
          var keys = Object.keys(row.values);
          return {
            _uid: idx,
            sheet: row.sheet,
            rowNumber: row.rowNumber,
            values: row.values,
            // 卡片标题取第一个字段的值
            title: row.values[keys[0]] || ('第 ' + row.rowNumber + ' 行'),
            // 卡片预览字段（最多 PREVIEW_FIELDS 个）
            previewFields: keys.slice(0, PREVIEW_FIELDS).map(function(k) {
              return { key: k, value: row.values[k] };
            }),
            hasMore: keys.length > PREVIEW_FIELDS,
            extraCount: keys.length - PREVIEW_FIELDS
          };
        });

        // 完成后收起上传区和进度区，让结果区域成为主视图
        self.setData({
          allRecords: records,
          sheets: result.sheets,
          showResults: true,
          showProgress: false,
          isParsing: false,
          activeSheet: result.sheets.length > 0 ? result.sheets[0].name : '__all',
          keyword: ''
        });

        // 执行一次初始筛选（展示全部）
        self._applyFilter();
        self._updateProgress(100, '解析完成', '共识别 ' + result.allRows.length + ' 条记录', result.sheets.length + ' 个工作表');

        wx.showToast({ title: '解析完成', icon: 'success' });
      })
      .catch(function(err) {
        // 用户主动取消时不展示错误
        if (self._isCancelled(token)) return;

        // 输出错误到控制台，方便调试
        console.error('Excel 解析失败:', err);

        var msg = err && err.message ? err.message : '未知错误';
        self.setData({ errorMessage: '解析失败：' + msg, isParsing: false });

        // 如果是 XLSX 库加载问题（TypeError），重试无意义，直接停止
        if (err instanceof TypeError || msg.indexOf('XLSX') !== -1) {
          self.setData({ retryText: '解析引擎异常，请检查 xlsx.min.js 是否正确安装' });
          return;
        }

        // 自动重试机制：最多重试 3 次，间隔 1 秒
        // 原因：某些情况下文件读取可能因系统资源不足而失败，重试可提高成功率
        if (attempt < 3) {
          self.setData({ retryText: '1 秒后自动重试...' });
          setTimeout(function() {
            if (!self._cancelled && token === self._parseToken) {
              self._parseFile(filePath, attempt + 1);
            }
          }, 1000);
        } else {
          self.setData({
            isParsing: false,
            retryText: '已达到自动重试上限'
          });
        }
      });
  },

  /**
   * 检查当前解析是否已被取消
   * @param {number} token 发起解析时的令牌
   * @returns {boolean} 是否已取消
   */
  _isCancelled(token) {
    return this._cancelled || token !== this._parseToken;
  },

  /**
   * 更新进度条状态
   * 返回 Promise，以便在 _parseFile 的 Promise 链中顺序执行
   * 利用 setData 的回调确保 UI 已刷新后再继续后续步骤
   * @param {number} percent 进度百分比 0-100
   * @param {string} stage 当前阶段名称
   * @param {string} sub 阶段补充说明
   * @param {string} left 进度条左侧详情文案
   * @returns {Promise}
   */
  _updateProgress(percent, stage, sub, left) {
    var self = this;
    return new Promise(function(resolve) {
      self.setData({
        progressPercent: Math.min(100, Math.max(0, Math.round(percent))),
        stageText: stage,
        stageSubText: sub || '',
        progressLeftText: left || ''
      }, function() {
        // 让出主线程一帧，确保进度条 UI 刷新完成后再继续
        setTimeout(resolve, 30);
      });
    });
  },

  /**
   * 取消当前解析
   * 通过递增令牌和设置取消标志，让解析流程在下一个检查点自动中断
   */
  cancelParse() {
    this._cancelled = true;
    this._parseToken++;
    this._clearTempData();
  },

  /**
   * 清空所有数据，恢复到初始状态
   * 同时取消正在进行的解析任务
   */
  clearAll() {
    this._cancelled = true;
    this._parseToken++;
    this._clearTempData();
  },

  /**
   * 清理临时数据（内部方法）
   * 将页面状态重置为初始值，不影响收藏等持久化数据
   */
  _clearTempData() {
    this.setData({
      fileName: '',
      fileSize: '',
      showProgress: false,
      showResults: false,
      isParsing: false,
      progressPercent: 0,
      stageText: '',
      stageSubText: '',
      progressLeftText: '',
      retryText: '',
      errorMessage: '',
      sheets: [],
      allRecords: [],
      filteredRecords: [],
      displayRecords: [],
      activeSheet: '__all',
      keyword: '',
      showDetail: false,
      detailTitle: '',
      detailFields: [],
      contentScrollTop: 0,
      showContentTopBtn: false
    });
  },

  // ====== 搜索与筛选 ======

  /**
   * 搜索输入事件处理（带 300ms 防抖）
   * 防抖原因：用户快速输入时不需要每次都执行筛选，减少 setData 调用次数
   */
  onSearchInput(e) {
    var self = this;
    this.setData({ keyword: e.detail.value });
    // 清除上一次的防抖定时器
    if (this._searchTimer) clearTimeout(this._searchTimer);
    this._searchTimer = setTimeout(function() {
      self._applyFilter();
    }, 300);
  },

  /**
   * 清空搜索关键词
   */
  clearSearch() {
    this.setData({ keyword: '' }, function() {
      this._applyFilter();
    }.bind(this));
  },

  /**
   * 切换工作表筛选
   * @param {object} e 事件对象，包含 data-sheet 属性
   */
  selectSheet(e) {
    this.setData({ activeSheet: e.currentTarget.dataset.sheet }, function() {
      this._applyFilter();
    }.bind(this));
  },

  /**
   * 执行筛选逻辑（内部方法）
   * 根据当前搜索关键词和工作表筛选，更新 filteredRecords 和 displayRecords
   * 筛选规则：关键词匹配所有字段名和字段值（不区分大小写）
   */
  _applyFilter() {
    var keyword = (this.data.keyword || '').trim().toLowerCase();
    var activeSheet = this.data.activeSheet;

    // 第一步：按工作表和关键词过滤
    var filtered = this.data.allRecords.filter(function(record) {
      // 工作表筛选
      if (activeSheet !== '__all' && record.sheet !== activeSheet) return false;
      // 关键词搜索：遍历所有字段，只要有一个字段的 key 或 value 包含关键词即匹配
      if (keyword) {
        return Object.keys(record.values).some(function(key) {
          return (key + ' ' + record.values[key]).toLowerCase().indexOf(keyword) !== -1;
        });
      }
      return true;
    });

    // 第二步：限制展示条数，保证性能
    var display = filtered.slice(0, MAX_DISPLAY);

    this.setData({
      filteredRecords: filtered,
      displayRecords: display
    });
  },

  // ====== 详情弹窗 ======

  /**
   * 打开详情弹窗
   * 展示被点击卡片对应行的全部字段键值对
   * @param {object} e 事件对象，包含 data-index（记录在 filteredRecords 中的索引）
   */
  openDetail(e) {
    var index = e.currentTarget.dataset.index;
    var record = this.data.filteredRecords[index];
    if (!record) return;

    // 将对象的键值对转为数组格式，供模板 wx:for 渲染
    var fields = Object.keys(record.values).map(function(key) {
      return { key: key, value: record.values[key] };
    });

    this.setData({
      showDetail: true,
      detailTitle: record.sheet + ' · 第 ' + record.rowNumber + ' 行',
      detailFields: fields,
      copiedKey: ''
    });
  },

  /**
   * 关闭详情弹窗：同时重置“刚复制”状态，下次打开时所有图标恢复为 copy
   */
  closeDetail() {
    this.setData({ showDetail: false, copiedKey: '' });
  },

  /**
   * 内容区滚动事件：判断是否显示“回到顶部”按钮
   */
  onContentScroll(e) {
    var scrollTop = e.detail.scrollTop || 0;
    var showBtn = scrollTop > 200;
    if (showBtn !== this.data.showContentTopBtn) {
      this.setData({ showContentTopBtn: showBtn });
    }
  },

  /**
   * 内容区回到顶部
   */
  scrollContentToTop() {
    this.setData({ contentScrollTop: -1 });
    var self = this;
    setTimeout(function() {
      self.setData({ contentScrollTop: 0, showContentTopBtn: false });
    }, 50);
  },

  /**
   * 空操作：用于 catchtap/catchtouchmove 阻止事件冒泡
   * 弹窗内部点击不应触发弹窗外的关闭逻辑
   */
  noop() {},

  // ====== 复制功能 ======

  /**
   * 复制详情弹窗中某个字段的值到剪贴板
   * 成功后将当前字段的图标切换为对号（上一个自动恢复），同时取消默认 toast
   * @param {object} e 事件对象，包含 data-key（字段名）和 data-value（字段值）
   */
  copyField(e) {
    var ds = e.currentTarget.dataset;
    var key = ds.key;
    var value = ds.value;
    if (!value) {
      wx.showToast({ title: '字段值为空', icon: 'none' });
      return;
    }
    var self = this;
    wx.setClipboardData({
      data: String(value),
      success: function() {
        // 仅当前刚复制的字段展示对号，其他字段自动恢复 copy 图标
        self.setData({ copiedKey: key });
      }
    });
  }
});
