// 借条收据生成器：填写表单 → 本机预览 → 复制全文 / canvas 绘制成图片保存相册，支持分享小程序卡片。
// 金额大写复用 utils/rmb.js；正文自动带「生成于 …」时间水印；全程不上传任何数据。
const storage = require('../../../utils/storage');
const { toUpper } = require('../../../utils/rmb');
const canvasNode = require('../../../utils/canvas-node');

const TOOL_ID = 'receipt';

function pad2(n) { return n < 10 ? '0' + n : '' + n; }
function dateCn(d) { return d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日'; }
function stampNow() { const d = new Date(); return dateCn(d) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }

Page({
  data: {
    isFavorite: false,
    docType: 'iou',                          // iou 借条 | receipt 收据
    form: { amount: '', partyA: '', partyB: '', idcard: '', reason: '', date: '' },
    upper: '',
    amountError: '',
    lines: [],                               // 预览行（canvas 也按此绘制）
    preview: '',                             // 全文（复制用）
    copied: false
  },

  onLoad() { this.refreshFavorite(); this.build(); },
  onShow() { this.refreshFavorite(); },

  refreshFavorite() { this.setData({ isFavorite: storage.isFavorite(TOOL_ID) }); },
  toggleFavorite() {
    const tool = require('../../../data/tools').find(item => item.id === TOOL_ID);
    try {
      const r = storage.toggleFavorite(tool);
      this.setData({ isFavorite: r.added });
      wx.showToast({ title: r.added ? '已加入收藏' : '已取消收藏', icon: 'none' });
    } catch (e) { wx.showToast({ title: '收藏保存失败', icon: 'none' }); }
  },

  setDocType(e) { this.setData({ docType: e.currentTarget.dataset.type }); this.build(); },
  onField(e) {
    const k = e.currentTarget.dataset.k;
    const form = this.data.form;
    form[k] = e.detail.value;
    this.setData({ form });
    this.build();
  },

  // 按类型拼装规范措辞正文；水印行取当前时刻
  build() {
    const f = this.data.form;
    const r = toUpper(f.amount);
    const upper = r.error && String(f.amount).trim() !== '' ? '' : r.upper;
    const amountError = f.amount && r.error ? r.error : '';
    const isIou = this.data.docType === 'iou';
    const idPart = f.idcard ? '（身份证号：' + f.idcard + '）' : '';
    const amountPart = '人民币 ' + (f.amount || '（金额）') + ' 元' + (upper ? '（大写：' + upper + '）' : '');
    const today = dateCn(new Date());

    let title = isIou ? '借  条' : '收  据';
    let body;
    if (isIou) {
      body = [
        '今 ' + (f.partyB || '（借款人）') + idPart + ' 向 ' + (f.partyA || '（出借人）') + ' 借款' + amountPart + '，借款事由：' + (f.reason || '资金周转') + '。',
        '双方约定于 ' + (f.date || '　　年　　月　　日') + ' 前一次性归还全部借款本金，口说无凭，立此为据。',
        '',
        '借款人：' + (f.partyB || '＿＿＿＿＿＿'),
        '出借人：' + (f.partyA || '＿＿＿＿＿＿'),
        '立据日期：' + today
      ];
    } else {
      body = [
        '今收到 ' + (f.partyB || '（付款人）') + idPart + ' 支付的' + (f.reason ? '「' + f.reason + '」' : '') + '款项，' + amountPart + '，已收到全部款项。',
        '款项交付日期：' + (f.date || '　　年　　月　　日') + '，特立此据。',
        '',
        '收款人：' + (f.partyA || '＿＿＿＿＿＿'),
        '付款人：' + (f.partyB || '＿＿＿＿＿＿'),
        '立据日期：' + today
      ];
    }
    const lines = [title, ''].concat(body);
    this.setData({ upper, amountError, lines, preview: lines.join('\n') + '\n—— 生成于 ' + stampNow() + ' ——' });
  },

  copyAll() {
    if (!this.data.preview) { wx.showToast({ title: '没有可复制内容', icon: 'none' }); return; }
    storage.copyAndFlash(this.data.preview, this, 'copied');
  },

  /* ---------- canvas 2d 绘制成图片（白底黑字 + 红色标题 + 时间水印），保存相册 ---------- */
  saveImage() {
    // 先重试几次再报错：首屏还没渲染完时真机偶发查不到 2d 节点，直接报「画布未就绪」是误报
    canvasNode.queryNode2d(this, '#docCanvas', (canvas) => {
      if (!canvas) { wx.showToast({ title: '画布未就绪，请退出本页重进后再试', icon: 'none' }); return; }
      const dpr = (wx.getSystemInfoSync().pixelRatio) || 2;
      const W = 690, PAD = 48, MAXW = W - PAD * 2;
      const ctx = canvas.getContext('2d');
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      canvas.width = W; canvas.height = 100;   // 先设基础尺寸使 ctx 可用于测量

      // 逐段按宽度折行，得到最终行数组与总高
      const stamp = '生成于 ' + stampNow();
      const wrapped = [];
      ctx.font = '28px sans-serif';
      this.data.lines.forEach((ln) => {
        if (ln === '') { wrapped.push({ t: '', title: false, sign: false }); return; }
        const isTitle = ln.indexOf('  ') > 0 && ln.length <= 4;
        const isSign = ln.indexOf('：') > 0 && ln.indexOf('：') < 6;
        ctx.font = isTitle ? 'bold 48px sans-serif' : '28px sans-serif';
        let cur = '';
        for (const ch of ln) {
          if (ctx.measureText(cur + ch).width > MAXW && cur) { wrapped.push({ t: cur, title: isTitle, sign: false }); cur = ch; }
          else cur += ch;
        }
        wrapped.push({ t: cur, title: isTitle, sign: isSign });
      });
      const lineH = 46, titleH = 70;
      let y = 70;
      const totalH = 70 + wrapped.reduce((s, l) => s + (l.title ? titleH : lineH), 0) + 60 + 40 + 50;
      canvas.width = W * dpr; canvas.height = totalH * dpr;   // 重设尺寸会清空 ctx，需重取
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, totalH);
      ctx.textBaseline = 'top';
      wrapped.forEach((l) => {
        if (l.title) {
          ctx.font = 'bold 48px sans-serif'; ctx.fillStyle = '#B91C1C';
          ctx.textAlign = 'center'; ctx.fillText(l.t, W / 2, y - 8);
          ctx.textAlign = 'left'; y += titleH;
        } else {
          ctx.font = '28px sans-serif'; ctx.fillStyle = '#172033';
          ctx.fillText(l.t, PAD, y);
          y += lineH;
        }
      });
      // 红色边框 + 灰色时间水印（仿印章边框票据感）
      ctx.strokeStyle = '#B91C1C'; ctx.lineWidth = 4; ctx.strokeRect(16, 16, W - 32, totalH - 32);
      ctx.font = '22px sans-serif'; ctx.fillStyle = '#9AA1B1'; ctx.textAlign = 'center';
      ctx.fillText(stamp, W / 2, totalH - 52);
      ctx.textAlign = 'left';

      wx.canvasToTempFilePath({
        canvas,
        success: (r2) => this.doSaveAlbum(r2.tempFilePath),
        fail: () => wx.showToast({ title: '生成图片失败', icon: 'none' })
      });
    });
  },

  doSaveAlbum(filePath) {
    wx.saveImageToPhotosAlbum({
      filePath,
      success: () => {
        try { wx.vibrateShort({ type: 'medium' }); } catch (e) { wx.vibrateShort(); } // 保存成功触感确认
        wx.showToast({ title: '已保存到相册', icon: 'success' });
      },
      fail: (err) => {
        // 授权被拒时引导用户到设置页开启「保存到相册」权限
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

  // 分享小程序卡片：标题带填写摘要（小程序只能分享卡片，图片需保存后经聊天发送）
  onShareAppMessage() {
    const f = this.data.form;
    const name = this.data.docType === 'iou' ? '借条' : '收据';
    const sum = name + (f.amount ? '：' + f.amount + ' 元' : '');
    return { title: sum + '（藏宝侠生成）', path: '/pages/tools/receipt/receipt' };
  }
});
