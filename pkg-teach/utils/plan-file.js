// 本机文件通道：把「写文件 → 发到聊天」和「选聊天文件 → 读成文本」收敛成两个函数，
// 课表包与学生名单 CSV 共用，避免两个页面各写一份 fail 分支。
// 两条真机硬规矩（都是踩出来的）：
// 1) 回调必须「有且只有一次」：用户点了又不选、文件太大被拦、读一半失败——只要漏一条 return，
//    页面上的「导入中…」就永远转圈（按钮看着像死掉了），所以这里所有分支一律走 done()。
// 2) wx.shareFileMessage 必须由用户 tap 的调用链直接触发：先异步 writeFile 再分享，会被基础库
//    判成「can only be invoked by user TAP gesture」而失败，所以写出改用 writeFileSync，与分享同栈完成。
// 微信的失败原因散在 errMsg 里（隐私未声明 / 用户取消 / 空间不足…），这里统一翻成人话，绝不静默返回。
const config = require('../../config/app-config');

const DIR = (wx.env && wx.env.USER_DATA_PATH) || 'wxfile://usr';
const GUARD_MS = 12000;    // 分享面板被系统吃掉时既不回 success 也不回 fail，到点收尾

function friendly(err, action) {
  const msg = String((err && (err.errMsg || err.message)) || err || '');
  if (/cancel/i.test(msg)) return '';                                   // 用户主动取消：不打扰
  if (/privacy|declared|隐私/i.test(msg)) {
    return '需要您在小程序「隐私保护指引」里勾选文件相关权限（后台配置后重进），否则' + action + '用不了';
  }
  if (/exceeds|size|空间/i.test(msg)) return '本机存储空间不足，请先清理旧文件';
  if (/tap gesture|invoke/i.test(msg)) return '分享要在点击后立刻发起，这次没能弹出发送面板，请再点一次';
  if (/not support|unsupported|invalid/i.test(msg)) return '';          // 机型/基础库不支持：交给降级路径说话
  if (/fail|error/i.test(msg)) return action + '失败：' + msg.replace(/^.*?:\s*/, '');
  return '';
}
function toast(msg) {
  if (msg) wx.showToast({ title: msg, icon: 'none', duration: 2600 });
}
// 发不出去时的兜底：内容本身是文本（JSON / CSV），复制过去粘到聊天里照样能用
function copyText(text) {
  let ok = false;
  try {
    wx.setClipboardData({ data: text, success() {}, fail() {} });
    ok = true;
  } catch (e) { ok = false; }
  return ok;
}

// 同步写文本文件（utf8）：与 shareText 同栈，返回落盘路径
function writeFileSync(fileName, text) {
  const path = DIR + '/' + fileName;
  wx.getFileSystemManager().writeFileSync(path, text, 'utf8');
  return path;
}
// 异步写：给不需要立刻拉起分享的场景（例如只想把文件留在本机）
function writeText(fileName, text, cb) {
  const fs = wx.getFileSystemManager();
  const path = DIR + '/' + fileName;
  try {
    fs.writeFile({
      filePath: path, data: text, encoding: 'utf8',
      success(res) { cb(null, res.filePath || path); },
      fail(err) { cb(friendly(err, '生成文件') || '生成文件失败', null); }
    });
  } catch (e) {
    cb(friendly(e, '生成文件') || '生成文件失败', null);
  }
}

// 一步到位：写出再拉起会话发送。cb(errMsg)——errMsg 为 '' 表示「用户取消 / 已降级处理」，页面只需收尾忙态。
function shareText(fileName, text, cb) {
  let called = false;
  const done = (msg) => { if (called) return; called = true; if (cb) cb(msg || ''); };
  let path = '';
  try {
    path = writeFileSync(fileName, text);
  } catch (e) {
    const m = friendly(e, '生成文件') || '生成文件失败，请清理手机存储后重试';
    toast(m);
    done(m);
    return;
  }
  if (typeof wx.shareFileMessage !== 'function') {
    copyText(text);
    toast('这台设备的微信不支持发送文件，已复制内容，可直接粘贴到聊天');
    done('');
    return;
  }
  try {
    wx.shareFileMessage({
      filePath: path,
      fileName: fileName,
      success() {
        wx.showToast({ title: '已发送，可发到教研组群', icon: 'success' });
        done('');
      },
      fail(e2) {
        const raw = String((e2 && e2.errMsg) || '');
        // 用户自己收回了发送面板：不需要降级，也不需要把“失败”说给他听
        if (/cancel/i.test(raw)) { toast('已取消分享'); done(''); return; }
        const m = friendly(e2, '分享文件');
        copyText(text);
        toast(m ? m + '，已改为复制内容' : '没能发出文件，已复制内容，可粘贴到聊天');
        done(m);
      }
    });
  } catch (e3) {
    copyText(text);
    toast('分享组件不可用，已复制内容，可粘贴到聊天');
    done(friendly(e3, '分享文件'));
    return;
  }
  // 兜底计时器：个别机型分享面板不回调，到点放行按钮，不吞任何已发生的回调
  setTimeout(() => done(''), GUARD_MS);
}

// 从聊天记录里选一个文件读成文本：extension 传 ['json','csv'] 这类白名单，减少选错。
// cb(err, res)：err 非空 = 失败原因（可直接 toast）；res 为 null 且 err 为空 = 用户取消，静默收尾。
function pickText(extensions, cb) {
  const done = (err, res) => cb(err || '', res || null);
  try {
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: extensions,
      success(res) {
        const f = (res.tempFiles || [])[0];
        if (!f || !f.path) { done('没拿到文件，请重新选择'); return; }
        // 2MB 兜底：课表包一般几十 KB，名单 CSV 几百 KB，超出说明选错了文件
        if (f.size && f.size > 2 * 1024 * 1024) { done('文件超过 2MB，不像课表包或名单，请确认后再选'); return; }
        const fs = wx.getFileSystemManager();
        const fileName = f.name || '未命名文件';
        try {
          fs.readFile({
            filePath: f.path,
            encoding: 'utf8',
            success(r2) { done('', { name: fileName, text: String(r2.data || '') }); },
            fail(e) { done(friendly(e, '读取文件') || '读不出这个文件，可能正被其他应用占用'); }
          });
        } catch (e) {
          done(friendly(e, '读取文件') || '读不出这个文件');
        }
      },
      fail(e) { done(friendly(e, '选择文件')); }   // 取消 → err 为 ''，页面把「导入中」收掉即可
    });
  } catch (e) {
    done(friendly(e, '选择文件') || '当前微信版本打不开聊天文件');
  }
}

module.exports = {
  DIR: DIR,
  APP: (config && config.appName) || '藏宝侠',
  friendly: friendly,
  writeText: writeText,
  writeFileSync: writeFileSync,
  shareText: shareText,
  pickText: pickText
};
