// SQL 语法大全：纯本地模板库，不连接数据库、不执行 SQL。
// 主体语法以 Oracle 为主，附 MySQL / 金仓 / 达梦 完整差异写法。
const tools = require('../../../data/tools');
const storage = require('../../../utils/storage');

// ========== 分类列表（"全部" 为固定首项） ==========
const categories = [
  '全部', '基础查询', '排序与分页', '聚合与分组', '窗口函数',
  '插入数据', '更新数据', '删除数据', '表操作', '连接查询',
  '联合与集合', '子查询', '索引操作', '视图操作', '序列与自增',
  '事务控制', '常用函数', '高级操作'
];

// ========== 数据库单字母到全称的映射（供 UI 展示使用） ==========
const dbNames = {
  O: 'Oracle',
  M: 'MySQL',
  K: '金仓',
  D: '达梦'
};

// ========== 数据库筛选选项（picker 下拉使用） ==========
const dbFilterOptions = [
  { id: 'all', label: '全部' },
  { id: 'O', label: 'Oracle' },
  { id: 'M', label: 'MySQL' },
  { id: 'K', label: '金仓' },
  { id: 'D', label: '达梦' }
];

// ========== 将 SQL 文本完全相同的 alt 项合并为一组 ==========
// 输入：dbAlts 原始列表（可能多条重复 SQL），dbNames 映射表
// 输出：合并后的 group 列表，每个 group 含 dbs（多图标）、sql、label（多名称拼接）、key（唯一标识）
const dbOrder = ['O', 'M', 'K', 'D'];
function mergeAltsBySql(alts, names) {
  const groups = [];
  (alts || []).forEach(alt => {
    let existing = null;
    for (let i = 0; i < groups.length; i++) {
      if (groups[i].sql === alt.sql) { existing = groups[i]; break; }
    }
    if (existing) {
      if (existing.dbs.indexOf(alt.db) === -1) existing.dbs.push(alt.db);
    } else {
      groups.push({ dbs: [alt.db], sql: alt.sql });
    }
  });
  groups.forEach(g => {
    g.dbs.sort((a, b) => dbOrder.indexOf(a) - dbOrder.indexOf(b));
    g.label = g.dbs.map(d => names[d]).join(' / ');
    g.key = g.dbs.join('-');
  });
  return groups;
}

// ========== SQL 语句数据 ==========
// dbs: 该语法适用的数据库  O=Oracle M=MySQL K=金仓 D=达梦
// dbAlts: 其他数据库的完整 SQL 写法
const statements = [

  // ────────── 基础查询 ──────────
  { id: 'basic-1', title: '查询全部列', category: '基础查询',
    desc: '查询表中所有字段和记录，生产环境建议明确列出需要的字段。',
    sql: 'SELECT *\nFROM table_name;',
    dbs: ['O','M','K','D'] },
  { id: 'basic-2', title: '查询指定列', category: '基础查询',
    desc: '只查询需要的字段，减少数据传输量。',
    sql: 'SELECT id, name, status\nFROM table_name;',
    dbs: ['O','M','K','D'] },
  { id: 'basic-3', title: '去重查询 DISTINCT', category: '基础查询',
    desc: '去除查询结果中的重复行。',
    sql: 'SELECT DISTINCT status\nFROM table_name;',
    dbs: ['O','M','K','D'] },
  { id: 'basic-4', title: '列别名 AS', category: '基础查询',
    desc: '为查询结果列指定可读性更强的别名。',
    sql: "SELECT name AS 姓名,\n       salary * 12 AS 年薪\nFROM emp;",
    dbs: ['O','M','K','D'] },
  { id: 'basic-5', title: '等值条件查询', category: '基础查询',
    desc: '使用 WHERE 子句按精确条件筛选记录。',
    sql: 'SELECT * FROM emp\nWHERE status = 1;',
    dbs: ['O','M','K','D'] },
  { id: 'basic-6', title: '范围条件 BETWEEN', category: '基础查询',
    desc: '查询某列值在指定范围内的记录（含边界值）。',
    sql: 'SELECT * FROM emp\nWHERE salary BETWEEN 5000 AND 10000;',
    dbs: ['O','M','K','D'] },
  { id: 'basic-7', title: 'IN 条件查询', category: '基础查询',
    desc: '查询某列值在指定列表中的记录。',
    sql: "SELECT * FROM emp\nWHERE deptno IN (10, 20, 30);",
    dbs: ['O','M','K','D'] },
  { id: 'basic-8', title: '模糊查询 LIKE', category: '基础查询',
    desc: '使用 % 匹配任意多个字符，_ 匹配单个字符。',
    sql: "SELECT * FROM emp\nWHERE ename LIKE '张%';   -- 以'张'开头\n-- WHERE ename LIKE '%三';  -- 以'三'结尾\n-- WHERE ename LIKE '%李%'; -- 包含'李'",
    dbs: ['O','M','K','D'] },
  { id: 'basic-9', title: '空值判断 IS NULL', category: '基础查询',
    desc: '查询某列为空或不为空的记录。',
    sql: 'SELECT * FROM emp\nWHERE comm IS NULL;\n-- WHERE comm IS NOT NULL;',
    dbs: ['O','M','K','D'] },
  { id: 'basic-10', title: '多条件 AND / OR', category: '基础查询',
    desc: 'AND 取交集，OR 取并集，NOT 取反。',
    sql: "SELECT * FROM emp\nWHERE deptno = 10 AND salary > 5000;\n\nSELECT * FROM emp\nWHERE deptno = 10 OR deptno = 20;",
    dbs: ['O','M','K','D'] },
  { id: 'basic-11', title: '列运算', category: '基础查询',
    desc: '在 SELECT 中对数值列进行加减运算。',
    sql: 'SELECT ename, salary + bonus AS 总收入\nFROM emp;',
    dbs: ['O','M','K','D'] },
  { id: 'basic-12', title: 'ESCAPE 转义模糊查询', category: '基础查询',
    desc: '当查询内容包含 % 或 _ 时，用 ESCAPE 指定转义字符。',
    sql: "SELECT * FROM emp\nWHERE ename LIKE '%30\\%%' ESCAPE '\\';",
    dbs: ['O','M','K','D'] },

  // ────────── 排序与分页 ──────────
  { id: 'sort-1', title: 'ORDER BY 升序/降序', category: '排序与分页',
    desc: 'ASC 升序（默认），DESC 降序。',
    sql: 'SELECT * FROM emp ORDER BY hiredate ASC;\nSELECT * FROM emp ORDER BY salary DESC;',
    dbs: ['O','M','K','D'] },
  { id: 'sort-2', title: '多列排序', category: '排序与分页',
    desc: '先按第一列排序，相同时再按第二列排序。',
    sql: 'SELECT * FROM emp\nORDER BY deptno ASC, salary DESC;',
    dbs: ['O','M','K','D'] },
  { id: 'sort-3', title: '限制返回行数', category: '排序与分页',
    desc: '限制查询结果返回的行数，各数据库写法不同。',
    sql: '-- Oracle 使用 ROWNUM 伪列\nSELECT * FROM emp\nWHERE ROWNUM <= 10;',
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: 'SELECT * FROM emp\nLIMIT 10;' },
      { db: 'K', sql: '-- 金仓两种写法都支持\nSELECT * FROM emp LIMIT 10;' },
      { db: 'D', sql: '-- 达梦两种写法都支持\nSELECT * FROM emp LIMIT 10;' }
    ] },
  { id: 'sort-4', title: '分页查询', category: '排序与分页',
    desc: '取第 11~20 条记录，各数据库分页语法不同。',
    sql: '-- Oracle 经典三层嵌套分页\nSELECT * FROM (\n  SELECT t.*, ROWNUM rn FROM (\n    SELECT * FROM emp ORDER BY salary DESC\n  ) t WHERE ROWNUM <= 20\n) WHERE rn > 10;',
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: 'SELECT * FROM emp\nORDER BY salary DESC\nLIMIT 10 OFFSET 10;' },
      { db: 'K', sql: 'SELECT * FROM emp\nORDER BY salary DESC\nLIMIT 10 OFFSET 10;' },
      { db: 'D', sql: '-- 达梦支持 LIMIT OFFSET\nSELECT * FROM emp\nORDER BY salary DESC\nLIMIT 10 OFFSET 10;\n\n-- 也支持 Oracle 12c 写法\nSELECT * FROM emp ORDER BY salary DESC\nOFFSET 10 ROWS FETCH NEXT 10 ROWS ONLY;' }
    ] },
  { id: 'sort-5', title: 'Oracle 12c OFFSET FETCH', category: '排序与分页',
    desc: 'Oracle 12c+ 标准分页语法，更简洁。',
    sql: 'SELECT * FROM emp\nORDER BY salary DESC\nOFFSET 10 ROWS\nFETCH NEXT 10 ROWS ONLY;',
    dbs: ['O'] },
  { id: 'sort-6', title: '取排序后第一条', category: '排序与分页',
    desc: '获取某列最大（或最小）值对应的完整记录。',
    sql: 'SELECT * FROM (\n  SELECT * FROM emp ORDER BY salary DESC\n) WHERE ROWNUM <= 1;',
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: 'SELECT * FROM emp\nORDER BY salary DESC\nLIMIT 1;' },
      { db: 'K', sql: 'SELECT * FROM emp\nORDER BY salary DESC\nLIMIT 1;' },
      { db: 'D', sql: 'SELECT * FROM emp\nORDER BY salary DESC\nLIMIT 1;' }
    ] },

  // ────────── 聚合与分组 ──────────
  { id: 'agg-1', title: 'COUNT 统计数量', category: '聚合与分组',
    desc: 'COUNT(*) 统计全部行，COUNT(列名) 统计非空行。',
    sql: 'SELECT COUNT(*) AS 总行数,\n       COUNT(comm) AS 有佣金人数,\n       COUNT(DISTINCT deptno) AS 部门数\nFROM emp;',
    dbs: ['O','M','K','D'] },
  { id: 'agg-2', title: 'SUM / AVG / MAX / MIN', category: '聚合与分组',
    desc: '对数值列求和、均值、最大最小值。',
    sql: 'SELECT SUM(salary) AS 工资总额,\n       AVG(salary) AS 平均工资,\n       MAX(salary) AS 最高工资,\n       MIN(salary) AS 最低工资\nFROM emp;',
    dbs: ['O','M','K','D'] },
  { id: 'agg-3', title: 'GROUP BY 分组统计', category: '聚合与分组',
    desc: '按某列分组后对每组做聚合。SELECT 只能出现分组列和聚合函数。',
    sql: 'SELECT deptno, COUNT(*) AS 人数,\n       AVG(salary) AS 平均工资\nFROM emp GROUP BY deptno;',
    dbs: ['O','M','K','D'] },
  { id: 'agg-4', title: 'HAVING 过滤分组', category: '聚合与分组',
    desc: 'WHERE 在分组前过滤行，HAVING 在分组后过滤组。',
    sql: 'SELECT deptno, AVG(salary) AS avg_sal\nFROM emp\nGROUP BY deptno\nHAVING AVG(salary) > 5000;',
    dbs: ['O','M','K','D'] },
  { id: 'agg-5', title: '完整分组查询流程', category: '聚合与分组',
    desc: '执行顺序：WHERE → GROUP BY → HAVING → ORDER BY。',
    sql: "SELECT deptno, AVG(salary) AS avg_sal\nFROM emp\nWHERE job = 'CLERK'\nGROUP BY deptno\nHAVING AVG(salary) > 3000\nORDER BY avg_sal DESC;",
    dbs: ['O','M','K','D'] },
  { id: 'agg-6', title: '按年份分组统计', category: '聚合与分组',
    desc: 'Oracle 用 EXTRACT 提取日期部分，MySQL 用 YEAR()。',
    sql: 'SELECT EXTRACT(YEAR FROM hiredate) AS 入职年份,\n       COUNT(*) AS 人数\nFROM emp\nGROUP BY EXTRACT(YEAR FROM hiredate);',
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: 'SELECT YEAR(hiredate) AS 入职年份,\n       COUNT(*) AS 人数\nFROM emp\nGROUP BY YEAR(hiredate);' },
      { db: 'K', sql: '-- 金仓兼容两种写法\nSELECT YEAR(hiredate) AS 入职年份,\n       COUNT(*) AS 人数\nFROM emp\nGROUP BY YEAR(hiredate);' },
      { db: 'D', sql: '-- 达梦兼容两种写法\nSELECT YEAR(hiredate) AS 入职年份,\n       COUNT(*) AS 人数\nFROM emp\nGROUP BY YEAR(hiredate);' }
    ] },
  { id: 'agg-7', title: '分组计算差值', category: '聚合与分组',
    desc: '在 GROUP BY 分组内使用多个聚合函数进行复合计算。',
    sql: 'SELECT deptno,\n       MAX(salary) - MIN(salary) AS 薪资差距,\n       SUM(salary) AS 薪资总额\nFROM emp GROUP BY deptno;',
    dbs: ['O','M','K','D'] },
  { id: 'agg-8', title: '查找重复数据', category: '聚合与分组',
    desc: '按业务字段分组，筛选出现次数大于 1 的记录。',
    sql: 'SELECT name, COUNT(*) AS cnt\nFROM table_name\nGROUP BY name\nHAVING COUNT(*) > 1;',
    dbs: ['O','M','K','D'] },

  // ────────── 窗口函数 ──────────
  { id: 'win-1', title: 'ROW_NUMBER 行号', category: '窗口函数',
    desc: '为每行分配唯一递增序号，不处理并列。',
    sql: 'SELECT ename, salary,\n  ROW_NUMBER() OVER(ORDER BY salary DESC) AS 序号\nFROM emp;',
    dbs: ['O','M','K','D'] },
  { id: 'win-2', title: 'RANK / DENSE_RANK 排名', category: '窗口函数',
    desc: 'RANK 并列跳号(1,1,3)，DENSE_RANK 不跳号(1,1,2)。',
    sql: 'SELECT ename, salary,\n  RANK() OVER(ORDER BY salary DESC) AS 排名,\n  DENSE_RANK() OVER(ORDER BY salary DESC) AS 密集排名\nFROM emp;',
    dbs: ['O','M','K','D'] },
  { id: 'win-3', title: 'NTILE 分组编号', category: '窗口函数',
    desc: '将结果集平均分为指定组数，返回组号。',
    sql: 'SELECT ename, salary,\n  NTILE(4) OVER(ORDER BY salary DESC) AS 四分位\nFROM emp;',
    dbs: ['O','M','K','D'] },
  { id: 'win-4', title: 'PARTITION BY 分区排名', category: '窗口函数',
    desc: '按某列分区后在每个分区内独立排名。',
    sql: 'SELECT ename, deptno, salary,\n  RANK() OVER(\n    PARTITION BY deptno\n    ORDER BY salary DESC\n  ) AS 部门内排名\nFROM emp;',
    dbs: ['O','M','K','D'] },
  { id: 'win-5', title: 'SUM OVER 窗口求和', category: '窗口函数',
    desc: '不改变行数，在每行上显示总计或分组合计。',
    sql: 'SELECT ename, salary,\n  SUM(salary) OVER() AS 全公司总额,\n  SUM(salary) OVER(PARTITION BY deptno) AS 部门总额\nFROM emp;',
    dbs: ['O','M','K','D'] },
  { id: 'win-6', title: '分区取最新一条（去重场景）', category: '窗口函数',
    desc: '按某列分区、按时间排序，取每组最新一条记录。',
    sql: 'SELECT * FROM (\n  SELECT t.*,\n    ROW_NUMBER() OVER(\n      PARTITION BY id\n      ORDER BY update_time DESC\n    ) rn\n  FROM table_name t\n) WHERE rn = 1;',
    dbs: ['O','M','K','D'] },

  // ────────── 插入数据 ──────────
  { id: 'ins-1', title: '插入单行数据', category: '插入数据',
    desc: '显式指定列名和对应值，推荐写法。',
    sql: "INSERT INTO emp (ename, job, salary)\nVALUES ('张三', 'CLERK', 5000);",
    dbs: ['O','M','K','D'] },
  { id: 'ins-2', title: '插入全部列', category: '插入数据',
    desc: '按表结构顺序依次提供所有列的值。',
    sql: "INSERT INTO emp\nVALUES (1001, '张三', 'CLERK', 10, SYSDATE, 5000, NULL);",
    dbs: ['O','M','K','D'] },
  { id: 'ins-3', title: '批量插入多行', category: '插入数据',
    desc: '一次插入多行数据，各数据库写法不同。',
    sql: "-- Oracle 使用 INSERT ALL\nINSERT ALL\n  INTO emp (ename, job) VALUES ('张三', 'CLERK')\n  INTO emp (ename, job) VALUES ('李四', 'MANAGER')\nSELECT 1 FROM DUAL;",
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: "INSERT INTO emp (ename, job) VALUES\n  ('张三', 'CLERK'),\n  ('李四', 'MANAGER');" },
      { db: 'K', sql: "INSERT INTO emp (ename, job) VALUES\n  ('张三', 'CLERK'),\n  ('李四', 'MANAGER');" },
      { db: 'D', sql: "INSERT INTO emp (ename, job) VALUES\n  ('张三', 'CLERK'),\n  ('李四', 'MANAGER');" }
    ] },
  { id: 'ins-4', title: 'INSERT SELECT 从其他表插入', category: '插入数据',
    desc: '将查询结果直接插入目标表，适合数据迁移和备份。',
    sql: 'INSERT INTO emp_backup\nSELECT * FROM emp WHERE deptno = 10;',
    dbs: ['O','M','K','D'] },
  { id: 'ins-5', title: 'MERGE 存在则更新不存在则插入', category: '插入数据',
    desc: '根据匹配条件决定插入还是更新。',
    sql: "MERGE INTO emp t1\nUSING (SELECT '张三' AS ename FROM DUAL) t2\nON (t1.ename = t2.ename)\nWHEN MATCHED THEN\n  UPDATE SET t1.salary = 8000\nWHEN NOT MATCHED THEN\n  INSERT (ename, salary) VALUES (t2.ename, 6000);",
    dbs: ['O','K','D'],
    dbAlts: [
      { db: 'M', sql: "-- MySQL 使用 ON DUPLICATE KEY UPDATE\nINSERT INTO emp (ename, salary)\nVALUES ('张三', 6000)\nON DUPLICATE KEY UPDATE salary = 8000;" }
    ] },
  { id: 'ins-6', title: '插入当前日期', category: '插入数据',
    desc: '获取当前系统日期并插入，各数据库函数不同。',
    sql: "INSERT INTO emp (ename, hiredate)\nVALUES ('张三', SYSDATE);",
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: "INSERT INTO emp (ename, hiredate)\nVALUES ('张三', NOW());" },
      { db: 'K', sql: "-- 金仓 SYSDATE 和 NOW() 均支持\nINSERT INTO emp (ename, hiredate)\nVALUES ('张三', SYSDATE);" },
      { db: 'D', sql: "-- 达梦 SYSDATE 和 NOW() 均支持\nINSERT INTO emp (ename, hiredate)\nVALUES ('张三', SYSDATE);" }
    ] },
  { id: 'ins-7', title: '自增列插入', category: '插入数据',
    desc: '各数据库实现自增列的方式不同。',
    sql: "-- Oracle 使用序列\nINSERT INTO emp (id, ename)\nVALUES (seq_emp.NEXTVAL, '张三');",
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: "-- MySQL AUTO_INCREMENT 自动处理\nINSERT INTO emp (ename)\nVALUES ('张三');" },
      { db: 'K', sql: "-- 金仓支持序列\nINSERT INTO emp (id, ename)\nVALUES (seq_emp.NEXTVAL, '张三');" },
      { db: 'D', sql: "-- 达梦支持序列\nINSERT INTO emp (id, ename)\nVALUES (seq_emp.NEXTVAL, '张三');" }
    ] },

  // ────────── 更新数据 ──────────
  { id: 'upd-1', title: '条件更新多列', category: '更新数据',
    desc: '同时修改多个字段，用逗号分隔。',
    sql: "UPDATE emp\nSET salary = 8000, status = 1\nWHERE id = 1001;",
    dbs: ['O','M','K','D'] },
  { id: 'upd-2', title: '基于原值更新', category: '更新数据',
    desc: '新值 = 旧值 + 表达式，常用于累加计数。',
    sql: 'UPDATE emp\nSET salary = salary + 1000\nWHERE deptno = 10;',
    dbs: ['O','M','K','D'] },
  { id: 'upd-3', title: '更新为当前日期', category: '更新数据',
    desc: 'Oracle 用 SYSDATE，MySQL 用 CURRENT_DATE。',
    sql: 'UPDATE emp\nSET hiredate = SYSDATE\nWHERE id = 1001;',
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: 'UPDATE emp\nSET hiredate = CURRENT_DATE\nWHERE id = 1001;' },
      { db: 'K', sql: 'UPDATE emp\nSET hiredate = SYSDATE\nWHERE id = 1001;' },
      { db: 'D', sql: 'UPDATE emp\nSET hiredate = SYSDATE\nWHERE id = 1001;' }
    ] },
  { id: 'upd-4', title: '条件分支更新 CASE', category: '更新数据',
    desc: '根据不同条件设置不同的更新值。',
    sql: "UPDATE emp SET salary = CASE\n  WHEN job = 'MANAGER'  THEN salary * 1.2\n  WHEN job = 'CLERK'    THEN salary * 1.1\n  ELSE salary * 1.05\nEND;",
    dbs: ['O','M','K','D'] },
  { id: 'upd-5', title: '字符串拼接更新', category: '更新数据',
    desc: '在原有值后追加内容，拼接语法各库不同。',
    sql: "UPDATE emp\nSET ename = ename || '（已离职）'\nWHERE status = 0;",
    dbs: ['O','K','D'],
    dbAlts: [
      { db: 'M', sql: "UPDATE emp\nSET ename = CONCAT(ename, '（已离职）')\nWHERE status = 0;" }
    ] },
  { id: 'upd-6', title: '子查询关联更新', category: '更新数据',
    desc: '根据另一张表的关联数据更新当前表字段。',
    sql: "UPDATE emp a\nSET salary = (\n  SELECT new_sal FROM emp_adjust b\n  WHERE a.id = b.id\n)\nWHERE EXISTS (\n  SELECT 1 FROM emp_adjust b\n  WHERE a.id = b.id\n);",
    dbs: ['O','M','K','D'] },

  // ────────── 删除数据 ──────────
  { id: 'del-1', title: '条件删除', category: '删除数据',
    desc: '按 WHERE 条件删除指定记录。',
    sql: 'DELETE FROM emp\nWHERE id = 1001;',
    dbs: ['O','M','K','D'] },
  { id: 'del-2', title: '子查询条件删除', category: '删除数据',
    desc: '根据另一张表的数据确定删除范围。',
    sql: "DELETE FROM emp\nWHERE deptno IN (\n  SELECT deptno FROM dept WHERE location = '北京'\n);",
    dbs: ['O','M','K','D'] },
  { id: 'del-3', title: 'EXISTS 关联删除', category: '删除数据',
    desc: '根据关联表条件删除，各库写法不同。',
    sql: 'DELETE FROM emp a\nWHERE EXISTS (\n  SELECT 1 FROM dept b\n  WHERE a.deptno = b.deptno\n    AND b.status = 0\n);',
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: 'DELETE a FROM emp a\nINNER JOIN dept b ON a.deptno = b.deptno\nWHERE b.status = 0;' }
    ] },
  { id: 'del-4', title: 'TRUNCATE 清空表', category: '删除数据',
    desc: '删除全部数据并重置自增/序列，速度快但不可回滚。',
    sql: 'TRUNCATE TABLE emp;',
    dbs: ['O','M','K','D'] },
  { id: 'del-5', title: '删除前 N 条', category: '删除数据',
    desc: '限制删除行数，各数据库写法不同。',
    sql: '-- Oracle 使用 ROWNUM\nDELETE FROM emp\nWHERE ROWNUM <= 10;',
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: 'DELETE FROM emp\nLIMIT 10;' }
    ] },
  { id: 'del-6', title: '日期条件删除', category: '删除数据',
    desc: 'Oracle 用 SYSDATE 计算日期偏移。',
    sql: '-- 删除 1 小时前的数据\nDELETE FROM emp\nWHERE hiredate < (SYSDATE - 1/24);',
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: '-- 删除 1 小时前的数据\nDELETE FROM emp\nWHERE hiredate < DATE_SUB(NOW(), INTERVAL 1 HOUR);' }
    ] },
  { id: 'del-7', title: 'Oracle 根据 rowid 删除重复数据', category: '删除数据',
    desc: '保留每组重复数据中最新的一条，删除其余。',
    sql: 'DELETE FROM emp\nWHERE rowid IN (\n  SELECT rid FROM (\n    SELECT rowid rid,\n      ROW_NUMBER() OVER(\n        PARTITION BY name\n        ORDER BY update_time DESC\n      ) rn\n    FROM emp\n  ) WHERE rn > 1\n);',
    dbs: ['O'] },

  // ────────── 表操作 ──────────
  { id: 'tbl-1', title: '复制表结构', category: '表操作',
    desc: '只复制表结构不复制数据，各数据库写法不同。',
    sql: '-- Oracle WHERE 1=0 确保不复制数据\nCREATE TABLE emp_new\nAS SELECT * FROM emp WHERE 1=0;',
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: 'CREATE TABLE emp_new\nLIKE emp;' },
      { db: 'K', sql: '-- 金仓两种写法都支持\nCREATE TABLE emp_new LIKE emp;' },
      { db: 'D', sql: '-- 达梦两种写法都支持\nCREATE TABLE emp_new\nAS SELECT * FROM emp WHERE 1=0;' }
    ] },
  { id: 'tbl-2', title: '复制表结构和数据', category: '表操作',
    desc: '常用于数据备份，新表包含源表全部数据。',
    sql: 'CREATE TABLE emp_backup\nAS SELECT * FROM emp;',
    dbs: ['O','M','K','D'] },
  { id: 'tbl-3', title: 'DROP TABLE 删除表', category: '表操作',
    desc: '删除表及其全部数据。Oracle 加 PURGE 跳过回收站。',
    sql: 'DROP TABLE emp PURGE;      -- Oracle 直接清回收站\nDROP TABLE IF EXISTS emp;  -- 存在才删除',
    dbs: ['O','M','K','D'] },
  { id: 'tbl-4', title: '新增列', category: '表操作',
    desc: '为表添加新列，Oracle 需要括号包裹。',
    sql: 'ALTER TABLE emp\nADD (email VARCHAR2(100));',
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: 'ALTER TABLE emp\nADD email VARCHAR(100);' },
      { db: 'K', sql: 'ALTER TABLE emp\nADD email VARCHAR(100);' },
      { db: 'D', sql: 'ALTER TABLE emp\nADD email VARCHAR(100);' }
    ] },
  { id: 'tbl-5', title: '删除列', category: '表操作',
    desc: '删除表中的指定列，不可恢复。',
    sql: 'ALTER TABLE emp\nDROP COLUMN email;',
    dbs: ['O','M','K','D'] },
  { id: 'tbl-6', title: '修改列类型', category: '表操作',
    desc: '修改已有列的数据类型，各数据库语法有差异。',
    sql: 'ALTER TABLE emp\nMODIFY ename VARCHAR2(200);',
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: 'ALTER TABLE emp\nMODIFY COLUMN ename VARCHAR(200);' }
    ] },
  { id: 'tbl-7', title: '重命名列/表', category: '表操作',
    desc: '修改列名或表名，各数据库语法不同。',
    sql: 'ALTER TABLE emp\nRENAME COLUMN ename TO employee_name;\n\nALTER TABLE emp\nRENAME TO employee;',
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: '-- MySQL 重命名列\nALTER TABLE emp\nCHANGE COLUMN ename employee_name VARCHAR(100);\n\n-- MySQL 重命名表\nRENAME TABLE emp TO employee;' }
    ] },
  { id: 'tbl-8', title: '添加主键/外键约束', category: '表操作',
    desc: '为表添加主键或外键约束。',
    sql: 'ALTER TABLE emp\nADD CONSTRAINT pk_emp PRIMARY KEY (id);\n\nALTER TABLE emp\nADD CONSTRAINT fk_dept\nFOREIGN KEY (deptno) REFERENCES dept(deptno);',
    dbs: ['O','M','K','D'] },
  { id: 'tbl-9', title: '删除约束', category: '表操作',
    desc: '删除约束，Oracle 统一语法，MySQL 外键单独写法。',
    sql: 'ALTER TABLE emp\nDROP CONSTRAINT fk_dept;',
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: 'ALTER TABLE emp\nDROP FOREIGN KEY fk_dept;' }
    ] },
  { id: 'tbl-10', title: '设置/取消列非空', category: '表操作',
    desc: '设置或取消列的 NOT NULL 约束。',
    sql: 'ALTER TABLE emp MODIFY ename NOT NULL;  -- 设置非空\nALTER TABLE emp MODIFY ename NULL;       -- 取消非空',
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: 'ALTER TABLE emp\nMODIFY COLUMN ename VARCHAR(100) NOT NULL;\n\nALTER TABLE emp\nMODIFY COLUMN ename VARCHAR(100) NULL;' }
    ] },

  // ────────── 连接查询 ──────────
  { id: 'join-1', title: 'INNER JOIN 内连接', category: '连接查询',
    desc: '只返回两张表中匹配的记录。',
    sql: 'SELECT a.ename, b.dname\nFROM emp a\nINNER JOIN dept b ON a.deptno = b.deptno;',
    dbs: ['O','M','K','D'] },
  { id: 'join-2', title: 'LEFT JOIN 左连接', category: '连接查询',
    desc: '返回左表全部记录，右表不匹配则补 NULL。',
    sql: 'SELECT a.ename, b.dname\nFROM emp a\nLEFT JOIN dept b ON a.deptno = b.deptno;',
    dbs: ['O','M','K','D'] },
  { id: 'join-3', title: 'Oracle 旧式 (+) 外连接', category: '连接查询',
    desc: 'Oracle 特有的旧式外连接写法，(+ 在从表一侧。',
    sql: '-- 旧式左连接\nSELECT a.ename, b.dname\nFROM emp a, dept b\nWHERE a.deptno = b.deptno(+);\n\n-- 旧式右连接\nSELECT a.ename, b.dname\nFROM emp a, dept b\nWHERE a.deptno(+) = b.deptno;',
    dbs: ['O'] },
  { id: 'join-4', title: 'FULL OUTER JOIN 全外连接', category: '连接查询',
    desc: '返回两表全部记录，不匹配的一侧补 NULL。',
    sql: 'SELECT a.ename, b.dname\nFROM emp a\nFULL OUTER JOIN dept b ON a.deptno = b.deptno;',
    dbs: ['O','K','D'],
    dbAlts: [
      { db: 'M', sql: "-- MySQL 不支持 FULL OUTER JOIN，用 UNION 模拟\nSELECT a.ename, b.dname\nFROM emp a LEFT JOIN dept b ON a.deptno = b.deptno\nUNION\nSELECT a.ename, b.dname\nFROM emp a RIGHT JOIN dept b ON a.deptno = b.deptno;" }
    ] },
  { id: 'join-5', title: '多表内连接', category: '连接查询',
    desc: '连续 JOIN 三张或更多张表。',
    sql: 'SELECT a.ename, b.dname, c.city\nFROM emp a\nINNER JOIN dept b ON a.deptno = b.deptno\nINNER JOIN location c ON b.loc_id = c.id;',
    dbs: ['O','M','K','D'] },

  // ────────── 联合与集合操作 ──────────
  { id: 'union-1', title: 'UNION 合并并去重', category: '联合与集合',
    desc: '合并两个查询结果并去除重复行。',
    sql: 'SELECT ename, deptno FROM emp\nUNION\nSELECT ename, deptno FROM emp_old;',
    dbs: ['O','M','K','D'] },
  { id: 'union-2', title: 'UNION ALL 合并不去重', category: '联合与集合',
    desc: '合并两个查询结果，保留全部行，性能更高。',
    sql: 'SELECT ename, deptno FROM emp\nUNION ALL\nSELECT ename, deptno FROM emp_old;',
    dbs: ['O','M','K','D'] },
  { id: 'union-3', title: 'INTERSECT 交集', category: '联合与集合',
    desc: '返回两个查询结果的公共部分。',
    sql: 'SELECT ename FROM emp\nINTERSECT\nSELECT ename FROM emp_old;',
    dbs: ['O','K','D'],
    dbAlts: [
      { db: 'M', sql: "-- MySQL 无 INTERSECT，用 IN 模拟\nSELECT ename FROM emp\nWHERE ename IN (\n  SELECT ename FROM emp_old\n);" }
    ] },
  { id: 'union-4', title: 'MINUS 差集', category: '联合与集合',
    desc: '返回在第一个查询中但不在第二个查询中的记录。',
    sql: 'SELECT ename FROM emp\nMINUS\nSELECT ename FROM emp_old;',
    dbs: ['O','K','D'],
    dbAlts: [
      { db: 'M', sql: "-- MySQL 无 MINUS，用 NOT IN 模拟\nSELECT ename FROM emp\nWHERE ename NOT IN (\n  SELECT ename FROM emp_old\n);" }
    ] },

  // ────────── 子查询 ──────────
  { id: 'sub-1', title: '标量子查询（单行单列）', category: '子查询',
    desc: '子查询返回单个值，用于 WHERE 条件中。',
    sql: 'SELECT * FROM emp\nWHERE salary = (\n  SELECT MAX(salary) FROM emp\n);',
    dbs: ['O','M','K','D'] },
  { id: 'sub-2', title: 'IN 子查询', category: '子查询',
    desc: '子查询返回一列多行，外层用 IN 匹配。',
    sql: "SELECT * FROM emp\nWHERE deptno IN (\n  SELECT deptno FROM dept WHERE location = '北京'\n);",
    dbs: ['O','M','K','D'] },
  { id: 'sub-3', title: 'EXISTS 存在子查询', category: '子查询',
    desc: '判断子查询是否有返回行，通常性能优于 IN。',
    sql: 'SELECT * FROM emp a\nWHERE EXISTS (\n  SELECT 1 FROM dept b\n  WHERE a.deptno = b.deptno\n);',
    dbs: ['O','M','K','D'] },
  { id: 'sub-4', title: 'NOT EXISTS 不存在子查询', category: '子查询',
    desc: '查找没有匹配关联的记录。',
    sql: 'SELECT * FROM dept a\nWHERE NOT EXISTS (\n  SELECT 1 FROM emp b\n  WHERE b.deptno = a.deptno\n);',
    dbs: ['O','M','K','D'] },
  { id: 'sub-5', title: 'FROM 中的派生表', category: '子查询',
    desc: '将子查询结果作为临时表使用，必须指定别名。',
    sql: 'SELECT * FROM (\n  SELECT ename, salary, deptno\n  FROM emp\n  WHERE salary > 5000\n) tmp\nWHERE tmp.deptno = 10;',
    dbs: ['O','M','K','D'] },
  { id: 'sub-6', title: 'WITH CTE 公用表达式', category: '子查询',
    desc: '定义可复用的临时结果集，简化复杂查询。',
    sql: 'WITH high_sal AS (\n  SELECT * FROM emp WHERE salary > 10000\n)\nSELECT * FROM high_sal\nWHERE deptno = 10;',
    dbs: ['O','M','K','D'] },

  // ────────── 索引操作 ──────────
  { id: 'idx-1', title: '创建普通/唯一/复合索引', category: '索引操作',
    desc: '为常用查询条件的列创建索引以加速检索。',
    sql: 'CREATE INDEX idx_emp_deptno ON emp(deptno);\n\nCREATE UNIQUE INDEX uk_emp_email ON emp(email);\n\nCREATE INDEX idx_emp_dept_job ON emp(deptno, job);',
    dbs: ['O','M','K','D'] },
  { id: 'idx-2', title: 'Oracle 函数索引', category: '索引操作',
    desc: '对列的函数表达式建索引，加速函数条件查询。',
    sql: 'CREATE INDEX idx_emp_upper\nON emp(UPPER(ename));',
    dbs: ['O','K','D'],
    dbAlts: [
      { db: 'M', sql: 'CREATE INDEX idx_emp_upper\nON emp((UPPER(ename)));' }
    ] },
  { id: 'idx-3', title: '删除/重建索引', category: '索引操作',
    desc: '删除或重建索引对象。',
    sql: 'DROP INDEX idx_emp_deptno;\n\nALTER INDEX idx_emp_deptno REBUILD;',
    dbs: ['O','K','D'],
    dbAlts: [
      { db: 'M', sql: 'DROP INDEX idx_emp_deptno ON emp;\n\n-- MySQL 重建索引\nALTER TABLE emp FORCE;' }
    ] },
  { id: 'idx-4', title: '查询表的索引信息', category: '索引操作',
    desc: '通过数据字典查询索引信息。',
    sql: "SELECT index_name, column_name\nFROM user_ind_columns\nWHERE table_name = 'EMP';",
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: 'SHOW INDEX FROM emp;' },
      { db: 'K', sql: "SELECT index_name, column_name\nFROM user_ind_columns\nWHERE table_name = 'EMP';" },
      { db: 'D', sql: "SELECT index_name, column_name\nFROM user_ind_columns\nWHERE table_name = 'EMP';" }
    ] },

  // ────────── 视图操作 ──────────
  { id: 'view-1', title: '创建/替换/删除视图', category: '视图操作',
    desc: '将复杂查询封装为虚拟表，简化后续使用。',
    sql: 'CREATE VIEW v_emp_dept AS\nSELECT a.ename, b.dname\nFROM emp a JOIN dept b ON a.deptno = b.deptno;\n\nCREATE OR REPLACE VIEW v_emp AS\nSELECT ename, salary FROM emp WHERE status = 1;\n\nDROP VIEW IF EXISTS v_emp;',
    dbs: ['O','M','K','D'] },
  { id: 'view-2', title: 'Oracle 创建物化视图', category: '视图操作',
    desc: '物化视图会实际存储数据并定期刷新，适合大数据量统计。',
    sql: 'CREATE MATERIALIZED VIEW mv_emp_summary\nAS SELECT deptno, COUNT(*) cnt, AVG(salary) avg_sal\nFROM emp GROUP BY deptno;',
    dbs: ['O','D'] },

  // ────────── 序列与自增 ──────────
  { id: 'seq-1', title: 'Oracle 创建序列', category: '序列与自增',
    desc: 'Oracle 使用独立序列对象生成唯一数值。',
    sql: 'CREATE SEQUENCE seq_emp\nSTART WITH 1\nINCREMENT BY 1\nNOCACHE\nNOCYCLE;',
    dbs: ['O','K','D'],
    dbAlts: [
      { db: 'M', sql: '-- MySQL 使用 AUTO_INCREMENT\nCREATE TABLE emp (\n  id INT AUTO_INCREMENT PRIMARY KEY,\n  name VARCHAR(100)\n);' }
    ] },
  { id: 'seq-2', title: 'Oracle 获取/修改/删除序列', category: '序列与自增',
    desc: 'NEXTVAL 获取下一个值，CURRVAL 获取当前值。',
    sql: 'SELECT seq_emp.NEXTVAL FROM DUAL;\nSELECT seq_emp.CURRVAL FROM DUAL;\n\nALTER SEQUENCE seq_emp INCREMENT BY 2;\nDROP SEQUENCE seq_emp;',
    dbs: ['O'] },
  { id: 'seq-3', title: 'Oracle 12c 标识列', category: '序列与自增',
    desc: 'Oracle 12c+ 支持类似 MySQL AUTO_INCREMENT 的标识列。',
    sql: 'CREATE TABLE emp (\n  id   NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,\n  name VARCHAR2(100)\n);',
    dbs: ['O'] },

  // ────────── 事务控制 ──────────
  { id: 'txn-1', title: 'COMMIT / ROLLBACK', category: '事务控制',
    desc: '提交或回滚事务。',
    sql: 'COMMIT;    -- 提交事务，持久化修改\nROLLBACK;  -- 回滚事务，撤销未提交修改',
    dbs: ['O','M','K','D'] },
  { id: 'txn-2', title: 'SAVEPOINT 保存点', category: '事务控制',
    desc: '在事务中设置保存点，可选择性回滚到该点。',
    sql: 'SAVEPOINT sp1;\n-- 执行一些操作...\nROLLBACK TO sp1;  -- 回滚到保存点',
    dbs: ['O','M','K','D'] },
  { id: 'txn-3', title: '设置事务隔离级别', category: '事务控制',
    desc: 'Oracle 默认 READ COMMITTED。',
    sql: 'SET TRANSACTION ISOLATION LEVEL\n  READ COMMITTED;',
    dbs: ['O','M','K','D'] },
  { id: 'txn-4', title: 'SELECT FOR UPDATE 行锁', category: '事务控制',
    desc: '查询时锁定行，防止其他事务修改。',
    sql: 'SELECT * FROM emp WHERE id = 1001\nFOR UPDATE;\n\n-- Oracle 11gR2+: 跳过已锁定行\nSELECT * FROM emp\nFOR UPDATE SKIP LOCKED;',
    dbs: ['O','M','K','D'] },

  // ────────── 常用函数 ──────────
  { id: 'fn-1', title: '获取当前日期时间', category: '常用函数',
    desc: '各数据库获取当前时间的函数不同。',
    sql: 'SELECT SYSDATE FROM DUAL;',
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: 'SELECT NOW();' },
      { db: 'K', sql: '-- 金仓 SYSDATE 和 NOW() 均支持\nSELECT SYSDATE FROM DUAL;' },
      { db: 'D', sql: '-- 达梦 SYSDATE 和 NOW() 均支持\nSELECT SYSDATE FROM DUAL;' }
    ] },
  { id: 'fn-2', title: '日期格式化转字符串', category: '常用函数',
    desc: '将日期转换为指定格式的字符串。',
    sql: "SELECT TO_CHAR(SYSDATE, 'yyyy-mm-dd hh24:mi:ss')\nFROM DUAL;",
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: "SELECT DATE_FORMAT(NOW(), '%Y-%m-%d %H:%i:%s');" },
      { db: 'K', sql: "SELECT TO_CHAR(SYSDATE, 'yyyy-mm-dd hh24:mi:ss')\nFROM DUAL;" },
      { db: 'D', sql: "SELECT TO_CHAR(SYSDATE, 'yyyy-mm-dd hh24:mi:ss')\nFROM DUAL;" }
    ] },
  { id: 'fn-3', title: '字符串转日期', category: '常用函数',
    desc: '将字符串按指定格式转换为日期类型。',
    sql: "SELECT TO_DATE('2025-01-01', 'yyyy-mm-dd')\nFROM DUAL;",
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: "SELECT STR_TO_DATE('2025-01-01', '%Y-%m-%d');" }
    ] },
  { id: 'fn-4', title: '空值替换 NVL / IFNULL', category: '常用函数',
    desc: '将 NULL 值替换为指定默认值。',
    sql: 'SELECT NVL(comm, 0) FROM emp;',
    dbs: ['O','K','D'],
    dbAlts: [
      { db: 'M', sql: 'SELECT IFNULL(comm, 0) FROM emp;' }
    ] },
  { id: 'fn-5', title: 'DECODE 等值判断', category: '常用函数',
    desc: 'Oracle 特有的条件表达式，类似 switch-case。',
    sql: "SELECT DECODE(job,\n  'CLERK',   '业务员',\n  'MANAGER', '经理',\n  'SALESMAN','销售',\n  '未知'\n) FROM emp;",
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: "SELECT CASE job\n  WHEN 'CLERK'   THEN '业务员'\n  WHEN 'MANAGER' THEN '经理'\n  WHEN 'SALESMAN' THEN '销售'\n  ELSE '未知'\nEND FROM emp;" }
    ] },
  { id: 'fn-6', title: 'CASE WHEN 条件表达式', category: '常用函数',
    desc: '标准 SQL 条件表达式，所有数据库通用。',
    sql: "SELECT ename,\n  CASE job\n    WHEN 'CLERK'   THEN '业务员'\n    WHEN 'MANAGER' THEN '经理'\n    ELSE '其他'\n  END AS 职位\nFROM emp;",
    dbs: ['O','M','K','D'] },
  { id: 'fn-7', title: '字符串处理函数', category: '常用函数',
    desc: '截取、替换、查找、大小写转换等常用操作。',
    sql: "SELECT SUBSTR('abcdef', 2, 3) FROM DUAL;        -- bcd\nSELECT INSTR('hello', 'll') FROM DUAL;          -- 3\nSELECT REPLACE('abc', 'a', 'e') FROM DUAL;      -- ebc\nSELECT UPPER('abc') FROM DUAL;                  -- ABC\nSELECT TRIM('  hello  ') FROM DUAL;             -- hello\nSELECT LENGTH('你好') FROM DUAL;                -- 2",
    dbs: ['O','M','K','D'] },
  { id: 'fn-8', title: 'ROUND / TRUNC 数值处理', category: '常用函数',
    desc: 'ROUND 四舍五入，TRUNC 直接截断。',
    sql: 'SELECT ROUND(123.456, 2) FROM DUAL;  -- 123.46\nSELECT TRUNC(123.456, 2) FROM DUAL;  -- 123.45',
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: 'SELECT ROUND(123.456, 2);     -- 123.46\nSELECT TRUNCATE(123.456, 2);  -- 123.45' }
    ] },
  { id: 'fn-9', title: '字符串拼接', category: '常用函数',
    desc: '将多个字符串连接在一起。',
    sql: "SELECT ename || ' - ' || job\nFROM emp;",
    dbs: ['O','K','D'],
    dbAlts: [
      { db: 'M', sql: "SELECT CONCAT(ename, ' - ', job)\nFROM emp;" }
    ] },
  { id: 'fn-10', title: '日期加减与月份差', category: '常用函数',
    desc: '日期加减月数、计算月份差、获取月末日期。',
    sql: 'SELECT ADD_MONTHS(SYSDATE, 3) AS 三个月后\nFROM DUAL;\n\nSELECT MONTHS_BETWEEN(SYSDATE, hiredate) AS 月数\nFROM emp;\n\nSELECT LAST_DAY(SYSDATE) AS 月末 FROM DUAL;',
    dbs: ['O','K','D'],
    dbAlts: [
      { db: 'M', sql: 'SELECT DATE_ADD(NOW(), INTERVAL 3 MONTH) AS 三个月后;\n\nSELECT TIMESTAMPDIFF(MONTH, hiredate, NOW()) AS 月数\nFROM emp;\n\nSELECT LAST_DAY(NOW()) AS 月末;' }
    ] },
  { id: 'fn-11', title: 'LISTAGG 分组合并', category: '常用函数',
    desc: '将同组多行值合并为一个字符串，用逗号分隔。',
    sql: "SELECT deptno,\n  LISTAGG(ename, ',') WITHIN GROUP\n    (ORDER BY ename) AS 员工列表\nFROM emp\nGROUP BY deptno;",
    dbs: ['O','K','D'],
    dbAlts: [
      { db: 'M', sql: "SELECT deptno,\n  GROUP_CONCAT(ename ORDER BY ename) AS 员工列表\nFROM emp\nGROUP BY deptno;" }
    ] },
  { id: 'fn-12', title: '正则表达式函数', category: '常用函数',
    desc: 'Oracle 提供正则匹配、替换、计数、定位函数。',
    sql: "SELECT REGEXP_REPLACE('abc123', '[0-9]', '#') FROM DUAL;\nSELECT REGEXP_COUNT('a,b,c', ',') FROM DUAL;\nSELECT REGEXP_INSTR('hello', 'llo') FROM DUAL;",
    dbs: ['O','K','D'] },

  // ────────── 高级操作 ──────────
  { id: 'adv-1', title: 'MERGE INTO 增删改合一', category: '高级操作',
    desc: '根据匹配条件执行更新、插入甚至删除。',
    sql: 'MERGE INTO emp t1\nUSING emp_src t2\nON (t1.id = t2.id)\nWHEN MATCHED THEN\n  UPDATE SET t1.name = t2.name\n  DELETE WHERE (t1.status = 0)\nWHEN NOT MATCHED THEN\n  INSERT (id, name) VALUES (t2.id, t2.name);',
    dbs: ['O','K','D'],
    dbAlts: [
      { db: 'M', sql: "-- MySQL 无 MERGE，用 ON DUPLICATE KEY\nINSERT INTO emp (id, name)\nVALUES (1, '张三')\nON DUPLICATE KEY UPDATE name = '张三';" }
    ] },
  { id: 'adv-2', title: 'Oracle 树形递归查询', category: '高级操作',
    desc: 'START WITH ... CONNECT BY PRIOR 实现层级遍历。',
    sql: "-- 向下递归（含自身）\nSELECT * FROM menu\nSTART WITH id = '100'\nCONNECT BY PRIOR id = parent_id;\n\n-- 向上递归\nSELECT * FROM menu\nSTART WITH id = '200'\nCONNECT BY PRIOR parent_id = id;",
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: "-- MySQL 8.0+ 使用 WITH RECURSIVE\nWITH RECURSIVE menu_tree AS (\n  SELECT * FROM menu WHERE id = '100'\n  UNION ALL\n  SELECT m.* FROM menu m\n  JOIN menu_tree mt ON m.parent_id = mt.id\n)\nSELECT * FROM menu_tree;" },
      { db: 'K', sql: "-- 金仓兼容 Oracle CONNECT BY\nSELECT * FROM menu\nSTART WITH id = '100'\nCONNECT BY PRIOR id = parent_id;" },
      { db: 'D', sql: "-- 达梦兼容 Oracle CONNECT BY\nSELECT * FROM menu\nSTART WITH id = '100'\nCONNECT BY PRIOR id = parent_id;" }
    ] },
  { id: 'adv-3', title: 'Oracle 数据闪回查询', category: '高级操作',
    desc: '利用 Oracle Flashback 查询历史数据。',
    sql: "-- 查询 10 分钟前的数据\nSELECT * FROM emp\nAS OF TIMESTAMP SYSDATE - 10/1440;\n\n-- 精确时间点查询\nSELECT * FROM emp\nAS OF TIMESTAMP\n  TO_DATE('2025-01-01 12:00:00',\n    'yyyy-mm-dd hh24:mi:ss');",
    dbs: ['O'] },
  { id: 'adv-4', title: 'Oracle 闪回表恢复', category: '高级操作',
    desc: '需要先启用行移动，再将表恢复到历史时间点。',
    sql: '-- 1. 开启行移动\nALTER TABLE emp ENABLE ROW MOVEMENT;\n\n-- 2. 闪回到 10 分钟前\nFLASHBACK TABLE emp\nTO TIMESTAMP SYSDATE - 10/1440;',
    dbs: ['O'] },
  { id: 'adv-5', title: '查询当前用户/数据库信息', category: '高级操作',
    desc: 'Oracle 通过 DUAL 表查询系统信息。',
    sql: "SELECT USER FROM DUAL;\nSELECT SYSDATE FROM DUAL;\nSELECT SYS_CONTEXT('USERENV','DB_NAME') FROM DUAL;",
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: 'SELECT USER();\nSELECT DATABASE();\nSELECT NOW();' }
    ] },
  { id: 'adv-6', title: 'Oracle 日期加减运算', category: '高级操作',
    desc: 'Oracle 中日期直接加减数字表示天数偏移。',
    sql: "SELECT SYSDATE + 1       AS 明天,\n       SYSDATE - 1/24     AS 一小时前,\n       SYSDATE + INTERVAL '1' HOUR AS 一小时后\nFROM DUAL;",
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: 'SELECT DATE_ADD(NOW(), INTERVAL 1 DAY)  AS 明天,\n       DATE_SUB(NOW(), INTERVAL 1 HOUR) AS 一小时前,\n       DATE_ADD(NOW(), INTERVAL 1 HOUR) AS 一小时后;' }
    ] },
  { id: 'adv-7', title: '查询表名及注释', category: '高级操作',
    desc: 'Oracle 通过数据字典视图查询表结构信息。',
    sql: "SELECT at.table_name, atc.comments\nFROM user_tables at\nLEFT JOIN all_tab_comments atc\n  ON at.table_name = atc.table_name\nWHERE atc.OWNER = '用户名';",
    dbs: ['O'],
    dbAlts: [
      { db: 'M', sql: 'SHOW TABLES;\nSHOW FULL COLUMNS FROM 表名;' }
    ] },
  { id: 'adv-8', title: 'Oracle 伪列 ROWID / ROWNUM', category: '高级操作',
    desc: 'ROWID 是行的物理地址，ROWNUM 是查询编号。',
    sql: "SELECT ROWID, ROWNUM, emp.*\nFROM emp WHERE job = 'CLERK';\n\n-- ROWNUM 应用：查工资前五\nSELECT ROWNUM, t.*\nFROM (SELECT * FROM emp ORDER BY salary DESC) t\nWHERE ROWNUM <= 5;",
    dbs: ['O'] },
  { id: 'adv-9', title: 'Oracle 分页标准写法', category: '高级操作',
    desc: '三层嵌套 + ROWNUM 实现经典分页。',
    sql: '-- 第 2 页，每页 10 条\nSELECT * FROM (\n  SELECT t.*, ROWNUM rn FROM (\n    SELECT * FROM emp ORDER BY hiredate DESC\n  ) t WHERE ROWNUM <= 20\n) WHERE rn > 10;',
    dbs: ['O'] },
  { id: 'adv-10', title: '条件赋值取最新一条', category: '高级操作',
    desc: '使用窗口函数按优先级取每组最新记录。',
    sql: "WITH ranked AS (\n  SELECT staff_id, staff_name, login_name, del_flag,\n    ROW_NUMBER() OVER (\n      PARTITION BY staff_name\n      ORDER BY\n        CASE WHEN del_flag='01' THEN 1 ELSE 2 END,\n        login_name DESC\n    ) AS rank\n  FROM d_staff_info\n)\nSELECT staff_id, staff_name\nFROM ranked WHERE rank = 1;",
    dbs: ['O','M','K','D'] }
];

// ========== 页面逻辑 ==========
// 分批渲染：首屏只送 24 张语句卡进渲染层，触底再追加（与 Linux 速查同一范式）
const BATCH = 24;

Page({
  data: {
    categories: categories,
    dbNames: dbNames,
    dbFilterOptions: dbFilterOptions,
    activeCategory: '全部',
    activeDb: 'all',
    dbPickerIndex: 0,
    keyword: '',
    statements: [],
    matchedCount: 0,
    isFavorite: false,
    totalCount: statements.length,
    showBackToTop: false,
    isSticky: false, scrollTop: 0,
    copiedSql: ''
  },

  onLoad() {
    // 分批渲染状态：全量结果留在实例上，只有前 renderCount 条进渲染层
    this._filtered = [];
    this._renderCount = BATCH;
    this.refreshFavorite();
    this.filterStatements();
  },

  onShow() {
    this.refreshFavorite();
  },

  // 刷新收藏状态
  refreshFavorite() {
    this.setData({ isFavorite: storage.isFavorite('sql') });
  },

  // 页面滚动事件：控制搜索栏 sticky 状态和回到顶部按钮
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

  // 下滑到底：追加下一批语句卡片（与 Linux 速查同一分批范式）
  onScrollToLower() {
    const total = this._filtered ? this._filtered.length : 0;
    if (this._renderCount >= total) return;
    this._renderCount = Math.min(this._renderCount + BATCH, total);
    this.applyBatch();
  },

  applyBatch() {
    const list = this._filtered || [];
    this.setData({ statements: list.slice(0, this._renderCount), matchedCount: list.length });
  },

  // 切换分类标签
  selectCategory(e) {
    this.setData({ activeCategory: e.currentTarget.dataset.category },
      () => { this.filterStatements(); });
  },

  // 切换数据库筛选（picker 下拉选中后触发）
  onDbPickerChange(e) {
    const idx = parseInt(e.detail.value, 10);
    const selected = dbFilterOptions[idx];
    this.setData({
      dbPickerIndex: idx,
      activeDb: selected ? selected.id : 'all'
    }, () => { this.filterStatements(); });
  },

  // 搜索输入
  onSearchInput(e) {
    this.setData({ keyword: e.detail.value },
      () => { this.filterStatements(); });
  },

  // 清空搜索
  clearSearch() {
    this.setData({ keyword: '' },
      () => { this.filterStatements(); });
  },

  // 过滤语句（按分类 + 数据库 + 关键词）
  // 同时为每个语句计算展示用字段：
  //   mainSql / mainDbs：当前筛选下作为主块展示的 SQL 及其适用数据库列表
  //   otherAlts：其他数据库写法列表（相同 SQL 已合并，每项含 dbs 多图标）
  filterStatements() {
    const keyword = (this.data.keyword || '').trim().toLowerCase();
    const activeDb = this.data.activeDb;
    let result = statements;

    // 按分类过滤
    if (this.data.activeCategory !== '全部') {
      result = result.filter(item => item.category === this.data.activeCategory);
    }

    // 按数据库过滤：dbs 包含选中数据库，或 dbAlts 中包含该数据库的完整写法
    if (activeDb !== 'all') {
      result = result.filter(item => {
        if (item.dbs && item.dbs.indexOf(activeDb) !== -1) return true;
        if (item.dbAlts) {
          return item.dbAlts.some(alt => alt.db === activeDb);
        }
        return false;
      });
    }

    // 按关键词过滤
    if (keyword) {
      result = result.filter(item => {
        const text = item.title + ' ' + item.category + ' ' + item.desc + ' ' + item.sql;
        const altText = (item.dbAlts || []).map(a => a.sql).join(' ');
        return (text + ' ' + altText).toLowerCase().includes(keyword);
      });
    }

    // 为每个过滤结果计算展示字段
    // 仅 activeDb === 'all' 时才展示其他数据库的差异写法；选中某个数据库时只看该数据库语法
    const enriched = result.map(item => {
      const mergedAlts = mergeAltsBySql(item.dbAlts, dbNames);
      let mainSql, mainDbs, otherAlts;

      if (activeDb === 'all') {
        // 默认：Oracle 作为主块，dbs 沿用原始共享列表，其他数据库 alt 全部展示
        mainSql = item.sql;
        mainDbs = (item.dbs || ['O']).slice();
        otherAlts = mergedAlts;
      } else if (activeDb === 'O') {
        // 显式选择 Oracle：仅展示 Oracle 主 SQL，隐藏其他数据库差异写法
        mainSql = item.sql;
        mainDbs = ['O'];
        otherAlts = [];
      } else {
        // 选中 M/K/D：仅展示该数据库语法，隐藏其他数据库差异写法
        const targetGroup = mergedAlts.find(g => g.dbs.indexOf(activeDb) !== -1);
        if (targetGroup) {
          // 该语句在 alt 中有选中数据库的写法：提升为主块（同写法的其他库图标也跟随显示）
          mainSql = targetGroup.sql;
          mainDbs = targetGroup.dbs.slice();
        } else {
          // 该语句主 SQL 与 Oracle 共享（dbs 包含选中库）：主块仅标记选中库图标
          mainSql = item.sql;
          mainDbs = [activeDb];
        }
        otherAlts = [];
      }

      return {
        id: item.id,
        title: item.title,
        category: item.category,
        desc: item.desc,
        mainSql: mainSql,
        mainDbs: mainDbs,
        otherAlts: otherAlts
      };
    });

    this._filtered = enriched;
    this._renderCount = BATCH;
    this.applyBatch();
  },

  // 复制 SQL 到剪贴板：主 SQL 和替代 SQL 复用同一个处理函数，直接从 dataset 读取文本
  copySql(e) {
    const sql = e.currentTarget.dataset.sql;
    if (!sql) return;
    storage.copyAndFlash(sql, this, 'copiedSql', 1200, sql);
  },

  // 收藏/取消收藏
  toggleFavorite() {
    const tool = tools.find(item => item.id === 'sql');
    if (!tool) {
      wx.showToast({ title: '工具配置不存在', icon: 'none' });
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
