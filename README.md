# 票夹：发票管理与共享平台

票夹是一个 Vue + TypeScript 前端、Flask 后端和 MySQL 数据库组成的发票管理项目。用户可以上传发票图片，Flask 调用 RapidOCR 识别文字，前端展示可编辑的识别结果；用户核对确认后，服务器保存图片和发票字段。个人发票可以在“全部发票”中查看，也可以主动分享到共享发票列表。

当前项目面向本机开发和演示。OCR、个人发票保存、个人列表/下载、共享列表/下载已经接入 Flask 和 MySQL；模拟查验、收票邮箱、微信导入、部分报销与归档交互仍是演示界面。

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
- [学习文档](#学习文档)

## 项目结构

```text
E:\app/
├─ auth/                       # Flask 登录、注册和 Vue 页面入口
│  └─ routes.py
├─ common/
│  └─ database.py              # PyMySQL 数据库连接
├─ invoices/
│  ├─ ocr.py                   # RapidOCR 初始化和字段提取
│  └─ routes.py                # OCR、个人发票、共享发票 API
├─ frontend/                   # Vue 3 + TypeScript + Vite 前端
│  ├─ src/
│  │  ├─ api/invoices.ts       # 发票 API 客户端
│  │  ├─ router/               # Vue Router
│  │  ├─ views/                # 登录、注册、工作台页面
│  │  ├─ styles/               # 页面样式
│  │  └─ legacy/               # 工作台交互兼容脚本（JavaScript）
│  ├─ package.json
│  └─ vite.config.ts
├─ instance/
│  └─ invoices/                # Flask 保存的发票原图
├─ static/vue/                 # Vite 构建输出，供 Flask 提供前端页面
├─ tests/                      # OCR 和发票接口测试
├─ __init__.py                 # Flask 应用工厂及上传目录设置
├─ run.py                      # Flask 启动入口
├─ requirements.txt            # Python 依赖
├─ 发票案例1.jpg               # OCR 示例图片
├─ 发票案例2.jpg
└─ 发票案例3.jpg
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
| 图片存储 | Flask `instance/invoices/` | 保存发票图片本体；MySQL 保存文件名和发票字段 |

工作台中仍有一些旧的原生 JavaScript 交互代码，位于 `frontend/src/legacy/`。因此项目整体使用 Vue 和 TypeScript，但并非每段前端逻辑都已经迁移成 TypeScript。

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

登录和注册代码直接读写 `login_user`。首次请求个人发票或共享发票 API 时，Flask 会自动创建下面两个发票表。也可以在初始化数据库时手动执行这两段，字段与当前 `invoices/routes.py` 的建表语句一致：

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
- 删除 `login_user` 中的用户时，外键的 `ON DELETE CASCADE` 会删除该用户的个人发票记录；共享表没有对应级联关系。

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
| `/index#all_invoice` | 全部发票工作台 |
| `/index#projectShare` | 共享发票 |

直接打开 `/index` 会进入全部发票；前端会将 hash 规范为 `#all_invoice`。从共享发票点选“全部发票”可以回到该工作台。其他工作台页面也使用 hash 路由。

## 发票功能流程

1. Vue 将选中的图片以 `multipart/form-data` 上传至 `POST /api/invoices/recognize`。
2. Flask 校验文件后调用 RapidOCR，返回 OCR 原始文字和识别出的候选字段。
3. 前端显示可编辑表单，用户核对并修改识别结果。
4. 用户确认后，前端把原图和确认后的字段提交至 `POST /api/user/invoices`。
5. Flask 使用生成的随机文件名将原图保存到 `instance/invoices/`，并把用户 ID、原文件名、存储文件名和发票字段写入 `user_invoice`。
6. 前端调用 `GET /api/user/invoices` 获取当前用户的个人发票列表；下载原图时请求个人下载接口。
7. 用户主动分享个人发票后，Flask 将其加入 `shared_invoice`；共享页面通过 `GET /api/invoices` 查看共享列表。

OCR 当前支持 JPG、JPEG、PNG、WEBP、BMP；OCR 接口限制单文件不超过 12 MB。项目也允许部分非 OCR 类型用于共享上传，具体以后端 `invoices/routes.py` 的扩展名校验为准。

## 页面和接口

| 方法 | 接口 | 用途 |
|---|---|---|
| `POST` | `/api/invoices/recognize` | 上传图片并返回 OCR 识别结果 |
| `POST` | `/api/user/invoices` | 保存用户确认后的发票字段和原图 |
| `GET` | `/api/user/invoices` | 获取当前登录用户的个人发票 |
| `GET` | `/api/user/invoices/<id>/file` | 下载个人发票原图 |
| `POST` | `/api/user/invoices/<id>/share` | 将个人发票加入共享列表 |
| `GET` | `/api/invoices` | 获取共享发票列表 |
| `POST` | `/api/invoices` | 直接上传共享发票（兼容接口） |
| `GET` | `/api/invoices/<id>/file` | 下载共享发票原图 |

发票 API 需要 Flask 登录会话。浏览器不会自行传入发票所属用户 ID；后端从登录会话确定当前用户。

## 数据保存位置

- MySQL `login_user`：登录注册账户信息。
- MySQL `user_invoice`：个人发票记录及 OCR 校对确认后的字段。列表查询按当前登录用户筛选。
- MySQL `shared_invoice`：已分享发票的元信息和上传者信息。
- `instance/invoices/`：原始发票图片文件。数据库通过随机生成的 `stored_name` 找到图片，并保留 `original_name` 供下载命名。
- 浏览器 `localStorage`：部分演示性的报销单、文件夹和导入历史状态；这些状态尚未同步到 MySQL。

图片目录由 Flask 应用工厂在 [__init__.py](__init__.py) 中设为项目内的 `instance/invoices/`，启动时会自动创建。该目录需要保留，删除其中的图片后，相应数据库记录仍在，但原图无法下载。

## 构建前端

在 `E:\app\frontend` 执行：

```powershell
npm run build
```

该命令先执行 Vue/TypeScript 类型检查，再由 Vite 构建，输出到 `E:\app\static\vue`。Flask 从该目录提供页面和静态资源。
