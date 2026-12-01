// Redis 命令速查数据：分类顺序 = 使用顺序（连接→通用Key与过期→各数据类型 String/Hash/List/Set/Zset→事务与发布订阅→性能与运维）。
// 字段：title 命令作用 | category 所属分类 | desc 补充说明（可省略）| cmd 具体命令（可省略，默认取 title）。
// cmd 中的行会被页面识别为可执行命令并支持一键复制（复制时自动剥离提示符与行内注释）。
module.exports.categories = [
  '连接与通用', 'Key 与过期', 'String 字符串', 'Hash 哈希', 'List 列表', 'Set 集合', 'Zset 有序集合', '事务与发布订阅', '性能与运维'
];

module.exports.commands = [
  // ────────── 连接与通用 ──────────
  { title: '连接本地 Redis', category: '连接与通用', desc: '默认端口 6379；-a 密码，-n 库序号。', cmd: 'redis-cli' },
  { title: '连接远程并选库', category: '连接与通用', cmd: 'redis-cli -h 127.0.0.1 -p 6379 -n 0' },
  { title: '测试连通性', category: '连接与通用', desc: '返回 PONG 即服务正常。', cmd: 'ping' },
  { title: '切换数据库', category: '连接与通用', desc: '0-15 共 16 个库，select 后当前连接生效。', cmd: 'select 2' },
  { title: '查看当前库键数量', category: '连接与通用', cmd: 'dbsize' },
  { title: '清空当前库', category: '连接与通用', desc: '高危：删除当前 select 库所有键。', cmd: 'flushdb' },
  { title: '清空所有库', category: '连接与通用', desc: '高危：生产环境慎用。', cmd: 'flushall' },
  { title: '先连接再鉴权', category: '连接与通用', desc: '连接时没带 -a，可在会话里补 auth。', cmd: 'auth yourpassword' },
  { title: '查看服务整体信息', category: '连接与通用', desc: 'info 后接 memory/clients/stats 可只看某一段。', cmd: 'info server' },
  { title: '最后一次落盘时间', category: '连接与通用', cmd: 'lastsave' },
  { title: '不落盘直接关机', category: '连接与通用', desc: '高危：未保存的数据会丢。', cmd: 'shutdown nosave' },

  // ────────── Key 与过期（通用键操作，任意类型适用） ──────────
  { title: '判断键是否存在', category: 'Key 与过期', cmd: 'exists name' },
  { title: '查看键类型', category: 'Key 与过期', desc: '返回 string/hash/list/set/zset 等。', cmd: 'type user:1' },
  { title: '删除键', category: 'Key 与过期', cmd: 'del name' },
  { title: '设置过期时间（秒）', category: 'Key 与过期', cmd: 'expire name 60' },
  { title: '设置绝对过期（时间戳）', category: 'Key 与过期', desc: 'expireat 到某 Unix 时间戳失效。', cmd: 'expireat name 1700000000' },
  { title: '取消过期（持久化）', category: 'Key 与过期', cmd: 'persist name' },
  { title: '查看剩余存活时间', category: 'Key 与过期', desc: '-1 永不过期，-2 已不存在。', cmd: 'ttl name' },
  { title: '按模式扫描键', category: 'Key 与过期', desc: '生产用 scan 替代 keys，避免阻塞。', cmd: 'scan 0 match user:* count 100' },
  { title: '重命名键', category: 'Key 与过期', cmd: 'rename old new' },
  { title: '异步删除（大 key 首选）', category: 'Key 与过期', desc: 'unlink 后台线程回收，不阻塞主线程。', cmd: 'unlink biglist' },
  { title: '剩余存活时间（毫秒）', category: 'Key 与过期', cmd: 'pttl name' },
  { title: '查看内部编码', category: 'Key 与过期', desc: 'intset/ziplist/hashtable 等，影响内存占用。', cmd: 'object encoding user:1' },
  { title: '复制一个键', category: 'Key 与过期', desc: '6.2+ 支持，dest 已存在时报错。', cmd: 'copy src dst' },
  { title: '列出匹配的全部键', category: 'Key 与过期', desc: '高危：keys 会阻塞服务，线上一律用 scan。', cmd: 'keys user:*' },

  // ────────── String 字符串 ──────────
  { title: '设置值', category: 'String 字符串', cmd: 'set name "redis"' },
  { title: '设置并带过期（秒）', category: 'String 字符串', desc: 'setex = set + expire 一步到位。', cmd: 'setex code 60 "1234"' },
  { title: '获取值', category: 'String 字符串', cmd: 'get name' },
  { title: '批量设置 / 获取', category: 'String 字符串', cmd: 'mset k1 v1 k2 v2' },
  { title: '不存在才设置（分布式锁基础）', category: 'String 字符串', desc: '返回 1 成功、0 已存在。', cmd: 'setnx lock 1' },
  { title: '数值自增 / 自减', category: 'String 字符串', desc: '计数器场景常用，原子操作。', cmd: 'incr views' },
  { title: '自增指定步长', category: 'String 字符串', cmd: 'incrby views 10' },
  { title: '追加字符串', category: 'String 字符串', cmd: 'append name "-db"' },
  { title: '获取字符串长度', category: 'String 字符串', cmd: 'strlen name' },
  { title: '一条写完过期与锁', category: 'String 字符串', desc: 'ex 带过期、nx 不存在才写，分布式锁标准写法。', cmd: 'set lock 1 ex 30 nx' },
  { title: '取值并删除', category: 'String 字符串', desc: '6.2+ 的 getdel，一次性读取并清理。', cmd: 'getdel code' },
  { title: '数值自减', category: 'String 字符串', cmd: 'decr views' },
  { title: '浮点自增', category: 'String 字符串', desc: '金额/评分等小数累加。', cmd: 'incrbyfloat price 0.5' },
  { title: '截取子串', category: 'String 字符串', desc: '下标从 0 开始，-1 为末尾。', cmd: 'getrange name 0 3' },

  // ────────── Hash 哈希 ──────────
  { title: '设置字段', category: 'Hash 哈希', desc: '适合存对象，一个 key 下多个 field。', cmd: 'hset user:1 name "Tom" age 20' },
  { title: '获取字段值', category: 'Hash 哈希', cmd: 'hget user:1 name' },
  { title: '获取全部字段', category: 'Hash 哈希', cmd: 'hgetall user:1' },
  { title: '获取所有字段名 / 值', category: 'Hash 哈希', cmd: 'hkeys user:1' },
  { title: '判断字段是否存在', category: 'Hash 哈希', cmd: 'hexists user:1 name' },
  { title: '字段数值自增', category: 'Hash 哈希', cmd: 'hincrby user:1 age 1' },
  { title: '删除字段', category: 'Hash 哈希', cmd: 'hdel user:1 age' },
  { title: '只取几个字段', category: 'Hash 哈希', desc: '比 hgetall 省流量，字段多时首选。', cmd: 'hmget user:1 name age' },
  { title: '取全部字段名 / 全部值', category: 'Hash 哈希', cmd: 'hvals user:1' },
  { title: '字段数量', category: 'Hash 哈希', cmd: 'hlen user:1' },
  { title: '字段不存在才设值', category: 'Hash 哈希', desc: '避免覆盖已有数据。', cmd: 'hsetnx user:1 name Bob' },

  // ────────── List 列表 ──────────
  { title: '左侧 / 右侧插入', category: 'List 列表', desc: 'lpush 头插，rpush 尾插。', cmd: 'lpush tasks a b c' },
  { title: '左侧 / 右侧弹出', category: 'List 列表', desc: 'lpop 取头，rpop 取尾；可组合成队列/栈。', cmd: 'rpop tasks' },
  { title: '获取区间元素', category: 'List 列表', desc: '0 -1 表示全部元素。', cmd: 'lrange tasks 0 -1' },
  { title: '取指定下标元素', category: 'List 列表', cmd: 'lindex tasks 0' },
  { title: '列表长度', category: 'List 列表', cmd: 'llen tasks' },
  { title: '阻塞式弹出', category: 'List 列表', desc: '队列为空时最多阻塞 N 秒，消费者模式常用。', cmd: 'brpop tasks 5' },
  { title: '阻塞式左弹出', category: 'List 列表', desc: '与 brpop 配对使用；一次可监听多个队列。', cmd: 'blpop q1 q2 5' },
  { title: '删除指定个数的元素', category: 'List 列表', desc: 'count 为 0 表示全删，正负值决定从哪头找。', cmd: 'lrem tasks 2 a' },
  { title: '只保留区间内元素', category: 'List 列表', desc: '限制队列长度防止无限增长。', cmd: 'ltrim logs 0 99' },
  { title: '改写指定下标元素', category: 'List 列表', cmd: 'lset tasks 0 urgent' },
  { title: '原子搬到尾队列', category: 'List 列表', desc: '处理失败可回到原队列，可靠队列经典写法。', cmd: 'rpoplpush doing done' },

  // ────────── Set 集合 ──────────
  { title: '添加成员', category: 'Set 集合', desc: '自动去重，无序。', cmd: 'sadd tags redis db' },
  { title: '获取全部成员', category: 'Set 集合', cmd: 'smembers tags' },
  { title: '判断成员是否存在', category: 'Set 集合', cmd: 'sismember tags redis' },
  { title: '集合成员数量', category: 'Set 集合', cmd: 'scard tags' },
  { title: '交集', category: 'Set 集合', desc: '共同关注等场景。', cmd: 'sinter setA setB' },
  { title: '并集', category: 'Set 集合', cmd: 'sunion setA setB' },
  { title: '差集', category: 'Set 集合', cmd: 'sdiff setA setB' },
  { title: '随机弹出一个成员', category: 'Set 集合', cmd: 'spop tags' },
  { title: '删除成员', category: 'Set 集合', cmd: 'srem tags db' },
  { title: '随机取几个但不删', category: 'Set 集合', desc: '抽奖/抽样场景，count 为负时会允许重复。', cmd: 'srandmember tags 3' },
  { title: '把成员从一个集合移到另一个', category: 'Set 集合', cmd: 'smove setA setB redis' },

  // ────────── Zset 有序集合 ──────────
  { title: '添加带分数成员', category: 'Zset 有序集合', desc: '按 score 排序，排行榜首选。', cmd: 'zadd rank 100 alice 90 bob' },
  { title: '按分数区间取成员', category: 'Zset 有序集合', desc: 'withscores 连带分数一起返回。', cmd: 'zrange rank 0 -1 withscores' },
  { title: '逆序取（高分在前）', category: 'Zset 有序集合', cmd: 'zrevrange rank 0 9 withscores' },
  { title: '取某成员排名', category: 'Zset 有序集合', cmd: 'zrank rank alice' },
  { title: '按分数区间统计数量', category: 'Zset 有序集合', desc: '支持 (90 开区间写法。', cmd: 'zcount rank 90 100' },
  { title: '成员分数自增', category: 'Zset 有序集合', cmd: 'zincrby rank 5 alice' },
  { title: '删除成员', category: 'Zset 有序集合', cmd: 'zrem rank bob' },
  { title: '取某成员的分数', category: 'Zset 有序集合', cmd: 'zscore rank alice' },
  { title: '成员总数', category: 'Zset 有序集合', cmd: 'zcard rank' },
  { title: '按分数区间取（可分页）', category: 'Zset 有序集合', desc: 'limit 偏移量 数量，做榜单分页就用这条。', cmd: 'zrangebyscore rank 90 100 withscores limit 0 10' },
  { title: '按字典序取区间', category: 'Zset 有序集合', desc: '成员分数全为 1 时，可用 [a (b 做前缀检索。', cmd: 'zrangebylex dict [a (b' },
  { title: '按排名区间删除', category: 'Zset 有序集合', desc: '定期修剪榜单尾部。', cmd: 'zremrangebyrank rank 0 9' },
  { title: '弹出分数最高的 N 个', category: 'Zset 有序集合', desc: 'zpopmin 对应取最低，常用于延时队列。', cmd: 'zpopmax rank 2' },

  // ────────── 事务与发布订阅 ──────────
  { title: '开启事务', category: '事务与发布订阅', desc: '之后命令入队，exec 一次性原子执行。', cmd: 'multi' },
  { title: '提交事务', category: '事务与发布订阅', cmd: 'exec' },
  { title: '取消事务', category: '事务与发布订阅', cmd: 'discard' },
  { title: '发布消息', category: '事务与发布订阅', desc: '向频道广播一条消息。', cmd: 'publish news "hello"' },
  { title: '订阅频道', category: '事务与发布订阅', cmd: 'subscribe news' },
  { title: '按模式订阅', category: '事务与发布订阅', desc: 'news.* 可一次订阅一整组频道。', cmd: 'psubscribe news.*' },
  { title: '监视键（乐观锁）', category: '事务与发布订阅', desc: 'watch 后若在 exec 前该键被别人改过，事务不执行。', cmd: 'watch balance' },
  { title: '取消监视', category: '事务与发布订阅', cmd: 'unwatch' },
  { title: '查看当前活跃频道', category: '事务与发布订阅', cmd: 'pubsub channels' },

  // ────────── 性能与运维（排查卡顿、内存、连不上这类现场问题） ──────────
  { title: '看内存使用与淘汰策略', category: '性能与运维', cmd: 'info memory' },
  { title: '查当前内存配置', category: '性能与运维', cmd: 'config get maxmemory' },
  { title: '改内存淘汰策略', category: '性能与运维', desc: '缓存场景常用 allkeys-lru；重启后失效，需写进配置文件。', cmd: 'config set maxmemory-policy allkeys-lru' },
  { title: '看单个键占多少内存', category: '性能与运维', cmd: 'memory usage user:1' },
  { title: '列出当前连接', category: '性能与运维', desc: '看空闲时长、输入输出量与来源地址。', cmd: 'client list' },
  { title: '查慢查询列表', category: '性能与运维', desc: '配合 slowlog-log-slower-than 阀值定位卡顿命令。', cmd: 'slowlog get 10' },
  { title: '实时打印到达的命令', category: '性能与运维', desc: '高危：monitor 自身很吃性能，看完立刻退出。', cmd: 'monitor' },
  { title: '后台持久化', category: '性能与运维', desc: 'bgsave 叉子进程落盘；save 会阻塞主线程，线上不要用。', cmd: 'bgsave' },
  { title: '扫描大键', category: '性能与运维', desc: '在主机 shell 里跑，找出口令最耗时的大 key。', cmd: 'redis-cli --bigkeys' },
  { title: '测往返延迟', category: '性能与运维', desc: '同样在 shell 里跑，连续采样 ping 耗时。', cmd: 'redis-cli --latency' },
  { title: '无阻塞按模式扫键', category: '性能与运维', desc: '封装 scan 循环，比 keys 安全。', cmd: 'redis-cli --scan --pattern "user:*"' }
];
