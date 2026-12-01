// 纯 JS 文本差异算法库：LCS 行级/词级 diff，仅服务「文本 Diff」工具页。
// 为什么自研：diff-match-patch 等库体积大且引 npm 违反零依赖规范；
// 工具面向配置/代码片段对比，规模有限，经典 LCS 动态规划 + 后端回溯足够。

// 计算两个 token 序列的 diff，返回操作序列：
// [{ op: 'same'|'del'|'add', text }]，按原文顺序展开，可整体渲染。
// tokensA / tokensB 为字符串数组；上限保护避免超长文本卡死主线程。
const MAX_TOKENS = 4000;

function diffTokens(tokensA, tokensB) {
  if (tokensA.length > MAX_TOKENS || tokensB.length > MAX_TOKENS) {
    return null; // 超限由页面给出友好提示，不在这里抛异常打断渲染
  }
  const n = tokensA.length, m = tokensB.length;
  // LCS 长度表：dp[i][j] = A 前 i 个与 B 前 j 个的最长公共子序列长度
  // 用一维滚动数组 + 方向记录节省内存；方向表足以回溯出完整路径
  const dir = new Uint8Array((n + 1) * (m + 1)); // 0=斜线same 1=上(del) 2=左(add)
  let prev = new Uint32Array(m + 1);
  let curr = new Uint32Array(m + 1);
  for (let i = 1; i <= n; i++) {
    curr[0] = 0;
    for (let j = 1; j <= m; j++) {
      if (tokensA[i - 1] === tokensB[j - 1]) {
        curr[j] = prev[j - 1] + 1;
        dir[i * (m + 1) + j] = 0;
      } else if (prev[j] >= curr[j - 1]) {
        curr[j] = prev[j];
        dir[i * (m + 1) + j] = 1;
      } else {
        curr[j] = curr[j - 1];
        dir[i * (m + 1) + j] = 2;
      }
    }
    const tmp = prev; prev = curr; curr = tmp;
  }
  // 从 (n, m) 沿方向表回溯到 (0, 0)，倒序收集操作
  const ops = [];
  let i = n, j = m;
  while (i > 0 || j > 0) {
    const d = i === 0 ? 2 : (j === 0 ? 1 : dir[i * (m + 1) + j]);
    if (d === 0) { ops.push({ op: 'same', text: tokensA[i - 1] }); i -= 1; j -= 1; }
    else if (d === 1) { ops.push({ op: 'del', text: tokensA[i - 1] }); i -= 1; }
    else { ops.push({ op: 'add', text: tokensB[j - 1] }); j -= 1; }
  }
  ops.reverse();
  return ops;
}

// 行级 diff：按 \n 切行（保留行内容原样），返回 ops 的 text 为整行。
function diffLines(textA, textB) {
  return diffTokens(splitLines(textA), splitLines(textB));
}

// 词级 diff：英文按单词/标点切开，中文按单字切开，空白跟随前词保证拼接还原。
function diffWords(textA, textB) {
  return diffTokens(tokenizeWords(textA), tokenizeWords(textB));
}

function splitLines(text) {
  return (text || '').split('\n');
}

// 词级切分：连续字母数字为一词、单个其他字符各成 token（中文自然逐字）。
function tokenizeWords(text) {
  const src = text || '';
  const tokens = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/[A-Za-z0-9_]/.test(ch)) {
      let j = i;
      while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j += 1;
      tokens.push(src.slice(i, j));
      i = j;
    } else {
      tokens.push(ch);
      i += 1;
    }
  }
  return tokens;
}

// 统计摘要：增/删/同数量，供页面展示「+N / -N」信息。
function summarize(ops) {
  let add = 0, del = 0, same = 0;
  ops.forEach(item => {
    if (item.op === 'add') add += 1;
    else if (item.op === 'del') del += 1;
    else same += 1;
  });
  return { add, del, same };
}

module.exports = { diffLines, diffWords, splitLines, tokenizeWords, summarize, MAX_TOKENS };
