# 前端页面说明（登录 / 注册 / 工作台顶栏）

> 本次前端改动位于 `frontend` 分支，涉及登录页、注册页与工作台 `index.html` 的顶栏。
> 技术栈：原生 HTML / CSS / JavaScript，无任何前端框架；页面由 Flask + Jinja 服务端渲染。

## 一、改动文件

| 文件 | 说明 |
| --- | --- |
| `app/templates/login.html` | 登录页：字段校验、密码显隐、错误提示、加载态、接口预留 |
| `app/templates/register.html` | 注册页：新增确认密码实时校验、规则提示、加载态 |
| `app/static/css/auth.css` | 登录 / 注册页共用增强样式（提示条、校验态、按钮加载态） |
| `app/static/js/auth.js` | 登录 / 注册交互脚本，含 **JSON 接口预留位置** |
| `app/templates/index.html` | 工作台顶栏：未登录显示「登录 / 注册」，已登录显示用户名与「退出」；修复工作台内容被 `hidden` 隐藏导致首页空白的问题 |
| `app/static/css/index-auth.css` | 顶栏登录态补充样式（不改动原有 `index.css`） |
| `app/auth/routes.py` | 登录成功写入 `session`；错误改为渲染页面提示；新增 `GET /logout`；注册规则兜底 |
| `app/__init__.py` | 配置 `SECRET_KEY`（session 依赖，支持环境变量覆盖） |

## 二、页面功能

### 登录页

- 用户名、密码必填校验，失焦与输入时给出提示；
- 密码显示 / 隐藏切换（不改变表单字段名，仍为 `password`）；
- 服务端错误（用户不存在、密码错误）以页面内的提示条展示，并回填用户名；
- 登录成功写入 `session`，跳转 `/index`；点击「退出」访问 `/logout`。

### 注册页（确认密码实时校验）

| 场景 | 提示 | 颜色 |
| --- | --- | --- |
| 确认密码为空 | 请再次输入密码 | 红色 |
| 两次输入不一致 | 两次输入的密码不一致，请重新确认 | 红色 |
| 两次输入一致 | 两次输入的密码一致，验证通过 | 绿色 |
| 修改上方密码后 | 重新比对，不一致立即变红 | — |

其他规则：用户名 3~20 位（中英文 / 数字 / 下划线）；密码 8~20 位，**必须同时包含英文字母和数字**，且不含空格；提交前会再完整校验一次，不通过则阻止提交并聚焦第一个错误字段。

## 三、接口预留（后端对接位置）

当前页面默认走 **Flask 原生表单提交**：`POST /login`、`POST /register`，字段为 `username` / `password` / `password2`。这样即使禁用 JavaScript 也能正常登录注册。

若后端提供 JSON 接口（参考根目录 `API.md` 的 `/api/v1` 约定），只需修改 `app/static/js/auth.js` 顶部配置：

```js
var API_ENABLED = false;   // 改为 true 后走 fetch 调用
var API_BASE = '/api/v1';  // 后端实际地址
var API_ENDPOINTS = {
  login: '/auth/login',
  register: '/auth/register'
};
```

对应请求示例（详见 `auth.js` 中的 `submitLoginByApi()` / `submitRegisterByApi()` 注释）：

```http
POST /api/v1/auth/login
Content-Type: application/json

{ "username": "zhangsan", "password": "******" }
```

```json
{ "data": { "access_token": "...", "user": { "user_id": "101", "login_name": "zhangsan" } } }
```

> 说明：`API.md` 尚未定义登录 / 注册的具体路径与字段，以上为按现有文档风格预留的占位，
> 后端确定后只需调整 `auth.js` 中的接口路径、请求体键名与成功回调，页面逻辑无需改动。

## 四、后端配套改动（需要后端同学确认）

1. **`session` 登录态**：登录成功后写入 `session["username"]`，`index.html` 才能显示当前用户；
2. **`SECRET_KEY`**：`app/__init__.py` 中新增，默认值仅用于本地开发，部署时用环境变量 `INVOICE_SECRET_KEY` 覆盖；
3. **错误渲染**：登录 / 注册失败时返回带 `error` 变量的页面（HTTP 400/401/409），而不是纯文本链接；
4. **`GET /logout`**：清空会话并回到登录页；
5. **注册规则兜底**：用户名长度、密码长度、两次密码一致性在服务端再校验一次。

如果后端同学不希望改动 `routes.py`，可以只保留前端文件（`templates/`、`static/`）；
此时前端校验、确认密码提示、密码显隐仍可正常工作，只是登录态与错误提示条不会生效。

## 五、本地运行

```bash
pip install flask pymysql
python app/run.py        # 访问 http://127.0.0.1:5000
```

数据库连接配置在 `app/common/database.py`（默认 `localhost:3306 / demo01`），需要本地 MySQL 中存在 `login_user` 表。

## 六、自测记录

- Flask 测试客户端：25 项断言全部通过（三页渲染、注册校验、重名拦截、登录成功 / 失败、退出登录、登录态显示）；
- Microsoft Edge（Chromium 内核）实测：
  - 1440×900、1440×1000、1366×768、768×1024、390×844 均无横向滚动；
  - 确认密码「不一致 → 红色」「一致 → 绿色」「改密码后重新变红」均正确；
  - 密码显隐、空表单拦截、服务端错误提示、登录跳转与退出均正常；
  - 页面无 JavaScript 异常。

## 七、已知问题与后续建议

- 当前 `app/auth/routes.py` 明文比对 / 存储密码，仅适合课程演示，建议后续改为哈希（如 `werkzeug.security`）；
- `index.html` 的工作台数据仍来自浏览器 `localStorage` 演示数据，尚未接入真实发票接口；
- 注册成功后的提示通过 `/?registered=1` 查询参数展示，如后续改为前后端分离，可由接口返回结果替代。
