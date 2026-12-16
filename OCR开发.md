# OCR 开发流程

## 目标

用户上传发票后，Flask 识别发票字段并返回前端。用户可以核对、修改识别结果；确认后，Flask 保存原始文件和最终字段。发票属于上传用户，用户可以在自己的“全部发票”中查看和下载。

## 当前项目状态

- 前端已经有文件选择、图片预览和发票字段核对表单。
- 当前“智能识别”流程使用预填演示字段，没有实际调用 OCR 引擎。
- 当前 Flask 的 `/api/invoices` 接口用于共享发票，会直接把发票写入 `shared_invoice`；个人发票库的读写接口还需要实现。
- Flask 上传目录由 [__init__.py](./__init__.py) 配置为 `instance/invoices`，应用启动时会自动创建。

## 目标流程

```mermaid
sequenceDiagram
    participant U as 用户
    participant V as Vue 前端
    participant F as Flask
    participant O as OCR 引擎
    participant D as MySQL 和文件目录

    U->>V: 选择发票文件
    V->>F: POST /api/invoices/recognize，发送文件
    F->>O: 识别文件中的发票字段
    O-->>F: 返回识别结果
    F-->>V: 返回日期、金额、销方等字段
    V-->>U: 展示可编辑的核对表单
    U->>V: 核对、修改并确认
    V->>F: POST /api/user/invoices，发送原文件和最终字段
    F->>D: 保存文件，并写入 user_invoice
    F-->>V: 返回已保存的发票记录
```

## 接口设计

接口路径是建议方案；实现时要注意，当前 `/api/invoices` 已用于共享发票，不能直接假设它已经具备个人发票功能。

### 1. 识别发票

`POST /api/invoices/recognize`

- 请求类型：`multipart/form-data`
- 请求内容：`file`
- Flask 校验文件格式和大小，调用 OCR 引擎识别。
- 返回识别出的字段，例如 `invoice_date`、`amount`、`seller`、`buyer`、`goods`。
- 此阶段只返回识别结果，不写入正式的 `user_invoice` 记录。
- OCR 可能识别错误或漏字段，前端必须允许用户修改；无法识别的字段留空即可。

前端在识别和核对期间保留原始 `File` 对象。用户确认时再次上传该文件，避免 OCR 请求阶段就把未确认的数据写入正式发票库。

### 2. 确认并保存

`POST /api/user/invoices`

- 请求类型：`multipart/form-data`
- 请求内容：原始 `file` 和用户确认后的发票字段。
- Flask 再次校验文件和字段，生成唯一文件名，将文件保存到 `instance/invoices`。
- Flask 将文件名、文件类型、文件大小、所属用户、最终发票字段和上传时间写入 `user_invoice`。
- 文件保存或数据库写入失败时，应返回错误；若数据库写入失败，应清理本次已保存的文件。

### 3. 查看个人发票

`GET /api/user/invoices`

返回当前登录用户的发票列表。后端根据 Flask session 确定用户 ID，并按 `owner_user_id` 查询，不能依赖前端传来的用户 ID。

### 4. 查看或下载发票文件

`GET /api/user/invoices/<invoice_id>/file`

Flask 根据发票 ID 查询记录，使用数据库中的 `stored_name` 找到文件，并用 `original_name` 作为下载文件名。查询时同时校验发票所属用户，避免返回其他用户的个人发票。

## 文件和数据库的分工

- 图片或 PDF 文件保存在 Flask 服务器的 `instance/invoices` 目录，不直接存成 MySQL 的二进制字段。
- `user_invoice.original_name` 保存用户上传时的文件名，用于显示和下载。
- `user_invoice.stored_name` 保存 Flask 生成的唯一文件名，用于定位服务器文件；实际文件名不要直接使用用户输入的文件名。
- 其他字段保存文件类型、大小、发票日期、金额、销售方、购买方、货物/服务、分类、上传者和上传时间。
- `owner_user_id` 关联 `login_user.id`，用于筛选个人发票。

如果以后分享个人发票，分享操作应作为单独流程处理。上传到个人发票库本身不应自动将记录加入 `shared_invoice`。

## 建议实现顺序

1. 确认 `user_invoice` 表结构和 `login_user.id` 的外键关系。
2. 选定适用于发票图片的 OCR 引擎，并定义统一的识别结果字段。
3. 实现识别接口，让前端真实收到 OCR 返回值，替换当前预填演示值。
4. 实现确认保存接口，把原文件保存到 `instance/invoices`，把确认后的字段写入 `user_invoice`。
5. 实现个人发票列表和文件下载接口，并将前端个人“全部发票”从 `localStorage` 切换为 Flask API。
6. 再实现单独的分享操作，将用户选择的发票加入共享流程。

## 完成标准

- 上传真实发票图片后，表单字段来自 OCR 响应，而不是演示默认值。
- 用户可以修改 OCR 结果，保存后 MySQL 中保存的是用户确认后的值。
- 原始文件实际存在于服务器文件目录；刷新页面或重新登录后仍可查看和下载。
- 用户只能在个人发票列表中看到自己的记录；下载接口也只返回所属用户的文件。
- 个人上传不会自动将发票加入共享列表。
