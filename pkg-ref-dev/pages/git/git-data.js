// Git 命令速查数据：分类顺序 = 日常工作流顺序（配置→初始化/克隆→拉取→查看→新增→提交→分支→上传→撤销→标签→贮藏）。
// 字段：title 命令作用 | category 所属分类 | desc 补充说明（可省略）| cmd 具体命令（可省略，默认取 title）。
// cmd 中的行会被页面识别为可执行命令并支持一键复制（复制时自动剥离提示符与行内注释）。
module.exports.categories = [
  '基础与配置', '初始化与克隆', '拉取同步', '查看与差异', '新增暂存',
  '提交与注释', '分支与合并', '远程上传', '撤销与回滚', '标签', '贮藏与清理'
];

module.exports.commands = [
  // ────────── 一、基础与配置 ──────────
  { title: '显示 Git 版本', category: '基础与配置', cmd: 'git --version' },
  { title: '设置全局用户名', category: '基础与配置', desc: '提交记录里显示的作者名，安装后只需配置一次。', cmd: 'git config --global user.name "Your Name"' },
  { title: '设置全局邮箱', category: '基础与配置', cmd: 'git config --global user.email "you@example.com"' },
  { title: '查看所有生效配置', category: '基础与配置', cmd: 'git config --list' },
  { title: '查看系统级 / 全局配置', category: '基础与配置', desc: '--system 看系统级，--global 看当前用户级。', cmd: 'git config --system --list\ngit config --global --list' },
  { title: '设置默认编辑器', category: '基础与配置', cmd: 'git config --global core.editor "vim"' },
  { title: '别名：简化 status', category: '基础与配置', desc: '之后可用 git st 代替 git status。', cmd: 'git config --global alias.st status' },

  // ────────── 二、初始化与克隆 ──────────
  { title: '初始化新仓库', category: '初始化与克隆', desc: '在当前目录创建 .git；主分支名设为 main。', cmd: 'git init -b main' },
  { title: '克隆远程仓库', category: '初始化与克隆', cmd: 'git clone https://github.com/user/repo.git' },
  { title: '克隆指定分支', category: '初始化与克隆', cmd: 'git clone -b dev https://github.com/user/repo.git' },
  { title: '浅克隆（只取最近提交）', category: '初始化与克隆', desc: 'CI 加速常用；--depth 1 只拉最新一次提交。', cmd: 'git clone --depth 1 https://github.com/user/repo.git' },

  // ────────── 三、拉取同步（下载方向） ──────────
  { title: '拉取并合并', category: '拉取同步', desc: 'git pull = git fetch + git merge。', cmd: 'git pull' },
  { title: '拉取指定远端分支', category: '拉取同步', cmd: 'git pull origin main' },
  { title: '仅抓取远程更新', category: '拉取同步', desc: '不改动本地工作区，安全查看远端变化。', cmd: 'git fetch origin' },

  // ────────── 四、查看与差异 ──────────
  { title: '查看工作区状态', category: '查看与差异', desc: '查看所有文件状态；后面跟文件名可只查该文件。', cmd: 'git status' },
  { title: '查看提交历史', category: '查看与差异', desc: '--oneline 单行显示，--graph 显示分支图。', cmd: 'git log --oneline --graph' },
  { title: '查看某文件历史', category: '查看与差异', cmd: 'git log -- 路径/文件名' },
  { title: '查看未暂存的改动', category: '查看与差异', cmd: 'git diff' },
  { title: '查看已暂存的改动', category: '查看与差异', cmd: 'git diff --staged' },
  { title: '比较两个分支差异', category: '查看与差异', cmd: 'git diff main..dev' },
  { title: '追溯某行最后修改者', category: '查看与差异', desc: '定位是谁在哪次提交改了某段代码，排查问题利器。', cmd: 'git blame 路径/文件名' },

  // ────────── 五、新增暂存（工作目录 → 暂存区） ──────────
  { title: '暂存单个文件', category: '新增暂存', cmd: 'git add 文件名' },
  { title: '暂存所有改动', category: '新增暂存', cmd: 'git add .' },
  { title: '把改动移出暂存区', category: '新增暂存', desc: '新式写法，等价于旧的 git rm --cached。', cmd: 'git restore --staged 文件名' },

  // ────────── 六、提交与注释（暂存区 → 本地仓库） ──────────
  { title: '提交并写注释', category: '提交与注释', desc: '-m 后的信息即本次提交的注释说明。', cmd: 'git commit -m "feat: 描述"' },
  { title: '跳过暂存直接提交', category: '提交与注释', desc: '-a 自动提交所有已跟踪文件的改动，省去 add。', cmd: 'git commit -a -m "描述"' },
  { title: '修改上一次提交', category: '提交与注释', desc: '仅在未推送前使用；已推送的历史不要随意 amend。', cmd: 'git commit --amend -m "新的提交说明"' },

  // ────────── 七、分支与合并 ──────────
  { title: '查看所有分支', category: '分支与合并', desc: '-a 含远程分支，-r 仅远程分支。', cmd: 'git branch -a' },
  { title: '创建分支', category: '分支与合并', desc: '新建但停留在当前分支。', cmd: 'git branch feature-x' },
  { title: '切换分支', category: '分支与合并', desc: '新式命令；旧式 git checkout feature-x 亦可。', cmd: 'git switch feature-x' },
  { title: '创建并切换分支', category: '分支与合并', desc: '比 checkout -b 语义更清晰。', cmd: 'git switch -c feature-x' },
  { title: '重命名当前分支', category: '分支与合并', cmd: 'git branch -m new-name' },
  { title: '合并分支到当前分支', category: '分支与合并', cmd: 'git merge dev' },
  { title: '禁用快进合并', category: '分支与合并', desc: '保留合并记录，便于回溯特性分支来源。', cmd: 'git merge --no-ff feature-x' },
  { title: '变基到 main', category: '分支与合并', desc: '让历史线性；已推送的公共分支慎用 rebase。', cmd: 'git rebase main' },
  { title: '继续 / 跳过 / 中止变基', category: '分支与合并', desc: '解决冲突后 --continue；跳过当前提交 --skip；放弃 --abort。', cmd: 'git rebase --continue' },
  { title: '拣选某个提交', category: '分支与合并', desc: '把其它分支的单个提交应用到当前分支。', cmd: 'git cherry-pick <commit-id>' },
  { title: '删除本地分支', category: '分支与合并', desc: '-d 安全删除，-D 强制删除未合并分支。', cmd: 'git branch -d feature-x' },

  // ────────── 八、远程上传（本地仓库 → 远程） ──────────
  { title: '查看远程仓库', category: '远程上传', cmd: 'git remote -v' },
  { title: '添加远程仓库', category: '远程上传', desc: '建立远端别名 origin，之后推送无需重复输入地址。', cmd: 'git remote add origin https://github.com/user/repo.git' },
  { title: '推送到远程', category: '远程上传', cmd: 'git push origin main' },
  { title: '首次推送并建立跟踪', category: '远程上传', desc: '-u 之后可直接用 git push / git pull 无需指定分支。', cmd: 'git push -u origin main' },
  { title: '推送到指定远程分支', category: '远程上传', desc: '把本地 dev 推送到远端 develop 分支。', cmd: 'git push origin dev:develop' },
  { title: '删除远程分支', category: '远程上传', cmd: 'git push origin --delete feature-x' },

  // ────────── 九、撤销与回滚 ──────────
  { title: '丢弃工作区改动', category: '撤销与回滚', desc: '文件未提交时恢复到最近一次提交状态。', cmd: 'git restore 文件名' },
  { title: '回退到指定版本', category: '撤销与回滚', desc: '--hard 丢弃改动，--soft 保留在暂存区，--mixed 保留在工作区。', cmd: 'git reset --hard HEAD~1' },
  { title: '撤销某次提交（新提交）', category: '撤销与回滚', desc: '生成一个反向提交，不改历史，适合已推送场景。', cmd: 'git revert <commit-id>' },
  { title: '找回误删的提交', category: '撤销与回滚', desc: '操作记录里找到提交号，再 reset 回去。', cmd: 'git reflog' },
  { title: '删除未跟踪文件', category: '撤销与回滚', desc: '先 -n 预览再执行；.gitignore 命中的文件需加 -x。', cmd: 'git clean -fd' },

  // ────────── 十、标签 ──────────
  { title: '查看所有标签', category: '标签', cmd: 'git tag' },
  { title: '创建轻量标签', category: '标签', cmd: 'git tag v1.0.0' },
  { title: '创建附注标签', category: '标签', desc: '带说明与日期，推荐用于版本发布。', cmd: 'git tag -a v1.0.0 -m "release 1.0.0"' },
  { title: '推送指定标签', category: '标签', desc: 'git push 默认不推送标签，需要显式推送。', cmd: 'git push origin v1.0.0' },
  { title: '删除标签', category: '标签', cmd: 'git tag -d v1.0.0' },

  // ────────── 十一、贮藏与清理 ──────────
  { title: '贮藏当前改动', category: '贮藏与清理', desc: '临时切换任务时保存未完成的工作区改动。', cmd: 'git stash' },
  { title: '查看贮藏列表', category: '贮藏与清理', cmd: 'git stash list' },
  { title: '恢复最近一次贮藏', category: '贮藏与清理', cmd: 'git stash pop' },
  { title: '生成压缩包', category: '贮藏与清理', desc: '导出当前分支归档，用于分发或归档发布产物。', cmd: 'git archive --format=tar.gz -o repo.tar.gz HEAD' }
];
