# 登录注册接入数据库说明

本文对应当前项目 `D:\InvoiceDemo\Invoice_sharing-main`，数据库为 MySQL 8.0 的 `invoice_sharing`。

## 1. 为什么之前登录注册跑不通

1. 旧认证代码把账号表写成了 `login_user`，而新设计只有 `user`；原代码还硬编码了 `root/123456`、`invoice_app`，该库在本机不存在，且密码错误。
2. 原 `user` 表只有登录名、显示姓名、角色、状态，没有密码或密码哈希列。你的设计文档也注明了“登录认证字段尚未定”。
3. 项目根目录被解压为 `Invoice_sharing-main`，带连字符不能作为 Python 包名；仓库里还残留了另一个不完整的 `app/` 演示目录。原来直接 `python run.py` 会误加载旧 `app`，请求又打到旧 `demo01.login_user`，并没有运行根目录这份 Vue/Flask 项目。
4. 原发票代码从 `login_user` 查当前用户；只改登录逻辑会让登录后的发票接口报“当前登录用户不存在”。

现在这四处已经统一处理。

## 2. 最终数据模型（只增加了一个认证字段）

保留你设计的 10 张表、22 个外键、1 个余额视图不变，只给 `user` 增加：

```sql
`password_hash` VARCHAR(255) NOT NULL
  COMMENT '登录密码哈希（Werkzeug 生成，绝不存明文）'
```

不新增 `login_user`，也不把明文密码写进数据库。字段位置在 `display_name` 后，完整 DDL 见 [invoice_sharing_schema.sql](migrations/invoice_sharing_schema.sql)。

### 注册（一个事务）

1. 校验用户名（3–50 个字符，允许中文、字母、数字、`_ . @ -`）、密码（6–128 个字符）、确认密码、显示姓名（最长 100）。
2. 检查登录名是否重复，并用 `uk_user_login_name` 唯一索引兜住并发重复；重复返回 `409 USERNAME_TAKEN`。
3. `generate_password_hash(password)` 生成密码哈希（当前 Werkzeug 默认 scrypt）。
4. 插入 `user`：`role='USER'`、`account_status='PENDING'`。
5. 插入 `account_application`：`status='PENDING'`、`reason`、`applicant_user_id`。
6. 给所有 `role='ADMIN' AND account_status='ACTIVE'` 的管理员各插入一条 `notification`（`message_type='ACCOUNT_REVIEW'`，关联申请 ID）。
7. 全部成功才 `COMMIT`；任何一步失败都 `ROLLBACK`。

### 审批（一个事务）

`python manage.py approve-user <申请人> --reviewer <管理员>` 会：

1. 锁定申请人及最新账号申请。
2. 验证审批人存在、角色为 `ADMIN`、账号为 `ACTIVE`。
3. 只允许 `PENDING → ACTIVE`、`account_application PENDING → APPROVED`。
4. 写入 `reviewer_user_id`、`reviewed_at=NOW(3)`，并给申请人插入审批通过通知。
5. 重复审批已激活账号是幂等的，不重复写审批。

### 登录

1. 按 `login_name` 查询 `user`，用 `check_password_hash` 校验；用户不存在和密码错误都返回 `INVALID_CREDENTIALS`。
2. `PENDING` 返回 `ACCOUNT_PENDING`；`DISABLED` 返回 `ACCOUNT_DISABLED`；只有 `ACTIVE` 成功。
3. 成功后 `session.clear()`，写入 `user_id`、`username`、`role`，设置 8 小时有效期；Cookie 默认 `HttpOnly`、`SameSite=Lax`。
4. 发票接口的 `_login_required` 每次访问都会用 `user.user_id + account_status='ACTIVE'` 复核；账号停用后立即失效。

## 3. 从现有数据库升级

当前机器的 `invoice_sharing` 已经有初版 10 张表，本任务已经执行了迁移并验证 `password_hash` 存在。

以后在其他电脑上，如果已经执行过初版建表脚本：

```powershell
python manage.py migrate-auth
python manage.py db-check
```

也可以手工执行 [002_add_user_password_hash.sql](migrations/002_add_user_password_hash.sql)。它是 `ALTER TABLE`，只应执行一次；全新数据库直接执行完整版即可。

本机迁移只增加列，没有清空或修改原有业务数据。`user`、`account_application` 原来都是空表。

## 4. 配置与启动

项目根目录 `.env`（本机已配置好；仓库里只保留 [.env.example](.env.example)）：

```dotenv
MYSQL_HOST=127.0.0.1
MYSQL_PORT=3306
MYSQL_USER=root
MYSQL_PASSWORD=你的密码
MYSQL_DATABASE=invoice_sharing
FLASK_SECRET_KEY=请使用足够长的随机字符串
```

`.env` 中原来供 `demo/` 使用的 `INVOICE_DB_NAME=invoice_demo`、`INVOICE_DEMO_SECRET` 保持不变；本项目读取 `MYSQL_DATABASE` 和 `FLASK_SECRET_KEY`。本机已追加了新的库名和随机会话密钥。

```powershell
cd D:\InvoiceDemo\Invoice_sharing-main
conda activate invoice-demo
python -m pip install -r requirements.txt
python manage.py db-check
python manage.py create-admin admin --display-name "系统管理员"
python run.py
```

浏览器打开 `http://127.0.0.1:5000/`。注册后需要管理员审批：

```powershell
python manage.py list-pending
python manage.py approve-user zhangsan --reviewer admin
```

默认关闭 Flask debug；需要时可设置 `$env:FLASK_DEBUG='1'`，端口可用 `$env:FLASK_PORT='5001'` 覆盖。

## 5. 验证

```powershell
# 默认单测（不依赖 MySQL）
python -m unittest discover -s tests -v

# 包含真实 MySQL 的注册→待审→审批→登录→停用流程；测试数据自动清理
$env:RUN_MYSQL_TESTS='1'
python -m unittest discover -s tests -v
```

认证测试在 [tests/test_auth.py](tests/test_auth.py)。发票兼容测试已改为使用 `user_id` 会话和 `user.user_id` 外键。

完整前端在修改后需要重新构建，见根目录 README 的“构建前端”。只看接口也可直接用 `/api/auth/register`、`/api/auth/login`、`/api/auth/me`、`/api/auth/logout`。

## 6. 尚未做的部分

- 没有制作管理员后台审批页面；当前审批通过命令行完成。数据库中的通知已经写入，后续可以直接开发管理员消息列表。
- 没有把原有个人/共享发票接口整体改写成新 `invoice/redemption/point_ledger` 业务模型；它们目前用的是由 `user.user_id` 引用的兼容表 `user_invoice`、`shared_invoice`。本次只保证登录注册和登录后的原有访问链路可用。
- 没有制作找回密码、邮箱/短信验证、登录限流、企业 SSO；这些属于后续安全和认证功能。
- 生产环境还应使用独立低权限数据库账号、HTTPS、Secure Cookie，并在反向代理层配置限流与安全头。
