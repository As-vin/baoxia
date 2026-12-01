// canvas 2d 节点查询：真机上「刚进页面就查」偶发返回空（原生渲染层还没建好），
// 单查一次就直接报「画布未就绪」是最常见的误报。这里统一改成「有限次重试 + 拿不到才回调 null」。
// 注意：这只治「偶发查不到」；确实不支持 canvas 2d 的机型仍然会拿到 null，调用方必须给出带原因的提示
// （需要真正出图时再退到 canvas-id 旧接口，做法见 pages/tools/group-tool/group-tool.js 的 pickCanvas）。
const TRIES = 3, GAP = 90;

// page：页面实例；selector：'#id'；done(node|null)
function queryNode2d(page, selector, done) {
  let tries = 0;
  (function attempt() {
    let q = null;
    try { q = wx.createSelectorQuery().in(page).select(selector).fields({ node: true, size: true }); } catch (e) { q = null; }
    if (!q) { done(null); return; }
    q.exec((res) => {
      const node = res && res[0] && res[0].node;
      if (node) { done(node); return; }
      if (++tries < TRIES) setTimeout(attempt, GAP);      // 首屏渲染未完：稍等一下再查
      else done(null);
    });
  })();
}

module.exports = { queryNode2d: queryNode2d, TRIES: TRIES, GAP: GAP };
