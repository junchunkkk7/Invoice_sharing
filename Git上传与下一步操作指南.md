# Git 上传与管理员登录后的下一步操作指南

本文按当前本机实际情况编写：

- 远端仓库：<https://github.com/junchunkkk7/Invoice_sharing>，默认分支 `main`，目前是公开仓库。
- 远端 `main` 的文件直接放在仓库根目录（`README.md`、`run.py`、`auth/`、`frontend/` 等）。
- 你本机的 `D:\InvoiceDemo` 不是从该远端正常 clone 下来后继续开发得到的：它的 Git 没有本地提交，而且项目多套了一层 `Invoice_sharing-main/`，旁边还有 256 MB 的 zip。
- 本机 `D:\InvoiceDemo` 下没有配置 `user.name`、`user.email`。

> **重要：不要直接在 `D:\InvoiceDemo` 执行 `git add .`、`git commit`、`git push`。**
> 那样会把文件按 `Invoice_sharing-main/...` 的嵌套路径推到仓库，和远端现有根目录结构不一致，还很容易把 zip、数据库密码一起提交。下面的“干净 clone → 覆盖改动 → 提交”最安全。

---

## 一、上传到 Git：推荐做法

### 第 1 步：确认远端最新代码

打开 PowerShell，把远端重新 clone 到一个新目录（不要放在 `D:\InvoiceDemo` 里面）：

```powershell
cd D:\
git clone https://github.com/junchunkkk7/Invoice_sharing.git Invoice_sharing_upload
cd D:\Invoice_sharing_upload
git switch main
git pull --ff-only
```

仓库历史较大（远端约 240 MB），clone 可能需要几分钟。如果只是想先提交这次改动，也可以浅克隆：

```powershell
git clone --depth 1 --branch main https://github.com/junchunkkk7/Invoice_sharing.git Invoice_sharing_upload
```

以后要继续长期协作，建议再执行 `git fetch --unshallow` 获取完整历史。

确认处在 `main` 分支、工作区干净：

```powershell
git status
```

### 第 2 步：只复制这次真正需要的项目改动

从当前目录执行（`robocopy` 遇到不同路径时不要在末尾加反斜杠）：

```powershell
robocopy "D:\InvoiceDemo\Invoice_sharing-main" "D:\Invoice_sharing_upload" /E `
  /XD "D:\InvoiceDemo\Invoice_sharing-main\.git" `
       "D:\InvoiceDemo\Invoice_sharing-main\instance" `
       "D:\InvoiceDemo\Invoice_sharing-main\frontend\node_modules" `
       "D:\InvoiceDemo\Invoice_sharing-main\demo\环境安装\wheelhouse" `
  /XF ".env" "*.pyc" "*.zip"
```

说明：

- `robocopy` 返回码 0–7 都可能是成功，不是程序崩溃；尤其返回码 1 表示复制了文件。在 PowerShell 中看到红字时先看它是否只是提示返回码。
- 不要加 `/MIR` 或 `/MOVE`，否则可能删除 clone 里的 `.git`。
- `.env`（真实数据库密码、Flask 会话密钥）绝不能复制进要提交的仓库。
- `instance/` 是运行期上传图片，`node_modules/` 和 `wheelhouse/` 是很大的本地依赖，已被 `.gitignore` 排除，也不应该复制。
- 项目的 `.gitignore` 已更新，会忽略 `.env`、运行上传目录、`node_modules` 和离线 wheelhouse。

如果你想把两份表设计文档也放进仓库，可以另外复制到 `docs/`，不是必须：

```powershell
New-Item -ItemType Directory -Force D:\Invoice_sharing_upload\docs | Out-Null
Copy-Item "D:\InvoiceDemo\项目内发票共享平台_表设计与关系说明.md" "D:\Invoice_sharing_upload\docs\"
Copy-Item "D:\InvoiceDemo\项目内发票共享平台_建表脚本.sql" "D:\Invoice_sharing_upload\docs\"
```

最终 SQL 已有一份在项目 `migrations/invoice_sharing_schema.sql`，两份内容一致。

### 第 3 步：检查将提交什么

```powershell
cd D:\Invoice_sharing_upload
git status --short
```

应该看到 `README.md`、`run.py`、`auth/`、`tests/`、`frontend/src/...`、`static/vue/assets/...` 等是修改或新增，但**不能看到**：

- `.env`
- `node_modules/`
- `instance/`
- `demo/环境安装/wheelhouse/`
- 任何 `.zip`

再检查一次密码文件有没有被跟踪：

```powershell
git ls-files | Select-String -Pattern '(^|/)\.env$'
```

结果必须为空。`.env.example` 是模板，应该保留并提交。

设置提交作者（如果之前没配置过）：

```powershell
git config user.name "你的GitHub用户名"
git config user.email "你的GitHub绑定邮箱"
```

建议不要直接在 `main` 上提交，而是新建功能分支：

```powershell
git switch -c feat/mysql-auth
git add .
git status --short
git diff --cached --stat
```

重点确认 `.env` 仍不在暂存区：

```powershell
git diff --cached --name-only | Select-String -Pattern '^\.env$'
```

结果必须为空。

### 第 4 步：提交并推送

```powershell
git commit -m "feat: 接入 MySQL 登录注册与管理员审批流程"
git push -u origin feat/mysql-auth
```

- 第一次 push 时 Git Credential Manager 会弹出浏览器登录 GitHub，按提示授权即可。
- 不要在命令、README 或聊天里写 Personal Access Token，也不要把 token 拼进远程地址。
- 推送成功后，浏览器打开 <https://github.com/junchunkkk7/Invoice_sharing>，通常会提示创建 Pull Request，把 `feat/mysql-auth` 合并进 `main`，让组员 review 后再合并。

如果只推送自己的分支、暂时不合 `main` 也可以；组员可以在 GitHub 查看该分支的改动。

### 常见问题

**推送被拒绝（non-fast-forward）**

说明你 clone 之后远端 `main` 又有新提交。先在功能分支上变基：

```powershell
git fetch origin
git rebase origin/main
# 如果提示冲突：打开冲突文件修改，git add <文件>，再 git rebase --continue
python -m unittest discover -s tests -v
git push -u origin feat/mysql-auth
```

不要对 `main` 使用 `git push --force`。

**不小心把 `.env` 提交了**

如果还没 push：

```powershell
git rm --cached .env
git commit --amend --no-edit
```

如果已经 push 到公开仓库：立即到 MySQL 修改数据库密码，重新生成 `.env` 里的 `FLASK_SECRET_KEY`；仅删除文件不能消除 Git 历史里的旧密码。必要时让管理员清理该提交历史。

**不小心提交了大文件（zip、wheelhouse、node_modules）**

如果还没 push：

```powershell
git restore --staged <大文件或目录>
git commit --amend --no-edit
```

确认 `.gitignore` 已经生效后再提交。不要用 `--force` 覆盖别人的 `main`。

---

## 二、你现在已经用管理员登录了，接下来做什么

### 先认清当前实现到了哪一步

管理员登录成功说明：

- `invoice_sharing.user` 里有一个 `role='ADMIN'`、`account_status='ACTIVE'` 的账号；
- 密码哈希校验、Flask 会话和 `/index` 跳转正常；
- 该管理员可以给待审账号审批。

但当前**还没有管理员后台页面**：

- 管理员也会先进入原来的 `/index` 发票工作台，页面没有“待审批账号”菜单；
- 审批账号仍是在终端运行 `manage.py`；
- 页面还没有退出登录按钮，也没有修改密码页面；
- 原发票页面仍用兼容表 `user_invoice`、`shared_invoice`，还没有切到最终设计的 `invoice`、`redemption`、`point_ledger`。

所以“管理员登录成功”只代表第一条链路通了，不代表整个管理系统页面已经做好。

### 现在马上验证一遍普通用户

1. 保持 Flask 运行。打开一个**无痕窗口**或另一个浏览器（不要复用当前管理员的 Cookie），访问 <http://127.0.0.1:5000/register>。
2. 注册一个普通测试用户，例如 `team_test01`，设置只有你知道的密码。
3. 在另一个终端执行：

   ```powershell
   cd D:\InvoiceDemo\Invoice_sharing-main
   conda activate invoice-demo
   python manage.py list-pending
   python manage.py approve-user team_test01 --reviewer 你的管理员登录名
   ```

4. 回到无痕窗口用 `team_test01` 登录，应进入 `/index`；再用管理员账号登录也应正常。
5. 可选：在 Navicat 或 MySQL Workbench 查结果：

   ```sql
   USE invoice_sharing;
   SELECT user_id, login_name, role, account_status FROM `user`;
   SELECT application_id, applicant_user_id, reviewer_user_id, status, submitted_at, reviewed_at
   FROM account_application;
   SELECT recipient_user_id, message_type, content, is_read
   FROM notification ORDER BY notification_id DESC;
   ```

当前浏览器没有退出按钮，测试普通用户最简单是用无痕窗口；如果一定要在同一个窗口切换，可以在 `/index` 页面按 F12 打开控制台执行：

```javascript
fetch('/api/auth/logout', { method: 'POST' }).then(() => location.href = '/')
```

### 后续开发待办（当前先不开发，优先做测试）

**当前阶段以验收测试为主，不继续写新功能。** 测试人员按 [测试人员操作指南](测试人员操作指南.md) 执行即可；下面表格只作为测试通过后的后续排期参考。

按“演示能走通 → 业务数据用上新表 → 再补权限与审计”的顺序做，不要一次性重写全部。

| 优先级 | 任务 | 做到什么程度算完成 |
|---|---|---|
| P0 | 管理员审批后台 | 管理员登录后能看到待审 `account_application` 列表，有“通过/驳回/停用账号”按钮，所有接口后端校验 `role='ADMIN' AND account_status='ACTIVE'` |
| P0 | 登录态页面细节 | 顶部显示当前用户/角色，提供退出按钮；普通用户看不到管理员入口 |
| P0 | 把本次代码安全上传 Git | 按本文第一部分推送，组员 clone 后能复现 |
| P1 | 个人/共享发票迁移到新表 | 上传确认后写 `invoice`（上传人、类别字典、金额、日期、文件位置、OCR/审核/可用状态），不再只写 `user_invoice`/`shared_invoice` |
| P1 | 管理员发票审核与消息 | 新上传进入相应状态，给管理员生成 `INVOICE_REVIEW` 通知；审核通过/驳回更新 `invoice_status`/`review_status` 并写 `audit_log` |
| P2 | 积分申请与积分流水 | 用户提交 `point_application`；管理员批准后**同一事务**写 `point_ledger` 和结果通知，不直接改余额列 |
| P2 | 兑换匹配与确认 | 按类别、金额、日期范围匹配可用 `invoice`；用 `redemption` + `redemption_item` 锁票；确认时同一事务更新发票 `USED`、明细 `CONSUMED`、写两条积分流水和通知 |
| P3 | 撤销、到期、权限与测试 | 兑换撤销追加反向流水不改历史；360 天到期；越权/停用账号测试；备份、部署和演示数据脚本 |

**如果现在只想把“登录注册跑通”用于演示**：上面的 P0 中“审批后台”可以暂时不做，先完成普通用户注册→终端审批→普通用户登录→管理员登录的演示即可；随后优先把本次代码上传 Git，再开始管理员审批页面。

### 给组员的启动说明

管理员账号和数据库数据不会随 Git 同步。组员 clone 后需要各自执行：

```powershell
git clone https://github.com/junchunkkk7/Invoice_sharing.git
cd Invoice_sharing
conda activate invoice-demo
python -m pip install -r requirements.txt
Copy-Item .env.example .env
# 编辑 .env：填写本机 MySQL 用户、密码，并把 FLASK_SECRET_KEY 改成随机长字符串
mysql -u root -p < migrations\invoice_sharing_schema.sql
python manage.py db-check
python manage.py create-admin 组员自己的管理员名 --display-name "组员姓名"
python run.py
```

- `invoice_sharing_schema.sql` 会重建该库中的业务表，已有数据的共享库不要重复执行；旧库只需 `python manage.py migrate-auth`。
- 如果不使用命令行 MySQL，也可以用 Navicat/MySQL Workbench 执行该 SQL。
- 组员不要复用你的 `.env`、数据库 root 密码或管理员密码。
- 改前端后执行 `cd frontend; npm ci; npm run build`，否则 Flask 仍提供旧的 `static/vue`。
