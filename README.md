# 票夹：发票管理与项目共享平台

票夹是一个 Flask + Vue 的发票管理项目，提供登录注册页面和发票工作台界面。工作台包含发票列表、筛选与搜索、文件夹归档、报销单、项目共享、导入记录和模拟查验等交互。

> 当前项目仍包含本地演示功能：个人发票夹、文件夹和报销单保存在浏览器本地；共享发票保存在服务器，登录用户可以共同查看。查验、邮箱和微信导入仍为界面演示，不会连接真实服务。登录注册使用 Flask 和 MySQL。

## 目录

- [项目结构](#项目结构)
- [技术栈与依赖](#技术栈与依赖)
- [环境要求](#环境要求)
- [开发启动](#开发启动)
- [生产构建](#生产构建)
- [页面与路由](#页面与路由)
- [数据与配置](#数据与配置)
- [当前范围](#当前范围)

## 项目结构

```text
app/
├─ auth/                     # Flask 登录、注册和页面入口
│  └─ routes.py
├─ common/
│  └─ database.py            # MySQL 连接
├─ frontend/                 # Vue 3 + TypeScript + Vite
│  ├─ src/
│  │  ├─ views/              # 登录、注册、工作台页面
│  │  ├─ router/             # Vue Router 路由
│  │  ├─ styles/             # 页面样式
│  │  └─ legacy/             # 工作台现有交互的兼容代码
│  ├─ package.json
│  └─ vite.config.ts
├─ static/vue/                # Vue 生产构建产物，由构建命令生成
├─ __init__.py                # Flask 应用工厂
└─ run.py                     # Flask 开发服务器入口
```

## 技术栈与依赖

| 部分 | 技术 |
|---|---|
| 前端 | Vue 3、TypeScript、Vue Router、Vite、原生 CSS |
| 后端 | Python、Flask |
| 数据库访问 | MySQL、PyMySQL |
| 演示数据 | 浏览器 `localStorage` |

Python 直接依赖列在根目录的 [requirements.txt](requirements.txt)：Flask 提供 Web 路由，PyMySQL 连接 MySQL。Python 标准库（例如 `pathlib`、`sys`）无需单独安装。

清单固定了 Python 直接依赖的版本。前端依赖版本由 `frontend/package-lock.json` 固定，使用 `npm ci` 可按锁文件安装。

## 环境要求

- Python 3.13.11（当前开发环境；Flask 和 PyMySQL 也要求 Python 3.9 或更高版本）
- Node.js 24.14.0、npm 11.9.0（当前开发环境；项目的 `package.json` 也声明了兼容的 Node 版本范围）
- MySQL 8.x（用于登录和注册）

## 开发启动

先在项目根目录 `app/` 创建 Python 虚拟环境并安装依赖：

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

然后准备 MySQL 数据库和 `login_user` 用户表，并确认 [common/database.py](common/database.py) 中的连接地址、用户名、密码和数据库名称与本机环境一致。

如果尚未创建数据库，可按当前代码使用的数据库名创建基础表：

```sql
CREATE DATABASE invoice_app CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE invoice_app;

CREATE TABLE login_user (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL
);
```

在项目根目录 `app/` 下打开两个终端。

**终端一：启动 Flask**

```powershell
.\.venv\Scripts\python.exe run.py
```

Flask 默认监听 `http://127.0.0.1:5000`。

**终端二：启动 Vue**

```powershell
cd frontend
npm ci
npm run dev
```

打开 Vite 输出的本地网址，默认是 `http://localhost:5173/`。开发时需要同时运行 Flask 和 Vite；Vite 会把登录与注册表单提交转发给 Flask。

## 生产构建

在 `app/frontend/` 目录运行：

```powershell
npm ci
npm run build
```

Vite 会先进行 TypeScript 检查，再把构建文件输出到 `app/static/vue/`。之后从 `app/` 目录启动 Flask：

```powershell
.\.venv\Scripts\python.exe run.py
```

访问 `http://127.0.0.1:5000/`。Flask 会提供 Vue 构建页面；`/register` 和 `/index` 分别进入注册页和工作台。

## 页面与路由

| 路径 | 页面 | 说明 |
|---|---|---|
| `/` | 登录 | 登录表单由 Flask 处理 |
| `/register` | 注册 | 注册表单由 Flask 处理 |
| `/index` | 发票工作台 | Vue 工作台界面及本地演示交互 |

## 数据与配置

- 登录与注册通过 MySQL 的 `login_user` 表读写账户信息。项目没有提供数据库建表迁移脚本；首次运行前需要自行创建该表。
- 个人发票夹、文件夹、回收站和报销单演示数据保存在当前浏览器的 `localStorage`，清理浏览器站点数据会移除这些记录。
- 共享发票的字段保存在 MySQL 的 `shared_invoice` 表中；首次访问共享发票接口时会自动创建该表。原始文件保存在 `instance/shared-invoices/`，可用 `INVOICE_UPLOAD_FOLDER` 指定其他持久化目录。
- 登录使用 Flask session。部署时应设置稳定且私密的 `FLASK_SECRET_KEY`，并确保所有 Flask worker 使用同一个值。
- 当前工作台交互仍有一层原生 JavaScript 兼容代码，位于 `frontend/src/legacy/`；页面模板和样式已纳入 Vue 项目。
- 数据库连接参数目前写在 `common/database.py`。本地使用时请按实际环境修改；不要将真实密码提交到公开仓库。
