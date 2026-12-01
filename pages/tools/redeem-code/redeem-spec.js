// 兑换码提取的纯函数层：清洗 → 结构切分 → 分级判定 → 去重合并 → 出口文本。
// 单独成模块的原因很实在：「这句说明有没有被误当码」「这行表头有没有漏进结果」只能靠断言钉住，
// 而攻略帖的排版每家都不一样，规则一定会被反复改动 —— 规则集中在这里，页面只管交互与渲染。
// 零依赖，可在 node 直接 require（tools-test/check-redeem.js 逐条断言）。

/* ================= 一、词表：精准提取的核心不是正则，而是「什么一定不是码」 ================= */
/*
 * 难点在于：中文兑换码（“篮球少女是对的”）和中文说明句（“下面的是用来查缺补漏的”）
 * 在字符集、长度上完全同形，靠“是不是汉字”区分不开。可行的判据只有三类：
 *   1) 结构位置 —— 表格行只有第一列是码，第二列起是奖励/备注，压根不看；
 *   2) 形态残留 —— 说明句几乎必然带句读、括号、数字、斜杠或空格，真码是“干净的短串”；
 *   3) 语义黑名单 —— 说明句里总会漏出“兑换码/汇总/新增/奖励/钻石”这类元话语。
 *   4) 同行连坐 —— 残句形态上与真码同形（“能领的都领过了”），只能靠同一行里另一个说明用词定性。
 * 判定之前先做一层「预处理」（见第二节的 cleanLine）：兑换码本质是一串连续、干净的短串，
 * 所以复制过来常见的噪声一律在这一层就地剥掉——表情与缺字方块（□、问号那种）、成对括号与
 * 括号内的注释、以及行内的隔断；只留一个特例：括号独占整行（括号后没有正文），那括号里的
 * 内容才是要的码，反过来把它“拆开括号取内核”。
 * 黑名单只收**真码里几乎不可能出现的词**：像“福利”“资源”“招募”这种会出现在码名里的词
 * 一律不进硬名单（真实样本“少女上场福利跟上”“打全国大赛拿资源”“招募新人训练上场”都在码里），
 * 它们只走更弱的“结尾描述词”规则，宁可降到疑似，不要误杀成剔除。
 */
const HARD_NOISE = [
  '兑换码', '兑换序列码', '序列码', '激活码', '礼包码', '汇总', '总汇', '备注', '奖励', '内容',
  '说明', '注意', '以上', '以下', '如下', '上面', '下面', '应该', '用来', '查缺补漏', '补漏',
  '蚊子腿', '优先', '领取', '获取', '输入', '打开', '设置', '活动', '公告', '有效', '失效',
  '过期', '客服', '官方', '攻略', '玩家', '方式', '钻石', '金币', '录像带', '招募函', '能量饮料',
  '操作指南', '骰子', '礼包', '资源包', '通用', '已列', '全部', '一共', '总计', '合计', '小计',
  '序号', '标题', '日期', '时间', '更新', '包含', '兑换', '校验', '表头', '分类', '复制', '粘贴',
  '教程', '步骤', '入口', '网址', '链接', '地址', '失效', '作废', '亲测', '自用', '整理',
  // 攻略帖的小标题用词（“最新添加（11.2新增）”“球队/剧情主题类码”），真码名里不会这么写
  '最新', '添加', '主题', '类码', '之前', '之后'
];
// 结尾描述词：以这些词收尾的串基本是“xx 类码 / xx 清单”这种标题或备注，不是码名
const TAIL_NOISE = ['码', '券', '礼包', '清单', '汇总', '说明', '备注', '奖励', '内容', '分类', '地址', '链接', '表'];
// 注意：「夺冠」「开赛」等动作词不能进 TAIL_NOISE —— 真实兑换码就有「看篮球少女夺冠」「全国大赛热血开赛」，
// 进了名单会被当成「以 xx 结尾的描述词」误降到疑似档。
// ASCII 位里混进的英文元话语（表格备注列常被当成第一列时兜底用）
const EN_NOISE = ['code', 'cdk', 'reward', 'rewards', 'above', 'new', 'note', 'notes', 'tip', 'tips',
  'gift', 'diamond', 'test', 'null', 'none', 'yes', 'no', 'ok', 'item', 'prize'];

/* ================= 二、逐段清洗 ================= */
const ZERO_RE = /[\u200b-\u200d\ufeff\u2060]/g;   // 零宽字符与 BOM：网页/公众号复制过来一路都是
const BULLET_RE = /^[\s>*#+\-—–·•]+/;           // markdown 引用号、项目符号
const INDEX_RE = /^(?:\((\d{1,3})\)|（\d{1,3}）|[①-⑳]|[(（]?\d{1,3}[)）.．、](?!\d))\s*/; // 1. / 1）/ ① / (1)；(?!\d) 是为了不把 10.26 这种日期当序号剥掉
const LABEL_RE = /^(?:兑换码|兑换序列码|礼包码|激活码|CDK|cdk|口令|密码|代码)\s*[:：]\s*/;
const EMPH_RE = /[*`~]+/g;                       // **粗体** 与 `代码` 标记
const PUNCT_EDGE_RE = /^[：:、,，。.．;；!！?？~～\-—–\s]+|[：:、,，。.．;；!！?？~～\-—–\s]+$/g;
const BRACKET_TAIL_RE = /[（(【\[「『][^()（）【】\[\]{}「」『』]*[)）】\]」』]$/;

// 表情与“缺字方块”：网页/公众号复制过来时 emoji 常渲染成方框（带问号那种），底层要么是 U+FFFD
// 替换符、要么是代理对 emoji（U+1F000+）、要么 BMP 符号/箭头区。真码只可能是汉字或 ASCII，
// 这些码位里不会有一个合法码字符，所以整片剥掉不会误伤。（不用 /u 标志位，老机型不认会直接报错）
const EMOJI_RE = /[\uFFFD\u203C\u2049\u20E3\u2190-\u21FF\u2300-\u23FF\u2600-\u27BF\u2B00-\u2BFF\uFE00-\uFE0F]|[\uD800-\uDBFF][\uDC00-\uDFFF]?/g;
function stripEmoji(s) { return String(s == null ? '' : s).replace(EMOJI_RE, ''); }
// 成对括号（全角/半角/书名号/引角/大括号）：内容连括号一起默认整段删掉（非嵌套已够）
// 踩坑：用字符串拼字符类时，集内的 ] 必须转义，否则会把字符类提前关掉。所以用 cls() 先把 \ ] ^ - [ 转义再拼。
const BR_OPEN = '（(【[「『〈〖〔《{';
const BR_CLOSE = '）)】]」』〉〗〕》}';
const BR_INNER = '（）()【】[]{}「」『』〈〉〖〗〔〕《》';
function cls(cs) { return cs.replace(/[\\\]\-^[]/g, '\\$&'); }
const BRACKET_BLOCK_RE = new RegExp('[' + cls(BR_OPEN) + '][^' + cls(BR_INNER) + ']*[' + cls(BR_CLOSE) + ']', 'g');
const LEAD_BRACKET_RE = new RegExp('^([' + cls(BR_OPEN) + '])([^' + cls(BR_INNER) + ']*)([' + cls(BR_CLOSE) + '])');
// 隔断与标点：用来判“右括号之后是不是只剩分隔符/标点”（是 → 括号独占整行，取括号内）
const SEP_PUNCT_RE = /[\s，,、;；:：.．。！!？?~～—–\-·、]/g;

// 行首符号、序号、标签前缀、强调标记一路剥掉，只留“可能是码”的那段
function stripMark(s) {
  let t = String(s == null ? '' : s).replace(ZERO_RE, '').trim();
  t = t.replace(BULLET_RE, '').replace(EMPH_RE, '');
  t = t.replace(INDEX_RE, '');
  t = t.replace(LABEL_RE, '');
  return t.trim();
}

// 尾部括号注释一律从正文剥掉：真实样本“兔娘上场福利拉满（含10抽器材券）”“GBFL999（部分账号可能无法使用）”，
// 括号里是奖励说明而不是码的一部分；剥下来的内容存进 note，页面上折叠展示给用户核对
function splitNote(s) {
  let t = String(s || '').trim();
  let note = '';
  for (let i = 0; i < 3; i++) {
    const m = BRACKET_TAIL_RE.exec(t);
    if (!m) break;
    const open = t.lastIndexOf(m[0].charAt(0));
    if (open < 1) break;                         // 整串就是一个括号，不剥（剥完就空了）
    note = t.slice(open + 1, t.length - 1).trim() + (note ? ' / ' + note : '');
    t = t.slice(0, open).trim();
  }
  return { main: t.replace(PUNCT_EDGE_RE, '').trim(), note: note };
}

// 判定前的统一预处理：把一行洗成“只可能是码”的文本。规则按用户提的四条来：
//   ① 表情/缺字方块剥掉；② 成对括号连同内部删掉；③ 行内隔断交给 candidatesOf 去切；
//   ④ 特例——括号在行首且右括号后“无正文 / 只有隔断或标点”，则括号里的内容才是码，取内核。
// 返回 { text, note }：note 收集被剥掉的括号块，页面上折叠展示给用户核对。
function cleanLine(s) {
  let t = stripEmoji(stripMark(s));
  const lead = LEAD_BRACKET_RE.exec(t);
  if (lead && !t.slice(lead[0].length).replace(SEP_PUNCT_RE, '')) {
    // 括号独占整行：把括号拆开取内核（内层再洗一次，防里面还套表情）
    return { text: stripEmoji(lead[2]).replace(PUNCT_EDGE_RE, '').trim(), note: '' };
  }
  const removed = [];
  t = t.replace(BRACKET_BLOCK_RE, (m) => { removed.push(m); return ''; });
  return { text: stripEmoji(t).trim(), note: removed.join(' ') };
}

// 表格行只取第一列（第二列起是奖励/备注，看都不看）；非表格行按拆分方式切
const SOFT_SPLIT = /[\s，,、;；/／]+/;
function candidatesOf(line, split) {
  if (line.indexOf('|') >= 0) {
    const cells = line.split('|').map(stripMark).filter(Boolean);
    return cells.length ? [cells[0]] : [line];   // 全空的 ||| 行交给分级判成表格分隔线
  }
  if (split === 'line') return [line];
  if (/^[a-zA-Z][\w+.-]*:\/\//.test(line)) return [line];  // 链接不切开，否则 scheme 被拆碎
  const frags = line.split(SOFT_SPLIT).map(stripMark).filter(Boolean);
  const out = [];
  frags.forEach((f) => {
    const prev = out.length ? out[out.length - 1] : '';
    // “MVP 666”这种被排版拆开的码：字母段 + 紧跟的数字段合回一条，不拆成两个候选
    if (/^[A-Za-z]{2,6}$/.test(prev) && /^\d{2,8}$/.test(f)) { out[out.length - 1] = prev + f; return; }
    out.push(f);
  });
  return out;
}

/* ================= 三、分级判定 ================= */
const RE_DATEISH = /^\d{1,4}[.\-\/年]\s*\d{1,2}(?:[.\-\/月]\s*\d{1,2})?日?(?:\s*(?:新增|更新|发布|上线|号))?$/;
const RE_DIGITS = /^[\d\s.．\-–—:：]+$/;
const RE_ASCII_CODE = /^[A-Za-z][A-Za-z0-9_-]{1,23}$/;
const RE_CN = /^[\u4e00-\u9fa5]{3,12}$/;
const RE_CN_LONG = /^[\u4e00-\u9fa5]{1,24}$/;
const RE_URL = /^[a-zA-Z][\w+.-]*:\/\/\S+$/;
const RE_DIRTY = /[，。！？；：、（）()《》【】「」『』“”‘’…·]/;   // 句读残留 = 说明句的指纹

// 命中硬噪声词时把词带回去，页面能写明“为什么被剔”，用户不服可以一键捞回来
function hitHard(s) {
  for (let i = 0; i < HARD_NOISE.length; i++) if (s.indexOf(HARD_NOISE[i]) >= 0) return HARD_NOISE[i];
  return '';
}
function hitTail(s) {
  for (let i = 0; i < TAIL_NOISE.length; i++) if (s.length > TAIL_NOISE[i].length && s.slice(-TAIL_NOISE[i].length) === TAIL_NOISE[i]) return TAIL_NOISE[i];
  return '';
}

// 一个清洗后的候选串 → { level, tag, why }
// A = 确定是码（默认直接进结果）；B = 疑似（要用户点头）；C = 判定为噪声（默认剔除）
function classify(raw) {
  const s = raw.replace(PUNCT_EDGE_RE, '').trim();
  if (!s) return { level: 'C', tag: '空', why: '剥完符号只剩空白' };
  if (/^[|\s\-–—:=_]+$/.test(s)) return { level: 'C', tag: '分隔线', why: '表格分隔线或纯符号行' };
  if (RE_DATEISH.test(s)) return { level: 'C', tag: '日期', why: '日期/版本号（如 10.27、11.2 新增）' };
  if (RE_DIGITS.test(s)) return { level: 'C', tag: '数字', why: '纯数字，是数量或片段' };
  if (RE_URL.test(s)) return { level: 'B', tag: '链接', why: '链接形态：若是兑换入口链接请收下' };
  const hard = hitHard(s);
  // hard 标记回去给 extract 用：同一行被逗号拆成几段时，只要一段漏出说明用词，剩下的段落也要连坐（见主流程注）
  if (hard) return { level: 'C', tag: '说明', why: '含说明用词「' + hard + '」', hard: true, hardWord: hard };
  if (s.indexOf('/') >= 0 || s.indexOf('／') >= 0) return { level: 'C', tag: '标题', why: '含斜杠，像分类标题' };
  if (s.length > 20) return { level: 'C', tag: '过长', why: '超过 20 字，不像码名' };
  const tail = hitTail(s);
  if (RE_ASCII_CODE.test(s)) {
    const low = s.toLowerCase();
    if (EN_NOISE.indexOf(low) >= 0) return { level: 'C', tag: '英文', why: '英文说明词「' + s + '」' };
    if (s.length < 3) return { level: 'B', tag: '字母数字', why: '只有 2 位，容易和奖励片段撞' };
    return { level: 'A', tag: '字母数字', why: '' };
  }
  // 不以「了/啊/啦」这类语气词排除结尾：真码里就有“篮球少女夯爆了”“这就是青春啊”“篮球少女会飞啦”，
  // 误杀三个真码比放过一个残句亏得多 —— 残句交给主流程的「同行连坐」处理。
  if (RE_CN.test(s) && !tail) return { level: 'A', tag: '中文码', why: '' };
  if (RE_CN.test(s)) return { level: 'B', tag: '中文码', why: '以「' + tail + '」结尾，像描述词' };
  if (RE_CN_LONG.test(s)) {
    return { level: 'B', tag: '中文码', why: s.length <= 2 ? '只有 ' + s.length + ' 字，太短容易和奖励片段撞' : '长度 ' + s.length + ' 字，偏长需核对' };
  }
  if (RE_DIRTY.test(s)) return { level: 'C', tag: '说明', why: '残留句读标点，是成句的说明' };
  if (/^[A-Za-z0-9_\- ]{3,24}$/.test(s)) return { level: 'B', tag: '含空格', why: '字母数字里带空格，可能被排版拆开' };
  if (/[\u4e00-\u9fa5]/.test(s) && /[A-Za-z0-9]/.test(s)) return { level: 'B', tag: '混排', why: '汉字与字母数字混排，需核对' };
  return { level: 'B', tag: '待核', why: '形态不确定，请人工判断' };
}

/* ================= 四、主流程 ================= */
const DEFAULT_OPTS = { split: 'auto', dedupe: true, ci: true, loose: false };
// picked / dropped 是用户在页面上手动改判的原文名单，重算时优先级最高（保住人工判断）
function extract(text, opts) {
  const o = Object.assign({}, DEFAULT_OPTS, opts || {});
  const pickMap = {}, dropMap = {};
  (o.picked || []).forEach((s) => { pickMap[normKey(String(s))] = true; });
  (o.dropped || []).forEach((s) => { dropMap[normKey(String(s))] = true; });
  const lines = String(text == null ? '' : text).replace(ZERO_RE, '').split(/\r\n|\r|\n/);
  const items = [];
  lines.forEach((line, li) => {
    const s = line.trim();
    if (!s) return;
    // 先走 cleanLine 预处理（表情/括号/括号特例），再按拆分方式切候选
    const cl = cleanLine(s);
    const cands = candidatesOf(cl.text, o.split).map((cand) => {
      const cut = splitNote(cand);
      return { cut: cut, cls: classify(cut.main) };
    });
    // 同行连坐：一行被逗号拆成好几段，往往就是一句说明（“上面这几个是旧的，能领的都领过了，下面查缺补漏：”）。
    // 形态上“能领的都领过了”和真码完全同形，单靠字面区分不了；但同排漏出一个说明用词就足以说明整行是话不是码。
    // 只降到疑似不直接剔：万一这行是“输入兑换码 mvp666”就把码又送回用户手上。
    const tell = cands.filter((c) => c.cls.hard)[0];
    cands.forEach((c) => {
      const cut = c.cut;
      let cls = c.cls;
      if (tell && cls.level === 'A') cls = { level: 'B', tag: cls.tag, why: '同行另有说明用词「' + tell.cls.hardWord + '」，整行按说明句待核' };
      const key = normKey(cut.main);
      if (!cut.main) { if (cls.level !== 'C') return; }        // 空候选只保留“分隔线/空白”这一条判定
      if (key && pickMap[key]) cls = { level: 'A', tag: '人工收下', why: '' };
      else if (key && dropMap[key]) cls = { level: 'C', tag: '人工剔除', why: '你判定它不是码' };
      if (!cut.main && cls.level === 'C' && cls.tag !== '分隔线') return;
      items.push({
        code: cut.main || s, level: cls.level, tag: cls.tag, why: cls.why,
        note: cut.note || cl.note, line: li + 1, n: 1, also: []
      });
    });
  });
  return finalize(items, o);
}

// 去重键：大小写归一 + 空白剥掉，于是 mvp666 与 MVP666 会并成一条（保留首次出现的写法）
function normKey(s) {
  return String(s || '').replace(/\s+/g, '').toUpperCase();
}
// 分档 + 去重 + 统计（stats.all 为原始候选数，方便看清“一条码被写了几遍”）
function finalize(items, o) {
  const kept = [], seen = {};
  items.forEach((it) => {
    if (it.level !== 'A' && it.level !== 'B') { kept.push(it); return; }
    const key = normKey(it.code);
    if (o.dedupe && seen[key]) {
      const prev = seen[key];
      prev.n++;
      const form = it.code === prev.code ? '' : it.code;
      if (form && prev.also.indexOf(form) < 0) prev.also.push(form);
      return;
    }
    if (o.dedupe) seen[key] = it;
    kept.push(it);
  });
  const codes = kept.filter((x) => x.level === 'A');
  const maybe = kept.filter((x) => x.level === 'B');
  const noise = kept.filter((x) => x.level === 'C');
  // 宽松模式：疑似直接当码用（用户就是要“宁滥勿缺”地全捞一遍）
  const list = o.loose ? codes.concat(maybe) : codes;
  return {
    list, codes, maybe, noise,
    stats: { a: codes.length, b: maybe.length, c: noise.length, raw: items.length, dup: items.length - kept.length }
  };
}

/* ================= 五、出口文本 ================= */
function join(list, sep) {
  return (list || []).map((x) => x.code).join(sep == null ? '\n' : sep);
}
// 复制用的纯名单：不要序号、不要说明，粘进游戏输入框就能用
function toText(list, sep) { return join(list, sep); }
// 带序号的对照文本（要发给别人核对时用）：只记“另一种写法”与“出现次数”，
// 不写空括号（同一码被重复三遍但写法相同时，also 是空的）。
function toNumbered(list) {
  return (list || []).map((x, i) => {
    let tail = '';
    if (x.also && x.also.length) tail = '（另写作 ' + x.also.join(' / ') + '）';
    else if (x.n > 1) tail = '（原文出现 ' + x.n + ' 次）';
    return (i + 1) + '. ' + x.code + tail;
  }).join('\n');
}
// 导出 TXT：头部写清份数与来源，尾附疑似名单，让对方也能人工复核
function toTxt(name, res) {
  const st = res.stats;
  const head = ['# ' + (name || '兑换码'), '# 提取 ' + res.codes.length + ' 个 · 疑似 ' + st.b + ' · 剔除 ' + st.c + ' · ' + new Date().toLocaleString()].join('\n');
  const body = res.list.map((x) => x.code).join('\n');
  const tail = st.b ? '\n\n# 以下 ' + st.b + ' 条待人工确认\n' + res.maybe.map((x) => x.code).join('\n') : '';
  return head + '\n' + body + tail + '\n';
}

module.exports = {
  HARD_NOISE, TAIL_NOISE, EN_NOISE, DEFAULT_OPTS,
  stripEmoji, cleanLine, stripMark, splitNote, candidatesOf, classify, normKey, extract,
  toText, toNumbered, toTxt, join
};
