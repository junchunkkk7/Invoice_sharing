# 票夹：发票管理与共享平台

票夹是一个 Vue + TypeScript 前端、Flask 后端和 MySQL 数据库组成的发票管理项目。用户可以上传发票文件，Flask 提取文档字段或调用 RapidOCR 识别票面，前端展示可编辑的识别结果；用户核对确认后，服务器保存原件和发票字段。个人发票可以在“全部发票”中查看，也可以主动分享到共享发票列表。

当前项目面向本机开发和演示。OCR 校对、个人发票、附件、文件夹、报销关联、共享发票、积分商城（充值 / 兑换人民币 / 积分明细）和管理后台（账号审批、用户管理、共享发票审核、积分流水、管理员赠送积分与撤销、审计日志）已接入 Flask 和 MySQL。详情查验和独立查验页只在本地检查一致性或与本人票夹比对，结果不代表税务机关验真。收票邮箱可连接已有的 QQ 或网易 163 邮箱，微信导入仍用于演示。

## 目录

- [项目结构](#项目结构)
- [技术栈](#技术栈)
- [环境要求](#环境要求)
- [首次设置](#首次设置)
- [运行项目](#运行项目)
- [发票功能流程](#发票功能流程)
- [页面和接口](#页面和接口)
- [数据保存位置](#数据保存位置)
- [构建前端](#构建前端)
- [从邮箱导入发票](#从邮箱导入发票)
- [测试](#测试)

## 项目结构

```text
E:\app/
├─ auth/                       # Flask 登录、注册和 Vue 页面入口
│  ├─ routes.py                # 页面路由、账号安全接口与 JSON 认证接口
│  └─ service.py               # 注册审批、登录认证和管理员审批的数据库逻辑
├─ common/
│  ├─ database.py              # PyMySQL 数据库连接
│  ├─ session.py               # 双身份会话接口：按路径区分用户 session 与管理员 admin_session Cookie
│  └─ app_loader.py            # 按路径加载项目根目录为 app 包
├─ invoices/
│  ├─ mailbox_binding.py       # 按用户读写邮箱绑定和加密授权码
│  ├─ batch/                   # 批量处理包：naming.py 重命名、excel.py 导出、merge.py 合并 PDF、claim_export.py 报销单导出
│  ├─ routes/                  # 发票 API 路由包：__init__.py 注册蓝图并导出兼容符号
│  │  ├─ schema.py             # 用户发票、共享发票、查验记录等建表语句
│  │  ├─ serializers.py        # 发票对象序列化
│  │  ├─ details.py            # 发票详情、编辑、移动与批量接口
│  │  ├─ recognition.py        # OCR 识别入口
│  │  ├─ mailbox.py            # 邮箱连接（163 优先 IPv4）、只读同步与附件读取
│  │  ├─ categories.py         # 分类管理与批量改分类
│  │  ├─ folders.py            # 文件夹接口
│  │  ├─ files.py              # 原件、预览与附件接口
│  │  ├─ personal.py           # 个人发票列表、保存与回收站接口
│  │  ├─ batch_routes.py       # 导出、合并、重命名等批量路由
│  │  ├─ claims.py             # 报销单路由
│  │  ├─ sharing_routes.py     # 共享发票路由
│  │  └─ verifications.py      # 发票查验路由
│  ├─ library.py               # 发票字段校验、列表查询与一致性检查
│  ├─ ocr.py                   # RapidOCR 初始化和字段提取
│  ├─ document_ocr.py          # PDF、OFD、XML 和多页 TIFF 识别
│  ├─ settings.py              # 自定义分类与重复发票清理
│  └─ sharing.py               # 共享发票存储与查询逻辑
├─ admin/                      # 管理后台接口（账号审批、用户、发票、充值记录、积分流水、审计日志）
│  ├─ accounts.py              # 管理员独立账号表 admin_user 的登录、查询与创建（与 login_user 隔离）
│  ├─ routes.py                # /api/admin/*：管理员登录/退出/me 与后台业务接口
│  └─ service.py               # 管理后台数据快照与审批/启停/发票审核事务逻辑
├─ points/                     # 积分余额、流水、充值与兑换接口
├─ docs/                       # 接口文档、数据库说明文档与积分开发业务文档
├─ migrations/                 # 数据库增量 SQL（001–015）
├─ scripts/
│  └─ manage.py                # 数据库检查、认证与积分迁移命令
├─ 用例图/                     # 需求分析、UML 图和生产开发计划
├─ frontend/                   # Vue 3 + TypeScript + Vite 前端
│  ├─ src/
│  │  ├─ api/invoices.ts       # 发票 API 客户端
│  │  ├─ api/points.ts         # 积分 API 客户端
│  │  ├─ router/               # Vue Router
│  │  ├─ views/                # 登录、注册、发票工作台、个人中心、管理后台
│  │  │  ├─ AdminLoginView.vue # 独立管理员登录页（/admin/login，只调用 /api/admin/login）
│  │  │  ├─ AdminView.vue      # 管理后台聚合壳（/admin，只接受管理员会话）
│  │  │  ├─ admin/             # 管理后台分区组件、状态和类型
│  │  │  ├─ library/           # 发票库工具栏、列表、批量操作栏、分类选择器、弹窗和状态
│  │  │  ├─ reimburse/         # 报销单列表、详情、弹窗和状态
│  │  │  ├─ trash/             # 回收站表格、确认弹窗和状态
│  │  │  ├─ upload/            # 上传拖拽区、文件列表、进度、核对弹窗和状态
│  │  │  └─ workspace/         # 工作台页头侧栏、首页和状态
│  │  └─ styles/               # 样式入口与 admin/、reimburse/ 子目录样式模块（admin-login.css 为管理员登录页样式；button-optical.css 为全站按钮光学校准层，在 main.ts 末尾全局引入）
│  ├─ public/                  # 静态图标：橙底白字「票」favicon 与 apple-touch-icon
│  ├─ package.json
│  └─ vite.config.ts
├─ instance/
│  ├─ mailbox.key              # 本机首次绑定邮箱时生成的加密密钥
│  └─ invoices/                # Flask 保存的发票原图
├─ static/vue/                 # Vite 构建输出，供 Flask 提供前端页面
├─ tests/                      # OCR 和发票接口测试
├─ __init__.py                 # Flask 应用工厂及上传目录设置
├─ run.py                      # Flask 启动入口
├─ requirements.txt            # Python 依赖
├─ pyrightconfig.json          # Pylance/Pyright 路径配置（将上一级目录加入搜索路径以解析 app.* 导入）
└─ 发票示例/                   # OCR 示例图片
```

## 技术栈

| 部分 | 技术 | 用途 |
|---|---|---|
| 前端框架 | Vue 3 | 页面组件和界面状态 |
| 前端语言 | TypeScript | API 客户端、Vue 页面和类型检查 |
| 前端路由/构建 | Vue Router、Vite | 前端路由、开发服务器和生产构建 |
| 后端 | Python 3.10、Flask | 页面路由、文件接收和 JSON API |
| OCR | RapidOCR、ONNX Runtime | 从 JPG、PNG 等图片中识别文字 |
| 数据库 | MySQL、PyMySQL | 用户、个人发票和共享发票元数据 |
| 图片存储 | Flask `instance/invoices/user_<用户ID>/` | 按用户分目录保存发票原件；MySQL 保存文件名和发票字段 |

工作台交互已完整迁移到 Vue 3 + TypeScript，`frontend/src/legacy/` 不再保留旧版工作台脚本。拆分后的 Vue、TypeScript 和 CSS 文件均在文件开头用注释说明职责；发票 API 路由和批量处理分别位于 `invoices/routes/` 与 `invoices/batch/` 包中。

Python 依赖及版本见根目录 [requirements.txt](requirements.txt)。前端依赖版本由 `frontend/package-lock.json` 管理。

## 环境要求

- 已创建并使用 Conda 环境 `invoice-demo`，Python 3.10。
- Node.js 22.18 或更高版本，或 24.12 或更高版本；范围以 `frontend/package.json` 的 `engines` 为准。
- 本机 MySQL 服务和 `invoice_app` 数据库。
- Conda 已安装并可在 PowerShell 中使用。

## 首次设置

### 1. 激活 Python 环境并安装后端依赖

在项目根目录 `E:\app` 打开 PowerShell：

```powershell
conda activate invoice-demo
python -m pip install -r requirements.txt
```

依赖应安装在现有 `invoice-demo` 环境中，不要另外创建 `.venv`。

### 2. 准备 MySQL 数据库和表

当前连接信息在 [common/database.py](common/database.py)：主机 `localhost`、端口 `3306`、用户 `root`、数据库 `invoice_app`。运行前确认这些值与你本机 MySQL 一致。

先创建数据库和登录用户表：

```sql
CREATE DATABASE IF NOT EXISTS invoice_app
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE invoice_app;

CREATE TABLE IF NOT EXISTS login_user (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

登录和注册代码直接读写 `login_user`。新环境或尚未升级的旧库，需在项目根目录显式执行以下命令以初始化个人发票表、关联表和新增字段。已升级的数据库无需重复执行。

```powershell
python -m flask --app run shared_invoices init-library
```

该命令使用 [个人发票库迁移](migrations/001_invoice_library.sql)、[共享迁移](migrations/002_invoice_sharing.sql)、[分类迁移](migrations/003_invoice_category.sql)并创建查验记录表 `invoice_verification_record`（对应 [查验记录迁移](migrations/006_invoice_verification.sql)），需要建表和修改表结构权限。命令可以重复执行，列表接口只检查表结构。以下 SQL 展示基础表结构，新增字段以迁移文件为准。账号与登录安全需要的 [账号安全迁移](migrations/004_account_security.sql)（密码列扩为 `VARCHAR(255)`、新增 `login_attempt` 表）需在该数据库中手动执行一次，详细说明见 [安全.md](安全.md)。注册审批需要的 [审批认证迁移](migrations/005_auth_tables.sql) 为 `login_user` 增加 `display_name`、`role`、`account_status`、`created_at` 并新建 `account_application`、`notification` 表，也需手动执行一次；执行后可用 `python scripts/manage.py db-check` 检查。管理后台（`/admin`）对应 [管理后台迁移](migrations/008_admin_backend.sql)，为 `account_application` 增加 `review_reason`、为 `shared_invoice` 增加审核字段，并新建 `admin_audit_log` 表，也需手动执行一次。积分功能对应 [积分迁移](migrations/009_points.sql)，新建 `point_account`（积分余额）与 `point_ledger`（积分流水），可执行 `python scripts/manage.py migrate-points` 或 `flask --app run points init-points` 创建。共享发票按新模型结算：发布共享不扣分、进入管理员审核；审核通过进池后他人使用按「1 元 = 1 积分」扣分，平台抽 30%、发起人得 70%；积分余额与流水为支持小数金额由 [共享发票兑换迁移](migrations/012_shared_invoice_redemption.sql) 改为 `DECIMAL(12,2)` 并扩展流水类型与审核状态，该迁移需在已应用 009 的库上手动执行一次。管理员赠送积分（管理后台「积分流水」页的「管理员赠送」按钮：可增加或减少整数积分、备注必填，每条记录可撤销一次）对应 [管理员赠送积分迁移](migrations/014_admin_point_grant.sql)，为 `point_ledger.type` 增加 `ADMIN_GRANT` / `ADMIN_GRANT_REVOKE` 两个类型，需在已应用 012 的库上手动执行一次。旧的 `point_application`、`point_redemption` 两张废弃表已由 [旧积分表清理迁移](migrations/010_points_admin.sql) 删除，其他环境需手动执行一次。管理员账号隔离对应 [管理员账号隔离迁移](migrations/011_admin_account_isolation.sql)：新建独立 `admin_user` 表并把 `login_user` 中 `role='ADMIN'` 的管理员迁入（保留原 id 与密码哈希），`account_application.reviewer_user_id` 外键改指 `admin_user.id`，随后删除 `login_user` 的 `role` 列；普通用户登录只查 `login_user`，管理员登录只查 `admin_user`，两套账号与会话互不相通（用户会话使用 `session` Cookie，管理员会话使用 `admin_session` Cookie，互不覆盖）。本机 `admin_user` 中已有管理员「君醇」（`123456`，scrypt 哈希），新增管理员用 `python scripts/manage.py create-admin <用户名>`。该迁移在其他环境也需手动执行一次。

注册邮箱与审核状态查询对应 [015 迁移](migrations/015_registration_email_and_status.sql)：为 `login_user` 增加邮箱，并新建独立的状态查询限流表。使用方式、安全策略和 SMTP 邮件通知展望见 [注册邮箱与审核状态查询](docs/注册邮箱与审核状态查询.md)。

从顶部「个人中心」可管理自定义分类，发票列表的分类标签也提供「管理分类」入口。导入校对时，分类规则按关键词匹配销售方、货物或发票标题，用户可修改预选结果。「导入设置」的一键去重按发票号码、开票日期、金额和销售方匹配，将多余的未报销发票移入回收站。

```sql
CREATE TABLE IF NOT EXISTS user_invoice (
  id CHAR(32) NOT NULL PRIMARY KEY,
  owner_user_id INT NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(64) NOT NULL UNIQUE,
  mime_type VARCHAR(127) NOT NULL,
  file_size_bytes BIGINT NOT NULL,
  invoice_date DATE NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  seller VARCHAR(120) NOT NULL,
  buyer VARCHAR(120) NOT NULL DEFAULT '',
  goods VARCHAR(160) NOT NULL DEFAULT '',
  category VARCHAR(80) NOT NULL DEFAULT '其他',
  uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_invoice_owner_uploaded (owner_user_id, uploaded_at),
  CONSTRAINT fk_user_invoice_owner
    FOREIGN KEY (owner_user_id) REFERENCES login_user(id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS shared_invoice (
  id CHAR(32) NOT NULL PRIMARY KEY,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(64) NOT NULL UNIQUE,
  mime_type VARCHAR(127) NOT NULL,
  invoice_date DATE NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  seller VARCHAR(120) NOT NULL,
  buyer VARCHAR(120) NOT NULL DEFAULT '',
  goods VARCHAR(160) NOT NULL DEFAULT '',
  category VARCHAR(80) NOT NULL,
  uploaded_by VARCHAR(50) NOT NULL,
  uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_shared_invoice_uploaded_at (uploaded_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

#### 数据库表关系

```text
login_user.id  1 ───── 多  user_invoice.owner_user_id
user_invoice.id       ────  shared_invoice.id（主动分享时复用发票 ID）
```

- `login_user` 保存登录账号。`id` 是用户主键，发票表用它判断记录归属。
- `user_invoice` 保存个人发票元数据及 OCR 校对后的字段。个人列表 SQL 使用当前登录用户的 `id` 过滤，因此每人只取到自己的记录。图片字节不放进 MySQL。
- `shared_invoice` 保存共享列表的发票元数据和 `uploaded_by` 上传者名称。用户主动分享个人发票时，后端把发票元数据插入该表并沿用原 `id`、`stored_name`；图片仍是同一个服务器文件。共享列表据此读取共享记录。
- `user_invoice.owner_user_id` 有指向 `login_user.id` 的外键；`shared_invoice.id` 当前没有声明外键，以兼容 `/api/invoices` 的直接共享上传接口。
- 迁移通过 `shared_invoice.owner_user_id` 记录共享者，通过 `shared_invoice_recipient` 记录指定接收人。已有共享继续对登录用户可见。

### 3. 安装前端依赖

```powershell
cd E:\app\frontend
npm ci
```

## 运行项目

### 开发模式

打开两个 PowerShell 终端，并确保当前目录都是 `E:\app` 或其子目录。

终端一启动 Flask：

```powershell
cd E:\app
conda activate invoice-demo
python run.py
```

Flask 默认监听 `http://127.0.0.1:5000`。

终端二启动 Vite：

```powershell
cd E:\app\frontend
npm run dev
```

打开 Vite 显示的本地网址（通常为 `http://localhost:5173`）。Vite 配置会把 `/api`、`/login` 和 `/register` 请求转发给本机 Flask。

### 使用 Flask 提供构建后的前端

先完成“[构建前端](#构建前端)”，再运行 Flask 并打开：

```text
http://127.0.0.1:5000/
```

页面路径：

| 地址 | 页面 |
|---|---|
| `/` | 登录 |
| `/register` | 注册 |
| `/registration-status` | 使用注册用户名和密码查询审核状态 |
| `/index` | 重定向到 `/index/all` |
| `/index/all` | 全部发票 |
| `/index/reimburse` | 报销单 |
| `/index/unlinked` | 待报销发票 |
| `/index/linked` | 已关联发票 |
| `/index/projectShare` | 共享发票 |
| `/index/personal` | 个人中心 |
| `/index/verify` | 发票查验（与本人票夹本地比对） |
| `/index/mail` | 收票邮箱 |
| `/index/points` | 积分商城（充值 / 兑换人民币 / 积分明细） |
| `/index/trash` | 回收站 |
| `/index/imports` | 导入记录 |
| `/admin/login` | 管理员登录（独立入口，只接受管理员账号） |
| `/admin` | 管理后台，自动重定向到 `/admin/dashboard`（未登录管理员会重定向到 `/admin/login`） |
| `/admin/dashboard` | 管理工作台 |
| `/admin/applications` | 账号审批 |
| `/admin/users` | 用户管理 |
| `/admin/invoices` | 发票管理 |
| `/admin/recharges` | 充值记录 |
| `/admin/ledger` | 积分流水 |
| `/admin/logs` | 审计日志 |

管理员账号与普通用户账号完全隔离：两套账号分别使用独立的签名 Cookie（普通用户 `session`、管理员 `admin_session`，由 `common/session.py` 按请求路径选择），因此同一浏览器可以同时登录普通用户和管理员且刷新互不覆盖。普通用户会话访问 `/admin` 会被送到 `/admin/login`；管理员接口 `/api/admin/*` 只认 `admin_session` 中的 `admin_id`，普通用户接口 `/api/auth/*`、`/api/user/*` 只认 `session` 中的 `user_id`。管理后台每个侧边栏分区都有独立地址，直接访问或刷新子路径时由 Flask 返回 Vue 入口，再由 vue-router 按 `/admin/<分区>` 渲染对应页面，未知子路径回到 `/admin/dashboard`。

全部发票使用独立路径 `/index/all`；直接访问 `/index` 会重定向到 `/index/all`，`/index/all_invoice` 和未知的 `/index/...` 路径也会重定向到 `/index/all`。旧的 `/index#personal`、`/index#unlinked` 等 hash 地址会自动转换为对应路径。其他工作台页面均使用独立路径，直接访问或刷新页面由 Flask 返回 Vue 入口，再由 vue-router 匹配页面。从共享发票点选“全部发票”可以回到该工作台。

## 发票功能流程

1. Vue 将选中的图片以 `multipart/form-data` 上传至 `POST /api/invoices/recognize`。
2. Flask 校验文件后调用 RapidOCR，返回 OCR 原始文字和识别出的候选字段。
3. 前端显示可编辑表单，用户核对并修改识别结果。
4. 用户确认后，前端把原图和确认后的字段提交至 `POST /api/user/invoices`。
5. Flask 使用生成的随机文件名将原图保存到 `instance/invoices/user_<用户ID>/`，并把用户 ID、原文件名、存储文件名和发票字段写入 `user_invoice`。
6. 前端调用 `GET /api/user/invoices` 获取当前用户的个人发票列表；下载原图时请求个人下载接口。
7. 用户主动分享个人发票后，Flask 将其加入 `shared_invoice`；共享页面通过 `GET /api/invoices` 查看共享列表。

发票上传支持 PDF、OFD、XML、PNG、JPG/JPEG、TIF/TIFF、WEBP 和 BMP，每个文件最多 10 MB。数电发票 XML 直接提取字段，PDF 优先读取文字层，扫描页使用 OCR。OFD 支持内嵌数电发票 XML、页面文字和常见的整页嵌入扫描图。PDF、OFD、TIFF 最多尝试前 5 页，每个文件保存为一条发票记录，批量上传时请按发票拆分文件。

### 全部发票

在 `/index` 按导入时间或开票时间升降序查看发票。列表按当前排序月份分组，支持折叠和按月勾选未关联发票。筛选与搜索可叠加使用。

- `sort` 支持 `import_desc`（默认）、`import_asc`、`date_desc`、`date_asc`。
- `q` 搜索购销方、货物与服务、分类和原文件名。精确筛选参数为 `invoice_type`（普票或专票）、`status`（linked 或 unlinked）、`seller`、`buyer`、`category` 和 `folder_id`。
- `min_amount`、`max_amount`、`start_date` 和 `end_date` 包含上下边界。日期格式为 YYYY-MM-DD。传入 `context=1` 会同时返回当前用户的文件夹和回收站。
- 点击发票行查看原图、基础信息和项目明细。旧票缺少票号、票种、标题、销售方税号、金额明细、开票人或项目明细时，详情接口会从原图识别并预览候选值，`ocr_preview_fields` 标明补充的字段。打开详情不会写库，列表和筛选仍使用已保存的数据。点击“编辑”核对后选择“保存修改”即可保存。附件支持图片和 PDF，每个文件最多 10 MB。附加信息限 100 字。
- 查验检查票号格式、当前账户的重复票号、未来日期和价税合计。结果不代表税务机关验真。移动和删除只适用于未关联报销单的发票。删除后可从回收站恢复。共享记录保留分享时的数据，个人编辑、附件、附加信息和删除不影响共享副本。
- 勾选未关联发票后，底部快捷栏提供创建报销单、共享发票和取消选择，以及导出 excel（所选发票明细和合计）、合并发票（图片与 PDF 按顺序合并为一个 PDF，最多 50 张）、批量重命名（按日期/销售方/金额等预设格式更新原文件名）、修改分类，和更多功能中的移动到、删除发票、发票查验。

### 发票查验

在 `/index/verify` 填写发票号码、发票代码（全电票可不填）、开票日期（YYYYMMDD）、开具金额和校验码后 6 位并点击「查验」。前端把表单提交到 `POST /api/user/invoices/verifications`，后端校验发票号码（8 位或 20 位数字）、发票代码（10/12 位）、开票日期（不晚于今天且不早于 5 年前）、金额和校验码格式，再查询当前用户未删除的票夹中同票号的发票，比对开票日期与金额，返回 `matched`（与票夹一致）、`mismatch`（不一致并列出原因）或 `not_found`（票夹中没有该票号）。同一用户对同一票号每日最多查验 5 次，超过返回 429。每次查验写入 `invoice_verification_record`，右侧「查验记录」通过 `GET /api/user/invoices/verifications` 显示最近 20 条。该功能不连接税务平台，结果不代表发票真伪。

### 上传发票

点击工作台「添加发票 → 上传发票文件」会打开独立上传弹窗（不切换页面路径）。支持点击选择或拖放多个发票文件，单个文件不超过 10 MB；弹窗内显示已选文件列表并校验格式与大小。点击「开始 OCR 识别」后弹窗显示识别中，识别完成切换到原有的「核对发票信息」弹窗；确认保存后关闭弹窗、刷新当前列表并提示已保存。「取消」、右上角关闭按钮、点击遮罩或按 `Esc` 会关闭上传弹窗并清空已选文件，取消 OCR 核对则直接回到原页面。

识别时最多并行处理 4 个文件。每个文件完成后立即显示识别结果，队列中的下一张自动开始。带文字层的 PDF 会按票面位置识别金额，包括分开的人民币符号和数字，关键字段不足时再进行 OCR。批次结束后，成功项按原文件顺序进入核对。

### 报销单

在 `/index/reimburse` 查看已归档报销单。表格顶部显示报销单总数分页（每页 10 份），表头为合集金额、报销单名称、报销项目和下载；列表按归档月份显示为「YY年MM月归档」分组，行内展示金额、创建日期、名称、报销项目数与开票日期区间、分类，以及 Excel 导出和 PDF 合并下载按钮。没有报销单时显示空状态插画（`frontend/src/assets/empty-claims.svg`）。

从全部发票勾选发票并点击「创建报销单」后进入本页并打开创建弹层，输入名称后归档；刷新页面后报销单仍从后端加载。

点击报销单行进入报销单详情：

- 顶部提供「返回」、报销单名称与铅笔重命名、「添加倒序 / 添加正序」排序菜单、「分组」开关（按分类分组并显示张数与金额小计，可折叠分组）、「追加发票」和「删除报销单」。
- 表格列依次为金额(元)/开票时间、购销方（购买方/销售方）、货物/服务、分类和移出按钮；点击圆形减号可将单张发票移出报销单，发票回到待报销。
- 底部左侧显示开票日期区间与「N张发票 总计¥金额」，右侧提供「报销项目统计表」Excel（按分类汇总 + 发票明细两个工作表）和「发票文件打印单」PDF（封面汇总与明细清单 + 合并的发票原件）两个生成按钮。
- 「追加发票」弹窗只列出未关联的发票，支持搜索、全选；「删除报销单」需二次确认，删除后单内发票解除关联回到待报销，不删除发票原件。
- 移动端宽度下列表和详情均改为卡片式行布局。

### 共享发票

在 `/index/projectShare` 从个人票夹选择发票。新共享默认指定用户，也可以主动选择对所有登录用户开放。发布共享不消耗积分，发票进入「待审核」状态，由管理员在管理后台「发票管理」中审核（通过 / 驳回 / 修改金额）；审核通过后才进入共享发票池。同一发票号只允许一张进池，被驳回的发票可由发起人修改后重新提交。

列表支持按购销方、票号或共享人搜索，并按分类、共享人、开票日期和金额筛选。共享池中的发票采用「1 元 = 1 积分」兑换：他人使用（兑换）时按其发票金额扣除使用者积分，其中平台抽取 30%、发起人获得 70%，两笔之和正好等于扣除的积分；每张发票只能被使用一次，发起人不能使用自己的共享发票。发票原件图片仅在兑换后对该使用者可见（管理员审核时可见），发起人随时可见。可一次打包下载最多 50 张且总大小不超过 100 MB 的原件。

接收人兑换发票时，系统按来源、票号和原件内容查重，也会检查回收站；余额不足时不允许兑换并提示充值。个人副本保留共享来源，并与原发票共用同一次报销关联的限制。撤回共享后，原共享入口失效，已兑换的副本仍可使用。个人备注和附件留在原票夹。

### 积分商城与积分流水

工作台顶栏「积分商城」进入 `/index/points`：页面展示积分余额概览、固定充值档位（1 元/10 积分、2 元/20 积分、10 元/100 积分、20 元/200 积分）、自定义积分充值（10–100000 且 10 的整数倍）、积分兑换人民币（100 积分 = 1 元，最低 100 且 100 的整数倍）、积分明细与常见问题。点击充值弹出扫码支付弹窗（微信/支付宝二维码），「已完成支付」后调用接口模拟到账；充值与兑换人民币均为本地演示，不发起真实支付或转账。

管理后台「积分流水」展示最近 500 条全部积分变动（充值、兑换人民币、使用共享发票、共享收益 70%、平台分成 30%、手动调整、管理员赠送、赠送撤销；`user_id=0` 的平台分成流水显示为「平台」）。工具栏分两行：第一行是「全部 / 充值 / 兑换人民币 / 使用共享发票 / 共享收益 70% / 平台分成 30% / 手动调整 / 管理员赠送 / 赠送撤销」9 个标签（带数量胶囊，选中态与其余标签同为灰字灰底，窄屏可横向滚动）；第二行右侧依次是搜索框、「管理员赠送」按钮和刷新按钮。

管理员可手动给正常状态的普通用户赠送或扣减整数积分：弹窗填写「选择用户 / 积分（正整数增加，负整数减少，非零且绝对值 1–100000）/ 备注（必填，最多 200 字）」，减少不能超过用户当前余额；待审批、已停用用户不能赠送。每次赠送写入「管理员赠送」流水并同步写站内通知与审计日志（类型「积分管理」）。每条「管理员赠送」记录可撤销一次：撤销按原变动反向冲回并写入「赠送撤销」流水，原加分且用户当前余额不足时无法撤销；已撤销的行显示「已撤销」徽标。积分流水各类型的规则见 [积分开发业务文档](docs/积分开发业务文档.md)。

### 管理后台

管理员从独立入口 `/admin/login` 登录 `/admin`，左侧导航含工作台、账号审批、用户管理、发票管理、充值记录、积分流水、审计日志 7 个模块：账号审批通过/驳回注册申请，用户管理启用/停用普通用户，发票管理审核共享发票（查看原件、通过并可修改金额、驳回、下架、恢复），充值记录只读展示充值流水，积分流水查看全部变动并执行管理员赠送/撤销，审计日志保留最近 200 条管理员操作。管理员账号与普通用户账号完全隔离。

## 页面和接口

| 方法 | 接口 | 用途 |
|---|---|---|
| `POST` | `/api/invoices/recognize` | 上传发票文件并返回候选字段；直接提取文字时置信度为 null |
| `POST` | `/api/user/invoices` | 保存用户确认后的发票字段和原图 |
| `GET` | `/api/user/invoices` | 获取当前登录用户的个人发票 |
| `GET` | `/api/user/invoices/<id>/file` | 下载原图，`?preview=1` 用于预览 |
| `GET / PATCH / DELETE` | `/api/user/invoices/<id>` | 查看、编辑或移至回收站 |
| `POST` | `/api/user/invoices/<id>/restore` | 恢复个人发票 |
| `POST` | `/api/user/invoices/<id>/verify` | 本地字段校验 |
| `POST` | `/api/user/invoices/verifications` | 独立查验页提交表单，与本人票夹比对并保存查验记录 |
| `GET` | `/api/user/invoices/verifications` | 获取当前用户最近 20 条查验记录 |
| `POST` | `/api/user/invoices/<id>/attachments` | 上传附件 |
| `GET` | `/api/user/invoices/<id>/attachments/<attachment_id>` | 下载附件 |
| `POST` | `/api/user/invoices/move` | 提交 ids 和 folder_id，空文件夹 ID 表示取消归档 |
| `POST` | `/api/user/invoices/export` | 提交 ids，下载所选发票明细的 Excel 文件 |
| `POST` | `/api/user/invoices/merge` | 提交 ids，将所选图片/PDF 合并为一个 PDF（最多 50 张） |
| `POST` | `/api/user/invoices/rename` | 提交 ids 和 template，按格式批量重命名原文件 |
| `POST` | `/api/user/invoices/category` | 提交 ids 和 category，批量修改发票分类 |
| `POST` | `/api/user/invoices/delete` | 提交 ids，批量移至回收站（已关联报销单的发票不可删除） |
| `POST` | `/api/user/claims` | 提交 ids 和 name 创建报销单 |
| `GET` | `/api/user/claims/<claim_id>` | 查看报销单详情及其发票（按加入顺序） |
| `PATCH / DELETE` | `/api/user/claims/<claim_id>` | 重命名报销单，或删除报销单（单内发票解除关联） |
| `POST` | `/api/user/claims/<claim_id>/invoices` | 提交 ids，向报销单追加未关联发票 |
| `DELETE` | `/api/user/claims/<claim_id>/invoices/<invoice_id>` | 将单张发票移出报销单 |
| `POST` | `/api/user/claims/<claim_id>/export` | 生成报销项目统计表 Excel；可提交 `order`（asc/desc） |
| `POST` | `/api/user/claims/<claim_id>/merge` | 生成发票文件打印单 PDF（封面汇总 + 发票原件合并） |
| `POST` | `/api/user/folders` | 新建文件夹 |
| `PATCH / DELETE` | `/api/user/folders/<id>` | 编辑或删除文件夹 |
| `POST` | `/api/user/invoices/share` | 批量共享，提交 `ids`、`scope`（`selected` 或 `all`）和 `recipient_ids` |
| `POST` | `/api/user/invoices/<id>/share` | 单张共享，提交 `scope` 和 `recipient_ids` |
| `GET` | `/api/invoices/recipients?q=…` | 按用户名查找接收人 |
| `GET` | `/api/invoices` | 获取当前账号有权查看的共享发票（他人仅见已审核通过进池的） |
| `POST` | `/api/invoices` | 直接上传共享发票，表单须明确提供 `scope` |
| `GET` | `/api/invoices/<id>/file` | 查看共享原件（仅共享人与兑换该发票的使用者可见，`?download=1` 下载） |
| `POST` | `/api/invoices/archive` | 提交 `ids` 并下载 ZIP（仅共享人与已兑换使用者） |
| `POST` | `/api/invoices/<id>/save` | 兑换共享发票：扣金额积分、生成个人副本、标记已使用 |
| `POST` | `/api/invoices/<id>/resubmit` | 被驳回的共享发票重新提交审核 |
| `DELETE` | `/api/invoices/<id>` | 撤回自己发出的共享 |
| `POST` | `/api/auth/register` | 提交含邮箱的注册申请（JSON），等待管理员审批 |
| `POST` | `/api/auth/registration-status` | 核验注册凭据并返回最近一次申请的审核状态 |
| `POST` | `/api/auth/login` | 普通用户 JSON 登录，成功后写入 `session` Cookie（不识别管理员账号） |
| `POST` | `/api/auth/logout` | 退出登录并清空用户 `session` Cookie |
| `POST` | `/api/admin/login` | 管理员 JSON 登录，只查询 `admin_user`，写入 `admin_session` Cookie 中的 `admin_id` |
| `POST` | `/api/admin/logout` | 管理员退出登录并清空 `admin_session` Cookie |
| `GET` | `/api/admin/me` | 读取当前管理员信息 |
| `GET` | `/api/admin/overview` | 管理后台数据快照（其余 `/api/admin/*` 写接口见 `admin/routes.py`） |
| `POST` | `/api/admin/users/<id>/points/grant` | 管理员赠送积分：JSON `amount`（非零整数，正数增加、负数减少，绝对值 ≤ 100000）、`note`（必填 ≤ 200 字） |
| `POST` | `/api/admin/points/grants/<ledger_id>/revoke` | 撤销一条管理员赠送记录（按原变动反向冲回，每条只能撤销一次，原加分且余额不足时拒绝） |

发票 API 需要普通用户的 Flask 登录会话。浏览器不会自行传入发票所属用户 ID；后端从登录会话确定当前用户。

## 数据保存位置

- MySQL `login_user`：普通用户登录注册账户信息（不含管理员账号与 role 字段）。
- MySQL `admin_user`：管理员账号信息（用户名、scrypt 密码哈希、状态），与管理后台接口配套。
- MySQL `user_invoice`：个人发票记录及 OCR 校对确认后的字段。列表查询按当前登录用户筛选。
- MySQL `shared_invoice`：已分享发票的元信息和上传者信息。
- MySQL `point_account`、`point_ledger`：用户积分余额与积分流水（充值、兑换人民币、共享发票兑换的使用扣分 / 发起人收益 70% / 平台分成 30%、管理员赠送与赠送撤销）。
- MySQL `notification`、`admin_audit_log`：站内通知（审批结果、积分变动结果）与管理员操作审计日志。
- MySQL `user_mailbox`：收票邮箱绑定与加密授权码（密钥为 `instance/mailbox.key`）。
- `instance/invoices/user_<用户ID>/`：按用户隔离保存原始发票文件。数据库通过随机生成的 `stored_name` 找到图片，并保留 `original_name` 供下载命名。
- MySQL `invoice_folder`、`invoice_claim`、`invoice_attachment` 分别保存个人文件夹、报销单和附件信息。附件原件保存在 `instance/invoices/user_<用户ID>/attachments/`。
- 旧版本保存在 `instance/invoices/` 根目录的文件可执行 `python scripts/migrate_user_storage.py --apply` 迁移到按用户目录；脚本可重复执行。
- 浏览器 `localStorage` 保存导入历史。旧版本地演示文件夹与报销记录不含可靠的账户归属，系统不会自动导入。

图片根目录由 Flask 应用工厂在 [__init__.py](__init__.py) 中设为项目内的 `instance/invoices/`，启动时会自动创建；各用户目录在首次保存发票或附件时创建。该目录需要保留，删除其中的图片后，相应数据库记录仍在，但原图无法下载。

## 从邮箱导入发票

1. 在 QQ 邮箱或网易 163 邮箱的网页版设置中开启 IMAP，完成验证并生成客户端授权码。
2. 登录票夹，进入「收票邮箱 → 连接邮箱」，填写邮箱地址和客户端授权码，点击「测试并连接」。
3. 点击「同步邮件」，打开一封邮件，在支持的附件旁点击「导入发票」，再按上传流程识别、核对并保存。

网易 163 的 IMAP 连接优先走 IPv4（避免网易拦截部分 IPv6 登录）；请在「POP3/SMTP/IMAP」页面确认 IMAP/SMTP 服务开关已开启。手机号注册的 163 邮箱若提示主账号不符，请在「设置 → 账号与邮箱中心」查看主账号（通常为 `m+手机号@163.com`）后再生成授权密码。

连接成功后，票夹将邮箱绑定到当前用户。刷新或重新登录后可直接同步。点击「更换」可更新授权码或改用其他邮箱，点击「解绑邮箱」会删除这份绑定及其授权码。升级前仅保存在页面中的连接需重新绑定一次。

部署时安装 `requirements.txt` 中的依赖，执行 `flask --app run shared_invoices init-library` 或单独应用[邮箱绑定迁移](migrations/013_user_mailbox.sql)。授权码加密后存入 MySQL。首次绑定时服务器会生成 `instance/mailbox.key`，请将其与数据库分开备份，迁移服务器时保留原密钥。密钥丢失后需要重新授权。

每次同步最多读取收件箱最近 30 封邮件。附件限 10 MB，整封邮件限 24 MB。Flask 所在机器需能访问邮箱服务的 TCP 993 端口。通过非本机地址访问票夹时，请通过 HTTPS 提供页面和 API。

## 构建前端

在 `E:\app\frontend` 执行：

```powershell
npm run build
```

该命令先执行 Vue/TypeScript 类型检查，再由 Vite 构建，输出到 `E:\app\static\vue`。Flask 从该目录提供页面和静态资源。

## 测试

在项目根目录、已激活的 `invoice-demo` 环境中执行。默认跳过依赖真实 MySQL 的集成用例。

```powershell
python -m unittest discover -s tests -v
$env:INVOICE_MYSQL_TEST = '1'
python -m unittest discover -s tests -v
Remove-Item Env:INVOICE_MYSQL_TEST
```

集成测试使用本机 MySQL 随机命名的 `invoice_test_*` 数据库和临时附件目录，结束后清理。运行账户需要创建和移除该测试库的权限。

需要端到端测试时，请先构建前端并确保 Chrome 可用、Node.js 可以加载 `playwright` 模块。在设置 `INVOICE_MYSQL_TEST=1` 的同时设置 `$env:INVOICE_BROWSER_TEST = '1'`，再运行上述测试命令。浏览器用例会启动独立的临时 Flask 服务并使用项目自带样票。
