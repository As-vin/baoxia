// HTTP 状态码速查数据：分类顺序即页面标签顺序（按状态码大类分组）。
// 字段：code 状态码 | name 原因短语 | desc 含义说明 | scene 典型使用场景。
module.exports.categories = ['1xx 信息', '2xx 成功', '3xx 重定向', '4xx 客户端错误', '5xx 服务端错误'];

module.exports.codes = [
  // ────────── 1xx 信息 ──────────
  { code: 100, name: 'Continue', category: '1xx 信息', desc: '服务器已收到请求头，客户端可继续发送请求体。', scene: '大文件上传前的握手确认（Expect: 100-continue）。' },
  { code: 101, name: 'Switching Protocols', category: '1xx 信息', desc: '服务器同意切换通信协议。', scene: 'HTTP 升级为 WebSocket、HTTP/2 协商。' },
  { code: 102, name: 'Processing', category: '1xx 信息', desc: 'WebDAV 扩展，请求已接收但处理尚未完成。', scene: '批量 WebDAV 操作的处理进度提示。' },
  { code: 103, name: 'Early Hints', category: '1xx 信息', desc: '在最终响应前先行返回部分响应头（如预加载资源）。', scene: '配合 <link rel=preload> 加速首屏。' },

  // ────────── 2xx 成功 ──────────
  { code: 200, name: 'OK', category: '2xx 成功', desc: '请求成功，返回体含所需资源。', scene: '最常见的正常响应。' },
  { code: 201, name: 'Created', category: '2xx 成功', desc: '请求成功且新建了资源。', scene: 'POST 创建订单、注册用户成功后。' },
  { code: 202, name: 'Accepted', category: '2xx 成功', desc: '请求已接受，但处理尚未完成。', scene: '异步任务队列，先应答后处理。' },
  { code: 204, name: 'No Content', category: '2xx 成功', desc: '请求成功但无返回内容。', scene: '删除操作成功、心跳/预检响应。' },
  { code: 206, name: 'Partial Content', category: '2xx 成功', desc: '_range 请求_返回部分内容。', scene: '断点续传、视频分段加载。' },

  // ────────── 3xx 重定向 ──────────
  { code: 301, name: 'Moved Permanently', category: '3xx 重定向', desc: '资源永久迁移到新 URL。', scene: '域名更换、http 跳 https，浏览器会缓存。' },
  { code: 302, name: 'Found', category: '3xx 重定向', desc: '资源临时使用不同 URL。', scene: '临时跳转，不改变原地址解析。' },
  { code: 303, name: 'See Other', category: '3xx 重定向', desc: '用 GET 方法到另一 URL 获取响应。', scene: 'POST 后重定向到结果页，避免重复提交。' },
  { code: 304, name: 'Not Modified', category: '3xx 重定向', desc: '资源未修改，使用本地缓存。', scene: '协商缓存：If-None-Match/If-Modified-Since 命中。' },
  { code: 307, name: 'Temporary Redirect', category: '3xx 重定向', desc: '临时重定向且必须保持原方法。', scene: '与 302 类似，但禁止把 POST 变为 GET。' },
  { code: 308, name: 'Permanent Redirect', category: '3xx 重定向', desc: '永久重定向且必须保持原方法。', scene: '与 301 类似，但禁止方法改变。' },

  // ────────── 4xx 客户端错误 ──────────
  { code: 400, name: 'Bad Request', category: '4xx 客户端错误', desc: '请求语法或参数有误。', scene: 'JSON 格式错误、必填参数缺失。' },
  { code: 401, name: 'Unauthorized', category: '4xx 客户端错误', desc: '未认证或凭证失效。', scene: 'Token 过期、未登录访问受限接口。' },
  { code: 403, name: 'Forbidden', category: '4xx 客户端错误', desc: '已认证但无权限访问。', scene: '普通用户访问管理员资源。' },
  { code: 404, name: 'Not Found', category: '4xx 客户端错误', desc: '请求的资源不存在。', scene: 'URL 拼写错误、资源已删除。' },
  { code: 405, name: 'Method Not Allowed', category: '4xx 客户端错误', desc: '请求方法不被允许。', scene: '只支持 POST 的接口用 GET 访问。' },
  { code: 406, name: 'Not Acceptable', category: '4xx 客户端错误', desc: '无法生成符合 Accept 头的响应。', scene: '只接受 XML 却请求了 JSON。' },
  { code: 408, name: 'Request Timeout', category: '4xx 客户端错误', desc: '服务器等待请求超时。', scene: '客户端上传过慢、网络中断。' },
  { code: 409, name: 'Conflict', category: '4xx 客户端错误', desc: '请求与资源当前状态冲突。', scene: '并发更新冲突、用户名重复。' },
  { code: 410, name: 'Gone', category: '4xx 客户端错误', desc: '资源已永久删除且不再可用。', scene: '比 404 更明确：曾存在现已移除。' },
  { code: 413, name: 'Payload Too Large', category: '4xx 客户端错误', desc: '请求体超过服务器限制。', scene: '上传文件超出大小上限。' },
  { code: 415, name: 'Unsupported Media Type', category: '4xx 客户端错误', desc: '请求体格式不被支持。', scene: 'Content-Type 与接口要求不符。' },
  { code: 422, name: 'Unprocessable Entity', category: '4xx 客户端错误', desc: '语法正确但语义无法处理。', scene: '表单字段校验失败（WebDAV/Rails 常用）。' },
  { code: 429, name: 'Too Many Requests', category: '4xx 客户端错误', desc: '请求过于频繁，触发限流。', scene: '速率限制、防刷策略。' },

  // ────────── 5xx 服务端错误 ──────────
  { code: 500, name: 'Internal Server Error', category: '5xx 服务端错误', desc: '服务器发生未知错误。', scene: '代码抛异常未捕获、空指针。' },
  { code: 501, name: 'Not Implemented', category: '5xx 服务端错误', desc: '服务器不支持该请求方法。', scene: '请求了未实现的功能。' },
  { code: 502, name: 'Bad Gateway', category: '5xx 服务端错误', desc: '网关/代理从上游收到无效响应。', scene: 'Nginx 反代的后端服务挂了。' },
  { code: 503, name: 'Service Unavailable', category: '5xx 服务端错误', desc: '服务器暂时无法处理请求。', scene: '过载、维护、后端全部不可用。' },
  { code: 504, name: 'Gateway Timeout', category: '5xx 服务端错误', desc: '网关/代理等待上游超时。', scene: '后端响应过慢，代理超时中断。' },
  { code: 505, name: 'HTTP Version Not Supported', category: '5xx 服务端错误', desc: '不支持请求所用 HTTP 版本。', scene: '要求 HTTP/2 但服务器仅支持 1.1。' }
];
