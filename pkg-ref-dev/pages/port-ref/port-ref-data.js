// 常用端口对照表数据：分类顺序即页面标签顺序。
// 字段：port 端口号 | proto 协议 | service 服务名 | desc 说明 | category 所属分类。
module.exports.categories = ['Web / 应用', '邮件', '文件传输', '数据库 / 缓存', '远程 / 登录', '网络 / 基础服务', '系统 / 其他'];

module.exports.ports = [
  // ────────── Web / 应用 ──────────
  { port: 80, proto: 'TCP', service: 'HTTP', category: 'Web / 应用', desc: '超文本传输，网页默认端口。' },
  { port: 443, proto: 'TCP', service: 'HTTPS', category: 'Web / 应用', desc: '加密网页，TLS/SSL。' },
  { port: 8080, proto: 'TCP', service: 'HTTP-Alt', category: 'Web / 应用', desc: '常用备用 HTTP / 代理端口。' },
  { port: 8443, proto: 'TCP', service: 'HTTPS-Alt', category: 'Web / 应用', desc: '备用 TLS 服务端口。' },
  { port: 3000, proto: 'TCP', service: 'Node/Mongo', category: 'Web / 应用', desc: '前端开发服务器、Node 应用常用。' },
  { port: 5000, proto: 'TCP', service: 'Flask/UPnP', category: 'Web / 应用', desc: 'Python Flask 开发、Windows 服务共享。' },
  { port: 8000, proto: 'TCP', service: 'Django', category: 'Web / 应用', desc: 'Django/常用开发 HTTP。' },
  { port: 9000, proto: 'TCP', service: 'SonarQube', category: 'Web / 应用', desc: 'SonarQube、PHP-FPM 常用。' },

  // ────────── 邮件 ──────────
  { port: 25, proto: 'TCP', service: 'SMTP', category: '邮件', desc: '邮件发送，服务器间中继。' },
  { port: 465, proto: 'TCP', service: 'SMTPS', category: '邮件', desc: 'SSL 加密邮件提交。' },
  { port: 587, proto: 'TCP', service: 'SMTP-Submission', category: '邮件', desc: '邮件客户端提交（STARTTLS）。' },
  { port: 110, proto: 'TCP', service: 'POP3', category: '邮件', desc: '收件，明文。' },
  { port: 995, proto: 'TCP', service: 'POP3S', category: '邮件', desc: 'SSL 加密 POP3。' },
  { port: 143, proto: 'TCP', service: 'IMAP', category: '邮件', desc: '收件协议，明文。' },
  { port: 993, proto: 'TCP', service: 'IMAPS', category: '邮件', desc: 'SSL 加密 IMAP。' },

  // ────────── 文件传输 ──────────
  { port: 20, proto: 'TCP', service: 'FTP-Data', category: '文件传输', desc: 'FTP 主动模式数据传输。' },
  { port: 21, proto: 'TCP', service: 'FTP', category: '文件传输', desc: 'FTP 控制连接。' },
  { port: 22, proto: 'TCP', service: 'SFTP/SCP', category: '文件传输', desc: 'SSH 承载的安全文件传输。' },
  { port: 69, proto: 'UDP', service: 'TFTP', category: '文件传输', desc: '简单文件传输，常用于 PXE 引导。' },
  { port: 115, proto: 'TCP', service: 'SFTP-Old', category: '文件传输', desc: '早期简单文件传输协议。' },

  // ────────── 数据库 / 缓存 ──────────
  { port: 1433, proto: 'TCP', service: 'MSSQL', category: '数据库 / 缓存', desc: 'SQL Server 默认实例。' },
  { port: 1521, proto: 'TCP', service: 'Oracle', category: '数据库 / 缓存', desc: 'Oracle 监听器。' },
  { port: 3306, proto: 'TCP', service: 'MySQL', category: '数据库 / 缓存', desc: 'MySQL / MariaDB 默认端口。' },
  { port: 5432, proto: 'TCP', service: 'PostgreSQL', category: '数据库 / 缓存', desc: 'Postgres 默认端口。' },
  { port: 6379, proto: 'TCP', service: 'Redis', category: '数据库 / 缓存', desc: 'Redis 键值缓存。' },
  { port: 27017, proto: 'TCP', service: 'MongoDB', category: '数据库 / 缓存', desc: 'MongoDB 默认端口。' },
  { port: 9200, proto: 'TCP', service: 'Elasticsearch', category: '数据库 / 缓存', desc: 'ES REST 查询接口。' },
  { port: 9300, proto: 'TCP', service: 'ES-Transport', category: '数据库 / 缓存', desc: 'ES 节点间通信。' },
  { port: 11211, proto: 'TCP', service: 'Memcached', category: '数据库 / 缓存', desc: '内存缓存服务。' },
  { port: 2181, proto: 'TCP', service: 'Zookeeper', category: '数据库 / 缓存', desc: '分布式协调服务。' },

  // ────────── 远程 / 登录 ──────────
  { port: 22, proto: 'TCP', service: 'SSH', category: '远程 / 登录', desc: '安全远程登录。' },
  { port: 23, proto: 'TCP', service: 'Telnet', category: '远程 / 登录', desc: '明文远程登录，已不推荐。' },
  { port: 3389, proto: 'TCP', service: 'RDP', category: '远程 / 登录', desc: 'Windows 远程桌面。' },
  { port: 5900, proto: 'TCP', service: 'VNC', category: '远程 / 登录', desc: '图形远程桌面。' },
  { port: 5984, proto: 'TCP', service: 'CouchDB', category: '远程 / 登录', desc: 'HTTP 数据库接口。' },
  { port: 179, proto: 'TCP', service: 'BGMP', category: '远程 / 登录', desc: '边界网关协议。' },

  // ────────── 网络 / 基础服务 ──────────
  { port: 53, proto: 'TCP/UDP', service: 'DNS', category: '网络 / 基础服务', desc: '域名解析。' },
  { port: 67, proto: 'UDP', service: 'DHCP', category: '网络 / 基础服务', desc: 'DHCP 服务端分配地址。' },
  { port: 68, proto: 'UDP', service: 'DHCP-Client', category: '网络 / 基础服务', desc: 'DHCP 客户端请求。' },
  { port: 123, proto: 'UDP', service: 'NTP', category: '网络 / 基础服务', desc: '网络时间同步。' },
  { port: 161, proto: 'UDP', service: 'SNMP', category: '网络 / 基础服务', desc: '简单网络管理协议。' },
  { port: 162, proto: 'UDP', service: 'SNMP-Trap', category: '网络 / 基础服务', desc: 'SNMP 陷阱接收。' },
  { port: 389, proto: 'TCP', service: 'LDAP', category: '网络 / 基础服务', desc: '轻量目录访问协议。' },
  { port: 636, proto: 'TCP', service: 'LDAPS', category: '网络 / 基础服务', desc: 'SSL 加密 LDAP。' },
  { port: 88, proto: 'TCP', service: 'Kerberos', category: '网络 / 基础服务', desc: 'Kerberos 认证。' },
  { port: 3478, proto: 'UDP', service: 'STUN/TURN', category: '网络 / 基础服务', desc: 'NAT 穿透辅助。' },
  { port: 1883, proto: 'TCP', service: 'MQTT', category: '网络 / 基础服务', desc: '物联网消息协议。' },
  { port: 8883, proto: 'TCP', service: 'MQTTS', category: '网络 / 基础服务', desc: 'TLS 加密 MQTT。' },

  // ────────── 系统 / 其他 ──────────
  { port: 0, proto: 'TCP/UDP', service: 'Any', category: '系统 / 其他', desc: '保留 / 通配，不用于监听。' },
  { port: 7, proto: 'TCP/UDP', service: 'Echo', category: '系统 / 其他', desc: '回显协议，用于连通性测试。' },
  { port: 9, proto: 'TCP/UDP', service: 'Discard', category: '系统 / 其他', desc: '丢弃协议。' },
  { port: 137, proto: 'UDP', service: 'NetBIOS-NS', category: '系统 / 其他', desc: 'Windows 名称服务。' },
  { port: 138, proto: 'UDP', service: 'NetBIOS-DG', category: '系统 / 其他', desc: 'Windows 数据报服务。' },
  { port: 139, proto: 'TCP', service: 'NetBIOS-SSN', category: '系统 / 其他', desc: 'Windows 会话服务 / SMB。' },
  { port: 445, proto: 'TCP', service: 'SMB', category: '系统 / 其他', desc: 'Windows 文件共享。' },
  { port: 514, proto: 'UDP', service: 'Syslog', category: '系统 / 其他', desc: '系统日志收集。' },
  { port: 515, proto: 'TCP', service: 'LPD', category: '系统 / 其他', desc: '行式打印守护进程。' },
  { port: 631, proto: 'TCP/UDP', service: 'CUPS', category: '系统 / 其他', desc: 'IPP 打印服务。' },
  { port: 953, proto: 'TCP', service: 'rndc', category: '系统 / 其他', desc: 'BIND 名称服务控制。' },
  { port: 10000, proto: 'TCP', service: 'Webmin', category: '系统 / 其他', desc: 'Webmin 系统管理面板。' }
];
