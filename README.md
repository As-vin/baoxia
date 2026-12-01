# 藏宝侠-小工具集合 · cangbaoxia

微信小程序「藏宝侠-小工具集合」的源码仓库：**纯原生、无后端**，55 个小工具（开发工具、编码转换、文本工具、文件图片、计算工具、生活办公、学习科普、小游戏 8 大分类）全部在客户端本地运行，不上传任何用户内容。

## 导入方式

1. 用微信开发者工具「导入项目」，目录选本仓库根目录（`project.config.json` 已带 AppID 与 `packOptions.ignore`）。
2. Excel 解析器依赖 SheetJS 引擎，首次拉取代码后执行一次 `setup-excel.ps1`（Windows）或 `setup-excel.sh`（macOS/Linux），把 `xlsx.min.js` 装进 `pkg-excel/utils/`。
3. 编译即可进入首页；工具图标为文字 + 少量官方 SVG 真图，图片素材统一放在 `assets/`（项目根目录不放图片）。

## 目录速览

| 路径 | 职责 |
| --- | --- |
| `pages/index/` | 首页：抽屉式工具列表、搜索、收藏、品牌头像与打赏弹窗 |
| `pages/tools/<id>/` | 一个工具一套页面文件（含页内私有数据/引擎模块） |
| `pkg-teach/` `pkg-ref-dev/` `pkg-ref-life/` `pkg-verify/` `pkg-excel/` `pkg-travel/` `pkg-doc/` `pkg-edu/` `pkg-color/` `pkg-img/` `pkg-game/` `pkg-text/` `pkg-tcm/` | 十三个分包：**一个工具需要多页时整族放同一个包**（`pkg-teach` = 课程表生成工具四页 + 包内排课引擎/存储/编解码/文件通道/科目色板，首页只登入口页）、低频速查小抄（命令八页 / 生活词表七页）、批量核验连同规则表，以及超大引擎、大块文案或重交互工具（选图/扫码/画布），都随分包按需下载；主包只留高频小页与 hub 入口页 |
| `data/tools.js` | 工具目录与分类元数据（唯一数据源，新增工具在此登记；首页展示顺序与 `sort` 由文件末尾的 `DISPLAY_ORDER` 清单按「实用优先」统一派生） |
| `config/` | 布局/颜色/缓存 key（`app-config.js`，含 `appName`）、图标文字与颜色（`icon-config.js`） |
| `utils/` | 跨工具复用的纯函数（收藏读写、跳转、QR/哈希/diff/ZIP/EPUB/PDF 等引擎，以及两个工具共用的作息节次 `school-periods.js`）；只属于单个分包的规则表放本包 `utils/`（如 `pkg-verify/utils/verify-rules.js`、`pkg-teach/utils/plan-engine.js`），不让主包白背 |
| `tools-test/` `tests/` | node 侧回归脚本，`node tools-test/run-all.js` 一个入口跑全量 |
| `docs/` | 架构与开发文档 |

## 开发与验收

- 动手前必读 `开发设计规范.md`（**第 1 章为立项五问与 A/B/C 三档护城河判据**，以及触摸事件隔离、视觉令牌、交互体验、目录职责、回归约定）；判据可复算：`node tools-test/check-moat.js`。
- 新增工具照 `docs/新增工具开发指南.md` 的六步走（**第 0 步先过五问，一条不占不开工**）；目录与体积约定见 `docs/项目结构说明.md`。
- 功能有变化就同步 `工具介绍.md`（对外说明书）。
- 提交前跑 `node tools-test/run-all.js`，看到 `fails=0 -> ALL GREEN` 才算过；明细在 `tools-test/last-run.txt`（utf8，避开 PowerShell 中文乱码）。

## 重要提示

微信原生小程序要求在 `app.json` 显式注册页面：新增工具需建四件套页面文件、登记 `data/tools.js`（**并把 id 补进 `DISPLAY_ORDER` 清单，否则会被排到最后**）、注册 `app.json`（分包工具登在 `subPackages`），`check-syntax` 与 `check-handlers` 会自动纳入分包目录扫描。

主包硬限 2MB（项目自检按 90% = 1843KB 拦截，当前 **1357KB**）：新工具带入超大依赖或大块词表时直接建在分包，判据与固定动作见 `开发设计规范.md` 6.5 与 `docs/新增工具开发指南.md` 文末附节；`app.json` 已开 `lazyCodeLoading`（按需注入）与 `preloadRule`（首页只预下载 `pkg-ref-dev`）。
