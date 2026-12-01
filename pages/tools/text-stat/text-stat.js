// 文本统计工具：统计字符数、行数、词数，以及中/英/数字/空格/符号分布。
// 「字数」按中英文混合规则：每个中日韩字符计 1，连续英文/数字按词计 1。含空格开关控制字符口径。
const storage = require('../../../utils/storage');
const canvasNode = require('../../../utils/canvas-node');

const TOOL_ID = 'text-stat';
const NL = String.fromCharCode(10);
const EXAMPLE = '藏宝侠 CangBaoXia 是一个工具集。\nSecond line with 123 numbers.';

function pad(n) { return n < 10 ? '0' + n : '' + n; }
function stampNow() { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }

// 文件大小展示：1024 进制，保留 1 位小数（整 KB 不带小数）
function sizeText(bytes) {
  const b = Number(bytes) || 0;
  if (b < 1024) return b + ' B';
  if (b < 1024 * 1024) { const k = b / 1024; return (k >= 10 ? Math.round(k) : k.toFixed(1)) + ' KB'; }
  const m = b / 1024 / 1024;
  return (m >= 10 ? Math.round(m) : m.toFixed(1)) + ' MB';
}

function analyze(text, includeSpace) {
  const src = text || '';
  let cjk = 0, latin = 0, digit = 0, space = 0, punct = 0;
  let latinWord = 0;   // 英文词段计数
  let inLatin = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    const code = src.charCodeAt(i);
    if (code === 32 || code === 9 || ch === '\n' || ch === '\r') { space++; }
    else if (code >= 0x4e00 && code <= 0x9fff) { cjk++; }  // 常用汉字区
    else if (/[0-9]/.test(ch)) { digit++; if (inLatin) { inLatin = false; } }
    else if (/[A-Za-z]/.test(ch)) { latin++; if (!inLatin) { latinWord++; inLatin = true; } }
    else { punct++; inLatin = false; }
  }
  const totalChars = includeSpace ? src.length : src.replace(/\s/g, '').length;
  const lines = src.length ? src.split('\n').length : 0;
  const nonEmptyLines = src ? src.split('\n').filter(l => l.trim()).length : 0;
  // 各类字符占「非空格总字符」的比例，用于分布条宽度（最大项归一化为满条，视觉更直观）
  const maxCat = Math.max(cjk, latin, digit, punct, space, 1);
  const pct = n => Math.round((n / maxCat) * 100);
  return {
    totalChars, lines, nonEmptyLines,
    words: cjk + latinWord,       // 混合词数
    cjk, latin, digit, space, punct,
    barCjk: pct(cjk), barLatin: pct(latin), barDigit: pct(digit), barPunct: pct(punct), barSpace: pct(space)
  };
}

Page({
  data: {
    isFavorite: false,
    input: EXAMPLE,
    includeSpace: true,
    stat: null,
    srcType: 'manual',   // manual=手动输入 / file=微信文件
    srcName: '',         // 文件名称
    srcSize: '',
    copied: false          // 文件大小文案
  },

  onLoad() { this.refreshFavorite(); this.run(); },
  onShow() { this.refreshFavorite(); },
  onUnload() { this.data.input = ''; this.data.stat = null; },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  // 只要用户在输入框里改过内容，来源就不再是那个文件，避免图片上挂着不相干的文件名
  onInput(e) { this.setData({ input: e.detail.value, srcType: 'manual', srcName: '', srcSize: '' }); this.run(); },
  toggleSpace() { this.setData({ includeSpace: !this.data.includeSpace }); this.run(); },

  run() { this.setData({ stat: analyze(this.data.input, this.data.includeSpace) }); },

  clearAll() { this.setData({ input: '', srcType: 'manual', srcName: '', srcSize: '', stat: analyze('', this.data.includeSpace) }); },
  loadExample() { this.setData({ input: EXAMPLE, srcType: 'manual', srcName: '', srcSize: '' }); this.run(); },

  // 数据来源一行文案：结果区、复制摘要、保存图片共用
  sourceLine() {
    if (this.data.srcType === 'file') {
      return '来源：微信文件 · ' + this.data.srcName + (this.data.srcSize ? '（' + this.data.srcSize + '）' : '');
    }
    return '来源：手动输入文本';
  },

  // 从微信会话选择文本文件，utf-8 读入后填入统计输入框
  chooseFile() {
    wx.chooseMessageFile({
      count: 1,
      type: 'file', // 与 Excel 一致：文件列表横向单选（默认 all 会进相册九宫格）
      // 不传 extension：部分机型传了反而选不到文件，改为选完后按后缀校验
      success: (res) => {
        const file = res.tempFiles && res.tempFiles[0];
        if (!file) return;
        if (!/\.(txt|md|csv|log|json|xml|html?|js|ts|py|java|c|cpp)$/i.test(file.path)) {
          wx.showToast({ title: '请选择文本类文件（.txt/.md 等）', icon: 'none' });
          return;
        }
        if (file.size > 10 * 1024 * 1024) { wx.showToast({ title: '文件超过 10MB', icon: 'none' }); return; }
        wx.getFileSystemManager().readFile({
          filePath: file.path,
          encoding: 'utf-8',
          success: (r) => {
            this.setData({
              input: r.data || '',
              stat: analyze(r.data || '', this.data.includeSpace),
              srcType: 'file',
              srcName: file.name || '',
              srcSize: sizeText(file.size)
            });
            wx.showToast({ title: '已读入 ' + file.name, icon: 'none' });
          },
          fail: () => { wx.showToast({ title: '文件读取失败', icon: 'none' }); }
        });
      }
    });
  },

  // 结果复制：一份可直接贴进聊天/文档的纯文本摘要
  copyStat() {
    const s = this.data.stat;
    if (!s || !this.data.input) { wx.showToast({ title: '先输入要统计的文本', icon: 'none' }); return; }
    const text = [this.sourceLine(), '字数 ' + s.words, '字符 ' + s.totalChars + (this.data.includeSpace ? '（含空格）' : '（不含空格）'), '行数 ' + s.lines, '非空行 ' + s.nonEmptyLines,
      '———字符分布———', '中文 ' + s.cjk, '英文 ' + s.latin, '数字 ' + s.digit, '符号 ' + s.punct, '空格 ' + s.space].join(NL);
    storage.copyAndFlash(text, this, 'copied');
  },

  // 统计结果画成图片：离屏 canvas 2d 排版，字号固定、不需要折行；来源与文件名作为标题下第二行
  saveImage() {
    const s = this.data.stat;
    if (!s || !this.data.input) { wx.showToast({ title: '先输入要统计的文本', icon: 'none' }); return; }
    const source = this.sourceLine();
    // 先重试几次再报错：首屏还没渲染完时真机偶发查不到 2d 节点，直接报「画布未就绪」是误报
    canvasNode.queryNode2d(this, '#statCanvas', (canvas) => {
      if (!canvas) { wx.showToast({ title: '画布未就绪，请退出本页重进后再试', icon: 'none' }); return; }
      const dpr = (wx.getSystemInfoSync().pixelRatio) || 2;
      const W = 690, PAD = 48, H = 744, CELL = (W - PAD * 2) / 2 - 16;
      const ctx = canvas.getContext('2d');
      canvas.width = W * dpr; canvas.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
      ctx.textBaseline = 'top';
      ctx.font = 'bold 34px sans-serif'; ctx.fillStyle = '#242A3C';
      ctx.fillText('文本统计', PAD, 44);
      ctx.font = '20px sans-serif'; ctx.fillStyle = '#98A0AE'; ctx.textAlign = 'right';
      ctx.fillText(stampNow(), W - PAD, 56);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#57606F';
      ctx.fillText('口径：' + (this.data.includeSpace ? '字符数含空格' : '字符数不含空格') + '，汉字按字计、英文按词计', PAD, 98);
      // 来源行：文件名可能很长，按可用宽度截断，不压到下方指标格
      const maxW = W - PAD * 2;
      ctx.font = '20px sans-serif';
      let srcText = source;
      if (ctx.measureText(srcText).width > maxW) {
        while (srcText.length > 1 && ctx.measureText(srcText + '…').width > maxW) srcText = srcText.slice(0, -1);
        srcText += '…';
      }
      ctx.fillStyle = '#2E5478';
      ctx.fillText(srcText, PAD, 128);
      const cells = [['字数', s.words], ['字符数', s.totalChars], ['行数', s.lines], ['非空行', s.nonEmptyLines]];
      cells.forEach((c, i) => {
        const x = PAD + (i % 2) * (CELL + 16), y = 156 + Math.floor(i / 2) * 116;
        ctx.fillStyle = '#F4F5F7'; ctx.fillRect(x, y, CELL, 100);
        ctx.font = 'bold 44px sans-serif'; ctx.fillStyle = '#2E5478';
        ctx.fillText(String(c[1]), x + 20, y + 20);
        ctx.font = '20px sans-serif'; ctx.fillStyle = '#79818F';
        ctx.fillText(c[0], x + 20, y + 72);
      });
      ctx.strokeStyle = '#E7EAEF'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(PAD, 382.5); ctx.lineTo(W - PAD, 382.5); ctx.stroke();
      const dist = [['中文', s.cjk, s.barCjk], ['英文', s.latin, s.barLatin], ['数字', s.digit, s.barDigit], ['符号', s.punct, s.barPunct], ['空格', s.space, s.barSpace]];
      const barW = W - PAD * 2 - 190;
      dist.forEach((d, i) => {
        const y = 404 + i * 44;
        ctx.font = '22px sans-serif'; ctx.fillStyle = '#57606F';
        ctx.fillText(d[0], PAD, y + 4);
        ctx.fillStyle = '#EEF0F4'; ctx.fillRect(PAD + 80, y + 6, barW, 14);
        ctx.fillStyle = '#5C87AE'; ctx.fillRect(PAD + 80, y + 6, barW * d[2] / 100, 14);
        ctx.fillStyle = '#1C2130'; ctx.textAlign = 'right';
        ctx.fillText(String(d[1]), W - PAD, y + 4);
        ctx.textAlign = 'left';
      });
      ctx.font = '20px sans-serif'; ctx.fillStyle = '#98A0AE'; ctx.textAlign = 'center';
      ctx.fillText('藏宝侠 · 统计在本机完成', W / 2, H - 50);
      ctx.textAlign = 'left';
      wx.canvasToTempFilePath({ canvas, success: (r2) => this.doSaveAlbum(r2.tempFilePath), fail: () => wx.showToast({ title: '生成图片失败', icon: 'none' }) });
    });
  },

  doSaveAlbum(filePath) {
    wx.saveImageToPhotosAlbum({
      filePath,
      success: () => {
        try { wx.vibrateShort({ type: 'medium' }); } catch (e) { wx.vibrateShort(); }
        wx.showToast({ title: '已保存到相册', icon: 'success' });
      },
      fail: (err) => {
        if (err && err.errMsg && err.errMsg.indexOf('auth') >= 0) {
          wx.showModal({
            title: '需要相册权限',
            content: '保存图片需要「保存到相册」权限，是否前往设置开启？',
            confirmText: '去设置',
            success: (r) => { if (r.confirm) wx.openSetting(); }
          });
        } else {
          wx.showToast({ title: '保存失败', icon: 'none' });
        }
      }
    });
  },

  // 分享卡片：微信里只能分享小程序卡片，图片需先保存到相册再在聊天中发送
  onShareAppMessage() {
    const s = this.data.stat;
    let title;
    if (s && this.data.input) {
      title = '文本统计：' + s.words + ' 字 / ' + s.totalChars + ' 字符';
      if (this.data.srcType === 'file' && this.data.srcName) title += '（' + this.data.srcName + '）';
    } else {
      title = '文本统计 · 藏宝侠';
    }
    return { title: title, path: '/pages/tools/text-stat/text-stat' };
  }
});
