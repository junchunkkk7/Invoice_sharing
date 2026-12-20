# 票夹：项目内发票共享平台

票夹是一个 Vue 3 + TypeScript 前端、Flask 后端和 MySQL 数据库组成的发票管理项目。

**当前状态**

- **登录、注册、注销已经接入 MySQL**：账号保存在 `invoice_sharing.user`，密码只保存 Werkzeug 生成的哈希；注册会写入 `account_application` 和给管理员的 `notification`，账号默认 `PENDING`，管理员审批通过后才能登录。
- 登录后的个人发票与共享发票功能继续使用兼容表 `user_invoice`、`shared_invoice`，它们会在首次访问发票接口时自动创建，并已改为引用 `user.user_id`。
- 设计稿中的 `invoice`、`invoice_category`、`redemption`、`point_ledger` 等业务表已经建好，但当前发票页面仍使用原有的个人/共享发票兼容表，尚未整体迁移到新的兑换和积分业务。
- OCR 使用 RapidOCR；没有安装 OCR 依赖时登录注册仍可运行，但识别接口会提示 OCR 服务不可用。

更详细的数据库接入位置、命令和排错说明见 [登录注册接入说明](AUTH_SETUP.md)。

需要把本次改动上传到团队仓库，或管理员已经登录、想知道接下来检查什么和开发什么，见 [Git 上传与下一步操作指南](Git上传与下一步操作指南.md)。

当前阶段转为验收测试：测试人员可直接按 [测试人员操作指南](测试人员操作指南.md) 执行用例、核对数据库并填写缺陷记录。

## 环境要求

- Python 3.10（本机已有 Conda 环境 `invoice-demo`）。
- MySQL 8.0，数据库为 `invoice_sharing`。
- Node.js 22.18+ 或 24.12+，只有重新构建前端时需要。

## 快速启动

以下命令都在项目根目录 `D:\InvoiceDemo\Invoice_sharing-main` 执行。

### 1. 激活环境并安装后端依赖

```powershell
conda activate invoice-demo
python -m pip install -r requirements.txt
```

如果只运行登录注册，至少需要 `Flask`、`PyMySQL` 和 `python-dotenv`；`requirements.txt` 同时包含 OCR 依赖。

### 2. 配置数据库连接

复制 [.env.example](.env.example) 为 `.env`（本项目本机已经有 `.env`），并按实际 MySQL 修改：

```dotenv
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=你的数据库密码
MYSQL_DATABASE=invoice_sharing
FLASK_SECRET_KEY=一段足够长的随机字符串
```

- `.env` 已列入 `.gitignore`，不要把真实密码提交到 Git。
- 代码从 [common/database.py](common/database.py) 读取这些变量，已经移除了原来写死的密码和 `invoice_app` 库名。
- `.env` 中的 `INVOICE_DB_NAME=invoice_demo` 是 `demo/` 学习示例使用的变量；发票共享平台读取的是 `MYSQL_DATABASE`。

### 3. 准备数据库

**情况 A：数据库里已经执行过你提供的初版建表脚本**（本机就是这种情况）：

```powershell
python manage.py migrate-auth
python manage.py db-check
```

`migrate-auth` 会为 `invoice_sharing.user` 增加 `password_hash` 列，可重复执行。对应 SQL 也保存在 [002_add_user_password_hash.sql](migrations/002_add_user_password_hash.sql)。

**情况 B：全新的 MySQL 实例**：

```powershell
mysql -u root -p < migrations\invoice_sharing_schema.sql
```

或者用 Navicat/MySQL Workbench 执行 [invoice_sharing_schema.sql](migrations/invoice_sharing_schema.sql)。脚本包含最终版 `user.password_hash`，与 `D:\InvoiceDemo\项目内发票共享平台_建表脚本.sql` 内容一致。

> 建库脚本包含 `DROP TABLE`，会重建该库中的业务表。对已有数据的库不要直接重跑；只补执行迁移即可。

### 4. 创建第一个管理员

普通注册账号必须经过管理员审批，所以第一次部署需要先创建管理员：

```powershell
python manage.py create-admin admin --display-name "系统管理员"
```

命令会以不回显的方式询问密码（至少 6 个字符）。也可临时设置环境变量 `INVOICE_ADMIN_PASSWORD` 供自动化脚本使用，不要把它写进仓库。

### 5. 启动

```powershell
python run.py
```

打开 `http://127.0.0.1:5000/`。前端静态文件由 Flask 从 `static/vue/` 提供。

需要开发调试时可设置 `$env:FLASK_DEBUG='1'`；默认关闭调试和自动重载，`FLASK_HOST`、`FLASK_PORT` 可覆盖监听地址和端口。

## 注册、审批与登录

1. 在 `/register` 填写用户名、显示姓名（可选）、密码和确认密码，提交后会得到“注册申请已提交”的提示。
2. 数据库 `user` 中新增一条 `account_status='PENDING'` 的记录；`account_application` 中新增一条 `PENDING` 申请；活跃管理员会各收到一条 `ACCOUNT_REVIEW` 通知。
3. 此时用正确密码登录会得到“注册申请正在等待管理员审批，审批通过后才能登录”，不会建立会话。
4. 管理员执行：

   ```powershell
   python manage.py list-pending
   python manage.py approve-user 新用户登录名 --reviewer admin
   ```

   审批在事务中把账号改为 `ACTIVE`、申请改为 `APPROVED`，写入审批人/审批时间，并给申请人写入一条通知。
5. 用户重新登录成功后，Flask 会话保存 `user_id`、`username`、`role` 并跳转到 `/index`。如果账号之后被停用，发票接口和 `/api/auth/me` 会清除会话并拒绝访问。

管理员命令列表：

| 命令 | 作用 |
|---|---|
| `python manage.py db-check` | 检查数据库连接、表数量、`password_hash` 是否存在 |
| `python manage.py migrate-auth` | 给旧库补 `password_hash` 列（可重复执行） |
| `python manage.py create-admin <登录名> [--display-name 姓名]` | 创建可立即登录的 `ADMIN` |
| `python manage.py list-pending` | 列出待审批账号申请 |
| `python manage.py approve-user <登录名> --reviewer <管理员登录名>` | 审批开通账号 |

## 认证接口

前端登录/注册组件使用 JSON 接口，服务端同时保留 `/login`、`/register` 的普通表单 POST 作为无 JavaScript 回退。

| 方法 | 地址 | 说明 |
|---|---|---|
| `POST` | `/api/auth/register` | 提交注册申请；成功返回 `201` 和 `account_status='PENDING'` |
| `POST` | `/api/auth/login` | 登录；成功写入 Flask 会话，失败返回中文错误与稳定错误码 |
| `GET` | `/api/auth/me` | 查询当前登录用户；未登录 `401`，停用或失效 `403` |
| `POST` | `/api/auth/logout` | 清除会话 |
| `POST` | `/logout` | 表单注销并回到登录页 |

注册 JSON 示例：

```json
{
  "username": "zhangsan",
  "display_name": "张三",
  "password": "至少6位密码",
  "password2": "至少6位密码",
  "reason": "可选，申请开通账号的理由"
}
```

常见业务错误码：`VALIDATION_ERROR`、`PASSWORD_MISMATCH`、`USERNAME_TAKEN`、`INVALID_CREDENTIALS`、`ACCOUNT_PENDING`、`ACCOUNT_DISABLED`、`DATABASE_UNAVAILABLE`。

## 代码结构

```text
Invoice_sharing-main/
├─ app_loader.py                # 将项目根目录正确加载为 app 包（避开旧 app/ 演示目录）
├─ __init__.py                  # Flask 应用工厂、会话配置、蓝图注册
├─ run.py                       # 启动入口
├─ manage.py                    # 数据库检查和账号管理命令
├─ auth/
│  ├─ routes.py                 # 页面、表单与 JSON 认证接口
│  └─ service.py                # 注册、审批、登录、密码哈希与事务
├─ common/database.py           # 从 .env 读取 MySQL 配置的 PyMySQL 连接
├─ invoices/                    # OCR 与原有个人/共享发票兼容接口
├─ frontend/                    # Vue 3 + TypeScript + Vite 源码
├─ static/vue/                  # Vite 构建输出，Flask 直接提供
├─ migrations/
│  ├─ invoice_sharing_schema.sql        # 最终版完整建表脚本
│  ├─ 002_add_user_password_hash.sql    # 旧库升级登录字段
│  └─ 001_init_schema.sql               # 早期大写表名设计稿，当前应用不使用
├─ tests/                       # unittest：认证单测、MySQL 集成测试、发票/OCR 测试
├─ instance/invoices/           # 发票原图存储目录（非数据库内容）
└─ 用例图/、API.md 等           # 需求与接口设计文档
```

项目根目录带有 `-main`，不是合法的 Python 包名，而且仓库里还残留一个早期的 `app/` 演示目录。因此入口通过 [app_loader.py](app_loader.py) 显式把根目录加载为 `app`；请使用 `python run.py`，不要直接运行旧的 `app/run.py` 或 `app/app.py`。

## 测试

普通单元测试不需要数据库：

```powershell
python -m unittest discover -s tests -v
```

启用真实 MySQL 认证集成测试（会创建临时管理员和测试用户并在结束时清理）：

```powershell
$env:RUN_MYSQL_TESTS='1'
python -m unittest discover -s tests -v
```

OCR 样例测试需要先安装 `requirements.txt` 中的 `rapidocr`、`onnxruntime`（首次识别还可能下载模型）。

## 构建前端

```powershell
cd frontend
npm ci
npm run build
cd ..
```

构建会先执行 Vue/TypeScript 类型检查，再写入 `static/vue/`。修改 `frontend/src/` 后必须重新构建，Flask 才会提供新的页面脚本。

## 发票功能（原有兼容模块）

原有工作台仍支持 OCR、个人发票保存/列表/下载、主动分享、共享列表/下载。相关 API 需要有效登录会话：

| 方法 | 接口 | 用途 |
|---|---|---|
| `POST` | `/api/invoices/recognize` | 上传图片并返回 OCR 结果 |
| `POST` | `/api/user/invoices` | 保存个人发票字段和原图 |
| `GET` | `/api/user/invoices` | 当前用户的个人发票 |
| `GET` | `/api/user/invoices/<id>/file` | 下载个人原图 |
| `POST` | `/api/user/invoices/<id>/share` | 将个人发票加入共享列表 |
| `GET` | `/api/invoices` | 共享发票列表 |
| `POST` | `/api/invoices` | 直接共享发票 |
| `GET` | `/api/invoices/<id>/file` | 查看共享原图 |

这两个兼容表不属于最终 10 表业务模型；后续迁移发票、兑换、积分模块时应统一到 `invoice`、`redemption`、`point_ledger` 等表。目前不要同时删除 `user_invoice`、`shared_invoice`，否则原有工作台发票接口会失效。

## 安全提醒

- 密码使用 Werkzeug `generate_password_hash`（默认 scrypt）保存；数据库不存明文，登录使用恒定校验函数。
- 不要把 `.env`、真实密码或 `FLASK_SECRET_KEY` 提交到 Git；正式部署请更换密钥并使用权限更小的 MySQL 账号。
- 默认监听 `127.0.0.1`、关闭调试。上线时应在 HTTPS 反向代理后设置 `SESSION_COOKIE_SECURE` 等生产配置，并按团队要求补充审批/停用后台页面和更细的权限控制。
