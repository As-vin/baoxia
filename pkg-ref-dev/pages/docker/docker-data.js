// Docker 命令速查数据：分类顺序 = 日常工作流顺序（基础信息→镜像→运行→进入→日志→网络→数据卷→Compose→清理）。
// 字段：title 命令作用 | category 所属分类 | desc 补充说明（可省略）| cmd 具体命令（可省略，默认取 title）。
// cmd 中的行会被页面识别为可执行命令并支持一键复制（复制时自动剥离提示符与行内注释）。
module.exports.categories = [
  '基础信息', '镜像管理', '容器生命周期', '进入与执行', '日志与调试', '网络', '数据卷与挂载', 'Compose', '清理与系统'
];

module.exports.commands = [
  // ────────── 基础信息 ──────────
  { title: '查看版本', category: '基础信息', cmd: 'docker version' },
  { title: '查看守护进程信息', category: '基础信息', desc: '镜像/容器数量、运行时与内核信息等概览。', cmd: 'docker info' },
  { title: '搜索镜像', category: '基础信息', desc: '在 Docker Hub 查找镜像。', cmd: 'docker search nginx' },
  { title: '登录镜像仓库', category: '基础信息', desc: '私有仓库需先 login 才能 pull/push。', cmd: 'docker login registry.example.com' },
  { title: '查看命令全部参数', category: '基础信息', desc: '任何子命令后面加 --help 即可看官方说明。', cmd: 'docker run --help' },

  // ────────── 镜像管理 ──────────
  { title: '拉取镜像', category: '镜像管理', desc: '默认拉取 latest 标签；可加 :tag 指定版本。', cmd: 'docker pull nginx:1.25' },
  { title: '列出本地镜像', category: '镜像管理', cmd: 'docker images' },
  { title: '构建镜像', category: '镜像管理', desc: '-t 命名并打标签，最后的 . 表示当前目录为构建上下文。', cmd: 'docker build -t myapp:1.0 .' },
  { title: '推送镜像到仓库', category: '镜像管理', cmd: 'docker push registry/user/myapp:1.0' },
  { title: '给镜像打标签', category: '镜像管理', cmd: 'docker tag myapp:1.0 myapp:latest' },
  { title: '删除本地镜像', category: '镜像管理', cmd: 'docker rmi myapp:1.0' },
  { title: '查看镜像构建历史', category: '镜像管理', desc: '逐层显示每层大小与产生它的指令。', cmd: 'docker history myapp:1.0' },
  { title: '不用缓存重新构建', category: '镜像管理', desc: '依赖变更后重建，避免命中旧层。', cmd: 'docker build --no-cache -t myapp:1.0 .' },
  { title: '导出镜像为 tar 包', category: '镜像管理', desc: '离线环境用 save/load 搬镜像。', cmd: 'docker save -o myapp.tar myapp:1.0' },
  { title: '从 tar 包导入镜像', category: '镜像管理', cmd: 'docker load -i myapp.tar' },
  { title: '查看镜像元数据', category: '镜像管理', desc: '暴露端口、入口命令、层 ID 等。', cmd: 'docker image inspect myapp:1.0' },
  { title: '指定架构拉取', category: '镜像管理', desc: 'Apple 芯片上拉 amd64 镜像需显式指定平台。', cmd: 'docker pull --platform linux/amd64 nginx' },

  // ────────── 容器生命周期 ──────────
  { title: '创建并启动容器', category: '容器生命周期', desc: '-d 后台运行，-p 端口映射，--name 命名。', cmd: 'docker run -d --name web -p 80:80 nginx' },
  { title: '列出运行中的容器', category: '容器生命周期', desc: '加 -a 显示全部（含已停止）。', cmd: 'docker ps' },
  { title: '停止 / 启动 / 重启容器', category: '容器生命周期', cmd: 'docker stop web' },
  { title: '优雅停止（给超时时间）', category: '容器生命周期', desc: '-t 秒数内未退出则强杀，默认 10s。', cmd: 'docker stop -t 30 web' },
  { title: '删除容器', category: '容器生命周期', desc: '-f 可强制删除正在运行的容器。', cmd: 'docker rm web' },
  { title: '重命名容器', category: '容器生命周期', cmd: 'docker rename web nginx-prod' },
  { title: '暂停 / 恢复容器', category: '容器生命周期', desc: '冻结进程而非停止，用于临时释放资源。', cmd: 'docker pause web' },
  { title: '注入环境变量运行', category: '容器生命周期', desc: '-e 单个变量，多个可重复写或用 --env-file。', cmd: 'docker run -d -e MYSQL_ROOT=pwd mydb' },
  { title: '退出后自动删除容器', category: '容器生命周期', desc: '一次性任务加 --rm，跑完即清理。', cmd: 'docker run --rm myapp echo hi' },
  { title: '异常退出自动重启', category: '容器生命周期', desc: 'always 总重启；unless-stopped 手动停止后不再重启。', cmd: 'docker run -d --restart=always myapp' },
  { title: '限制 CPU 与内存', category: '容器生命周期', desc: '防止单个容器吃满主机。', cmd: 'docker run -d --cpus=1.5 -m 512m myapp' },
  { title: '使用主机网络栈', category: '容器生命周期', desc: '不做端口映射，直接占用主机端口。', cmd: 'docker run -d --network host myapp' },
  { title: '改已运行容器的重启策略', category: '容器生命周期', desc: '不用重建容器即可补 restart/内存限制。', cmd: 'docker update --restart=always web' },
  { title: '等待容器退出并取返回码', category: '容器生命周期', desc: '脚本里串后续步骤时用。', cmd: 'docker wait web' },

  // ────────── 进入与执行 ──────────
  { title: '进入运行中的容器', category: '进入与执行', desc: '-it 交互式终端；退出即结束会话。', cmd: 'docker exec -it web /bin/bash' },
  { title: '在容器内执行单条命令', category: '进入与执行', cmd: 'docker exec web ls -l /app' },
  { title: '查看容器详细配置', category: '进入与执行', desc: '-f 可过滤字段，如 {{.NetworkSettings}}。', cmd: 'docker inspect web' },
  { title: '从容器拷贝文件到主机', category: '进入与执行', cmd: 'docker cp web:/app/log.txt ./log.txt' },
  { title: '提交容器为新镜像', category: '进入与执行', desc: '把当前容器状态固化为镜像。', cmd: 'docker commit web myapp:snapshot' },
  { title: '以 root 身份进入', category: '进入与执行', desc: '容器默认用户权限不够时用；Alpine 镜像用 sh。', cmd: 'docker exec -u root -it web sh' },
  { title: '把主机文件拷进容器', category: '进入与执行', desc: '方向与上一条相反：主机 → 容器。', cmd: 'docker cp ./app.js web:/app/app.js' },

  // ────────── 日志与调试 ──────────
  { title: '查看容器日志', category: '日志与调试', cmd: 'docker logs web' },
  { title: '实时跟踪日志', category: '日志与调试', desc: '-f 类似 tail -f，--tail 指定起始行数。', cmd: 'docker logs -f --tail 100 web' },
  { title: '查看容器资源占用', category: '日志与调试', desc: '实时显示 CPU、内存、网络 IO。', cmd: 'docker stats' },
  { title: '查看容器进程', category: '日志与调试', cmd: 'docker top web' },
  { title: '查看容器事件', category: '日志与调试', desc: '滚动输出守护进程事件流。', cmd: 'docker events' },
  { title: '查看变更文件', category: '日志与调试', desc: '对比容器与镜像的差异文件。', cmd: 'docker diff web' },
  { title: '只看最近时段的日志', category: '日志与调试', desc: '--since/--until 支持 30m、1h 或具体时间。', cmd: 'docker logs --since 30m web' },
  { title: '查容器分配的 IP', category: '日志与调试', desc: '内网互连、排查端口不通时用。', cmd: "docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' web" },
  { title: '只看一次资源快照', category: '日志与调试', desc: '--no-stream 不实时刷新，便于脚本采集。', cmd: 'docker stats --no-stream' },

  // ────────── 网络 ──────────
  { title: '列出网络', category: '网络', cmd: 'docker network ls' },
  { title: '创建自定义网络', category: '网络', desc: '同网络内容器可用容器名互相访问。', cmd: 'docker network create mynet' },
  { title: '把容器接入网络', category: '网络', cmd: 'docker network connect mynet web' },
  { title: '查看网络详情', category: '网络', desc: '含已连接的容器与分配 IP。', cmd: 'docker network inspect mynet' },
  { title: '删除网络', category: '网络', cmd: 'docker network rm mynet' },
  { title: '把容器移出网络', category: '网络', cmd: 'docker network disconnect mynet web' },
  { title: '清理未使用的网络', category: '网络', desc: '只删没有任何容器接入的自定义网络。', cmd: 'docker network prune' },

  // ────────── 数据卷与挂载 ──────────
  { title: '列出数据卷', category: '数据卷与挂载', cmd: 'docker volume ls' },
  { title: '创建数据卷', category: '数据卷与挂载', cmd: 'docker volume create mydata' },
  { title: '挂载主机目录运行', category: '数据卷与挂载', desc: '-v 主机路径:容器路径，开发时用于热更新。', cmd: 'docker run -d -v /host/data:/container/data myapp' },
  { title: '查看数据卷详情', category: '数据卷与挂载', cmd: 'docker volume inspect mydata' },
  { title: '删除未使用的数据卷', category: '数据卷与挂载', desc: '谨慎：会删除所有未被引用的卷。', cmd: 'docker volume prune' },
  { title: '用命名卷挂载', category: '数据卷与挂载', desc: '不写主机路径时由 Docker 管理存放位置。', cmd: 'docker run -d -v mydata:/var/lib/mysql mysql' },
  { title: '删除指定数据卷', category: '数据卷与挂载', desc: '需先停掉引用该卷的容器。', cmd: 'docker volume rm mydata' },
  { title: '备份数据卷', category: '数据卷与挂载', desc: '起一个临时容器把卷内容打包到当前目录。', cmd: 'docker run --rm -v mydata:/data -v $PWD:/backup alpine tar czf /backup/mydata.tgz -C /data .' },

  // ────────── Compose ──────────
  { title: '启动编排（后台）', category: 'Compose', desc: '读取 docker-compose.yml，-d 后台运行。', cmd: 'docker compose up -d' },
  { title: '停止并移除编排服务', category: 'Compose', desc: '--volumes 同时删除数据卷。', cmd: 'docker compose down' },
  { title: '查看编排服务日志', category: 'Compose', cmd: 'docker compose logs -f' },
  { title: '重新构建镜像', category: 'Compose', desc: '--no-cache 禁用缓存全新构建。', cmd: 'docker compose build --no-cache' },
  { title: '在编排服务内执行命令', category: 'Compose', cmd: 'docker compose exec web sh' },
  { title: '查看编排容器状态', category: 'Compose', cmd: 'docker compose ps' },
  { title: '校验 compose 文件', category: 'Compose', desc: '渲染并检查 YAML 语法，不启动容器。', cmd: 'docker compose config -q' },
  { title: '边构建边启动', category: 'Compose', cmd: 'docker compose up -d --build' },
  { title: '只重建改动的那个服务', category: 'Compose', desc: '指定服务名，不动其他服务。', cmd: 'docker compose up -d --build web' },
  { title: '拉取编排用到的镜像', category: 'Compose', cmd: 'docker compose pull' },
  { title: '扩缩容服务实例数', category: 'Compose', desc: '需配合 scale 与多副本入口。', cmd: 'docker compose up -d --scale web=3' },
  { title: '重启单个服务', category: 'Compose', cmd: 'docker compose restart web' },
  { title: '只停不删容器', category: 'Compose', desc: 'down 会连容器一起删，stop 仅停止。', cmd: 'docker compose stop' },

  // ────────── 清理与系统 ──────────
  { title: '清理所有停止的资源', category: '清理与系统', desc: '一键删除已停容器、悬空镜像、未用网络与卷。', cmd: 'docker system prune -a' },
  { title: '查看磁盘占用', category: '清理与系统', desc: '分镜像/容器/卷展示可回收空间。', cmd: 'docker system df' },
  { title: '删除未使用的镜像', category: '清理与系统', desc: '-a 删除所有悬空/未引用镜像，慎用。', cmd: 'docker image prune -a' },
  { title: '只清理已停止的容器', category: '清理与系统', cmd: 'docker container prune' },
  { title: '清理构建缓存', category: '清理与系统', desc: '构建镜像占用的空间，清理后下次构建变慢。', cmd: 'docker builder prune' },
  { title: '连数据卷一起清理', category: '清理与系统', desc: '高危：未挂载的卷一并删除，数据不可恢复。', cmd: 'docker system prune -a --volumes' },
  { title: '停删全部容器重置环境', category: '清理与系统', desc: '本机开发环境推倒重来时用。', cmd: 'docker rm -f $(docker ps -aq)' }
];
