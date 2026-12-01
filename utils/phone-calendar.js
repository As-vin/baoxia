// 向系统日历写入提醒事件：统一处理时间单位换算、授权引导、失败分类与不可用时的降级。
// 依赖 wx.addPhoneCalendar / wx.addPhoneRepeatCalendar（基础库 2.15.0+，需 scope.addPhoneCalendar 授权）。
// 两个坑必须知道：
// ① 接口的时间参数是秒级 unix 时间戳，不是毫秒——直接传 Date.now() 会写到五万年后；
// ② 必须在小程序后台「用户隐私保护指引」里勾选「使用你的日历（仅写入）权限」，
//    否则真机直接 fail（errMsg 含 privacy），而开发者工具不报错，属于「工具里能跑、线上不能跑」的那类问题。
// 因此本模块把失败分成三类返回：授权被拒（可引导重开）、隐私未声明（只能等作者改后台）、其他（带原因）。
const SCOPE = 'scope.addPhoneCalendar';
const DAY_SEC = 86400;
const REPEATS = ['day', 'week', 'month', 'year'];

// 把 'YYYY-MM-DD' / 'YYYY-MM-DD HH:mm' / Date / 毫秒数 统一成秒级时间戳；解析不出来返回 null
function toSec(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Math.floor(v > 1e11 ? v / 1000 : v);
  if (v instanceof Date && !isNaN(v.getTime())) return Math.floor(v.getTime() / 1000);
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(String(v).trim());
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] || 0), Number(m[5] || 0));
  return isNaN(d.getTime()) ? null : Math.floor(d.getTime() / 1000);
}

// 只给日期（不带时分）就按全天事件写，避免日历里冒出一个 00:00 的瞬时事件
function isAllDay(ev) {
  if (ev.allDay !== undefined) return !!ev.allDay;
  return !/\d{1,2}:\d{2}/.test(String(ev.start || ''));
}

// 事件描述文本：接口不可用时，调用方把它复制给用户，让其手动录入日历
function describe(ev) {
  const wk = { day: '天', week: '周', month: '月', year: '年' };
  const parts = ['【' + ev.title + '】', String(ev.start || '')];
  if (ev.end) parts.push('至 ' + ev.end);
  if (ev.repeat) parts.push('每' + (wk[ev.repeat] || ev.repeat) + '重复');
  if (ev.desc) parts.push(ev.desc);
  if (ev.location) parts.push('地点：' + ev.location);
  return parts.join(' ');
}

// 失败原因分类：文案要能区分「用户点了拒绝」和「小程序本身没声明这个隐私接口」
function why(err, fallbackMsg) {
  const s = (err && (err.errMsg || err.message)) ? String(err.errMsg || err.message) : '';
  if (/privacy|declared/i.test(s)) return '小程序未声明日历权限，请作者在后台「用户隐私保护指引」勾选「使用你的日历（仅写入）」';
  if (/deny|denied|auth/i.test(s)) return '未获得日历权限';
  if (/system|not support|invalid/i.test(s)) return '当前设备或微信版本不支持写入日历';
  return fallbackMsg || ('写入日历失败' + (s ? '：' + s : ''));
}

function buildPayload(ev) {
  const start = toSec(ev.start);
  const p = {
    title: String(ev.title).slice(0, 60),
    startTime: start,
    allDay: isAllDay(ev),
    alarm: ev.alarm === undefined ? true : !!ev.alarm,
    alarmOffset: ev.alarmOffset === undefined ? DAY_SEC : Math.max(0, Number(ev.alarmOffset) || 0)
  };
  const end = toSec(ev.end);
  if (end !== null && end > start) p.endTime = end;
  if (ev.desc) p.description = String(ev.desc).slice(0, 200);
  if (ev.location) p.location = String(ev.location).slice(0, 80);
  if (ev.repeat && REPEATS.indexOf(ev.repeat) >= 0) p.repeatInterval = ev.repeat;
  return p;
}

// 单条写入。done(errMsg|null)：null 表示成功；'nosupport' 表示接口不存在，调用方应走降级
function add(ev, done) {
  if (!ev || !ev.title) { done('缺少事件标题'); return; }
  if (toSec(ev.start) === null) { done('无法识别开始时间'); return; }
  const api = ev.repeat ? (wx.addPhoneRepeatCalendar || wx.addPhoneCalendar) : wx.addPhoneCalendar;
  if (typeof api !== 'function') { done('nosupport'); return; }
  const payload = buildPayload(ev);
  payload.success = function () { done(null); };
  payload.fail = function (e) {
    const reason = why(e);
    if (reason === '未获得日历权限') {
      // 被拒后不会再弹窗，只能把用户送到设置页自己开——与存相册的引导保持一致
      wx.showModal({
        title: '需要日历权限',
        content: '写入手机日历的权限被关闭了，去设置里重新开启？',
        confirmText: '去设置',
        success: function (r) { if (r && r.confirm && wx.openSetting) wx.openSetting({ scope: SCOPE }); },
        complete: function () { done('未获得日历权限'); }
      });
      return;
    }
    done(reason);
  };
  try { api(payload); } catch (e) { done('写入日历失败：接口调用异常'); }
}

// 批量写入（排班表、活动流程）：串行执行，避免同时弹多个授权框；上限 50 条防误触刷屏。
// done(null, { ok, fail, firstErr })；整体不可用时 done('nosupport')
function addMany(list, done) {
  const items = (list || []).slice(0, 50);
  if (!items.length) { done('没有可写入的日程'); return; }
  let i = 0, ok = 0, failed = 0, first = '';
  (function next() {
    if (i >= items.length) { done(null, { ok: ok, fail: failed, firstErr: first }); return; }
    const ev = items[i++];
    add(ev, function (err) {
      if (err === 'nosupport') { done('nosupport'); return; }
      if (err) { failed++; if (!first) first = err; } else { ok++; }
      next();
    });
  })();
}

module.exports = { add: add, addMany: addMany, describe: describe, toSec: toSec, why: why, SCOPE: SCOPE, DAY_SEC: DAY_SEC };
