# 项目内发票共享平台 API 接口文档

> 版本：v1（多人开发协作稿）  
> Base path：`/api/v1`  
> 状态：目标接口契约，尚未在当前 Flask Demo 中完整实现。现有 Demo 页面路由见文末。

本文档供前端、后端、数据库及测试开发并行协作使用。接口以 JSON 为主，上传接口使用 `multipart/form-data`。接口字段采用 `snake_case`，JSON 响应统一使用 UTF-8。

## 1. 范围和约定

- 本接口依据 `用例图/需求分析.md` 和 `数据库业务图/项目内发票共享平台_MySQL关系图.md` 编写。
- 当前 Demo 使用 Flask + Jinja 服务端渲染；本文档定义的是前后端分离时使用的 JSON API，不代表这些接口已经存在。
- 所有日期使用 `YYYY-MM-DD`；时间使用 ISO 8601 格式并带时区，服务端统一返回 UTC，例如 `2026-11-30T08:30:00Z`。
- 金额使用十进制字符串，例如 `"125.50"`，避免浮点精度问题。积分为整数。
- ID 使用十进制字符串返回，避免前端 JavaScript 大整数精度丢失。
- 列表默认按创建时间倒序，采用 `page`（从 1 开始）和 `page_size`（默认 20，最大 100）分页。
- 接口返回的个人数据必须按当前登录用户隔离。角色或账号状态的判断必须由后端执行，不能依赖前端隐藏按钮。
- 所有写操作必须校验权限和业务状态；兑换确认、积分入账等操作必须事务化并支持幂等。

## 2. 认证与角色

认证方式仍需在阶段 0 确认（公司 SSO 或平台账号）。为便于前后端并行，暂按 Bearer Token 描述：登录成功后，客户端在请求头中传递 `Authorization: Bearer <access_token>`。若最终采用 Cookie Session，只需替换认证传输方式，不改变业务接口契约。

角色：

| 角色 | 权限范围 |
|---|---|
| `USER` | 查看/管理本人资料和发票，浏览共享池，申请兑换与积分，查看本人消息 |
| `ADMIN` | 管理用户、审核发票、审批积分申请、调整积分、查看全部兑换并撤销兑换、查看审计记录 |

账号状态：`PENDING`、`ACTIVE`、`DISABLED`、`DELETED`。只有 `ACTIVE` 账号可进行普通业务操作；`DELETED` 为逻辑删除，保留财务和审计历史。

## 3. 通用请求与响应

### 3.1 成功响应

单对象：

```json
{
  "data": {
    "user_id": "101",
    "display_name": "张三"
  },
  "meta": {}
}
```

分页列表：

```json
{
  "data": [],
  "meta": {
    "page": 1,
    "page_size": 20,
    "total": 0
  }
}
```

无响应体的成功操作使用 HTTP `204`。

### 3.2 错误响应

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "请求参数不正确。",
    "details": {
      "amount": "必须大于 0。"
    },
    "request_id": "req_abc123"
  }
}
```

`details` 可省略。错误码使用稳定的大写标识；前端不得依赖中文 `message` 判断业务分支。

| HTTP | 常见错误码 | 含义 |
|---:|---|---|
| 400 | `VALIDATION_ERROR`, `INVALID_STATE` | 参数格式错误或当前状态不允许该操作 |
| 401 | `UNAUTHENTICATED`, `TOKEN_EXPIRED` | 未登录或凭证失效 |
| 403 | `FORBIDDEN`, `ACCOUNT_DISABLED` | 无权限或账号已停用 |
| 404 | `NOT_FOUND` | 资源不存在，或当前用户无权访问 |
| 409 | `CONFLICT`, `INSUFFICIENT_POINTS`, `INVOICE_LOCKED`, `IDEMPOTENCY_CONFLICT` | 业务冲突 |
| 413 | `UPLOAD_TOO_LARGE` | 上传超过限制 |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | 文件类型不支持 |
| 422 | `OCR_FAILED` | OCR 结果不可用；若可手动补录，接口仍返回正常业务数据而非此错误 |
| 429 | `RATE_LIMITED` | 请求过于频繁 |
| 500 | `INTERNAL_ERROR` | 未预期的服务端错误 |
| 503 | `SERVICE_UNAVAILABLE` | 数据库或依赖服务暂不可用 |

## 4. 账号与当前用户

### `POST /account-applications`

提交开通账号申请。实际身份字段由 SSO/认证决策确定；`login_name` 应由可信身份源提供，不能由客户端任意冒用。

请求：

```json
{
  "login_name": "zhangsan@example.com",
  "display_name": "张三",
  "reason": "项目成员"
}
```

响应 `201`：`{ "application_id": "501", "status": "PENDING", "submitted_at": "..." }`

### `GET /account-applications/me`

查询当前用户最近的账号申请。未认证申请流程如何识别申请人，依赖最终身份接入方式。

### `GET /me`

查询当前用户：`user_id`、`login_name`、`display_name`、`role`、`account_status`、`created_at`。不返回密码、令牌或认证密钥。

### `GET /me/points`

返回当前积分余额：`{ "balance": 1200 }`。余额由积分流水汇总，不接受客户端更新。

### `GET /categories`

返回启用的发票类别：`[{ "category_id": "1", "category_name": "餐费" }]`。已停用类别不出现在普通用户可选列表中，但历史记录仍保留类别名称。

## 5. 发票上传、核对与共享池

### 发票状态

`invoice_status`：`DRAFT`、`PENDING_REVIEW`、`AVAILABLE`、`REMOVED`、`USED`、`EXPIRED`。  
`ocr_status`：`SUCCESS`、`FAILED`、`NOT_RUN`。  
`review_status`：`NOT_REQUIRED`、`PENDING`、`APPROVED`、`REJECTED`。

OCR 成功且用户提交确认后，状态为 `AVAILABLE`、审核状态为 `PENDING`（可用且等待管理员查看）；OCR 失败并由用户补录的发票，提交后状态为 `PENDING_REVIEW`。管理员审核通过后变为 `AVAILABLE`。`DRAFT` 为上传核对阶段新增状态，数据库实现需相应迁移或建立独立草稿表。

### `POST /invoice-drafts`

上传 1–10 张文件并执行 OCR。单次请求总大小最多 50 MB。`multipart/form-data` 字段 `files` 可重复出现；类别自动识别结果可由用户在提交阶段调整。每个文件生成一个草稿。

响应 `201`：

```json
{
  "data": [
    {
      "draft_id": "7001",
      "original_name": "invoice.jpg",
      "ocr_status": "SUCCESS",
      "ocr_result": {
        "invoice_no": "12345678",
        "amount": "125.50",
        "issue_date": "2026-10-01",
        "seller": "示例公司",
        "category_id": "1",
        "extra": {}
      },
      "expires_at": "2027-11-26T08:30:00Z"
    }
  ]
}
```

OCR 未识别时 `ocr_status` 为 `FAILED`，`ocr_result` 可为空。OCR 结果是建议值；用户不能通过提交接口覆盖 OCR 成功时的自动识别字段。识别有误时重新上传。OCR 失败时，允许用户填写必要字段并提交审核。

支持格式及恶意文件检查由后端按最终 OCR/存储服务实施。文件最多保留 360 天。草稿的存储期限、清理策略和上传临时文件存储方式需与数据库设计一起确定。

### `POST /invoice-drafts/{draft_id}/submit`

确认并提交草稿。草稿必须属于当前用户且尚未提交。

OCR 成功请求：

```json
{
  "category_id": "1"
}
```

服务端使用已保存的 OCR 核心字段，不接受 `amount`、`issue_date`、`invoice_no`、`seller` 等字段的更改。类别允许用户修改。

OCR 失败请求：

```json
{
  "category_id": "1",
  "manual_fields": {
    "amount": "125.50",
    "issue_date": "2026-10-01",
    "invoice_no": "12345678",
    "seller": "示例公司",
    "invoice_name": "餐饮服务"
  }
}
```

响应 `200` 返回发票摘要和当前状态。重试同一草稿提交应返回既有结果，不重复创建发票或通知。

### `GET /invoices/mine`

查询本人发票。查询参数：`status`、`q`、`page`、`page_size`、`sort`（`uploaded_desc`、`issue_date_asc`、`issue_date_desc`、`amount_asc`、`amount_desc`）。返回发票摘要、状态、上传时间和过期时间。

### `GET /invoices/{invoice_id}`

普通用户可查看本人发票，或共享池中当前可用的完整发票信息；已使用、移除或其他用户未公开的记录对普通用户返回 `404`。管理员可以查看全部状态。

发票对象字段：`invoice_id`、`uploader_user_id`（管理员或共享池详情可见）、`category_id`、`category_name`、`invoice_no`、`amount`、`issue_date`、`seller`、`invoice_name`、`ocr_status`、`ocr_payload`、`review_status`、`invoice_status`、`file_url`、`uploaded_at`、`expires_at`。

### `GET /invoice-pool`

浏览共享池中可用发票。查询参数：

| 参数 | 类型 | 说明 |
|---|---|---|
| `category_id` | string | 可选类别 |
| `min_amount` / `max_amount` | decimal string | 可选金额范围 |
| `date_from` / `date_to` | date | 可选开票日期范围，含起止日 |
| `q` | string | 可选发票号码、销售方或名称关键字 |
| `page` / `page_size` | integer | 分页 |

只返回 `AVAILABLE` 且未过期、未被有效锁定的发票。普通用户不得通过筛选参数查看其他状态记录。

## 6. 兑换与匹配

### 兑换状态

`MATCHED`、`COMPLETED`、`CANCELLED`、`EXPIRED`、`REVOKED`。

### `POST /redemptions/match`

按类别、金额和开票日期范围寻找组合并锁定匹配结果。

```json
{
  "category_id": "1",
  "requested_amount": "300.00",
  "date_from": "2026-01-01",
  "date_to": "2026-11-30"
}
```

匹配总金额必须不少于请求金额，且最多高出 300 元。优先发票张数最少，其次总金额差额最小。无匹配时返回 `200`，`data.redemption` 为 `null`、`data.items` 为空。匹配成功时返回 `redemption_id`、`status: MATCHED`、锁过期时间及发票明细，并在同一事务中锁定发票。锁定时长尚待产品确认；超时自动释放由后端负责。

请求头需携带 `Idempotency-Key`（唯一随机字符串）。同一用户以同一幂等键重试，返回原结果；同一幂等键用于不同请求返回 `409 IDEMPOTENCY_CONFLICT`。

### `POST /redemptions/{redemption_id}/confirm`

确认兑换。请求体为空。只有匹配请求所属人可确认，且需在锁有效时执行。服务器须原子地校验锁、发票状态和积分余额，标记发票为 `USED`，扣除兑换人积分并向上传者加分，写入积分流水并生成通知。

积分规则：每人民币 1 元对应 10 积分。任何一步失败整体回滚。余额不足返回 `409 INSUFFICIENT_POINTS`；锁已失效返回 `409 INVALID_STATE`。成功返回 `redemption_id`、`status: COMPLETED`、`total_amount`、`points_debited`。

### `POST /redemptions/{redemption_id}/cancel`

在兑换完成前，由请求所属用户取消匹配并释放锁。已完成兑换不能通过此接口撤销。

### `GET /redemptions/mine`

查询本人兑换记录。支持 `status`、`page`、`page_size`。返回兑换请求、匹配发票摘要、金额、状态和时间。

### `GET /redemptions/{redemption_id}`

请求所属用户查看本人记录；管理员可查看所有记录。普通用户不能读取其他用户的兑换信息。

## 7. 积分与申请

### `GET /me/points/ledger`

查询本人积分流水。查询参数：`event_type`、`from`、`to`、`page`、`page_size`。按 `created_at` 倒序。返回 `ledger_id`、`delta_points`、`event_type`、`description`、关联对象 ID 和 `created_at`。余额以所有流水 `delta_points` 求和为准。

积分变动类型：`REDEMPTION_DEBIT`、`INVOICE_REWARD`、`APPLICATION_GRANT`、`ADMIN_ADJUSTMENT`、`REDEMPTION_REFUND`、`REWARD_REVERSAL`。

### `POST /point-applications`

提交积分申请：

```json
{
  "requested_points": 500,
  "reason": "本月项目报销需要"
}
```

`requested_points` 必须为正整数，`reason` 必填。响应 `201` 返回 `application_id`、`status: PENDING` 和 `submitted_at`。

### `GET /point-applications/mine`

查询本人积分申请，支持 `status`、`page`、`page_size`。

## 8. 站内消息

### `GET /notifications`

查询当前用户消息，支持 `unread_only`（默认 `false`）、`page`、`page_size`。返回 `notification_id`、`message_type`、`content`、关联对象 ID、`is_read`、`created_at`。

### `GET /notifications/unread-count`

返回 `{ "count": 3 }`，供页面红点显示。

### `POST /notifications/{notification_id}/read`

将本人消息标记为已读。重复调用成功（幂等）；不能修改其他用户的消息。

### `POST /notifications/read-all`

将当前用户全部未读消息标记为已读。返回 `204`。

## 9. 管理员接口

以下接口仅限 `ADMIN`。建议管理员列表均分页，并支持明确列出的状态筛选。

### 用户与账号

| 方法与路径 | 说明 |
|---|---|
| `GET /admin/account-applications` | 查询账号开通申请；`status`、分页 |
| `POST /admin/account-applications/{application_id}/review` | 审批申请；请求 `{"decision":"APPROVED"}` 或 `{"decision":"REJECTED","reason":"..."}` |
| `GET /admin/users` | 搜索用户；`q`、`account_status`、分页；返回积分余额 |
| `GET /admin/users/{user_id}` | 用户详情及账号状态 |
| `PATCH /admin/users/{user_id}` | 更新 `display_name` 或状态；允许 `ACTIVE`/`DISABLED`，离职删除走专用接口 |
| `DELETE /admin/users/{user_id}` | 逻辑删除账号，保留历史记录；不得删除最后一个可用管理员 |
| `GET /admin/users/{user_id}/points/ledger` | 查看指定用户积分流水，分页 |
| `POST /admin/users/{user_id}/points/adjustments` | 手动调分；见下例 |

调分请求：

```json
{
  "delta_points": 100,
  "reason": "管理员补录"
}
```

`delta_points` 不可为 0，理由必填。服务端记录操作人、调整说明和积分流水；负数余额允许存在。请求头使用 `Idempotency-Key` 防止重复调分。

### 发票审核与管理

| 方法与路径 | 说明 |
|---|---|
| `GET /admin/invoices` | 查询所有发票；支持 `invoice_status`、`review_status`、`uploader_user_id`、日期和分页筛选 |
| `GET /admin/invoices/{invoice_id}` | 查看完整发票资料、上传人、审核与兑换信息 |
| `POST /admin/invoices/{invoice_id}/review` | 审核手动补录发票；`{"decision":"APPROVED"}` 或 `{"decision":"REJECTED","reason":"..."}` |
| `POST /admin/invoices/{invoice_id}/remove` | 驳回、删除或下架，统一移出可用池；请求 `{"reason":"..."}` |

管理员审核、移除均写入 `AUDIT_LOG`。状态不允许的操作返回 `409 INVALID_STATE`。

### 积分申请

| 方法与路径 | 说明 |
|---|---|
| `GET /admin/point-applications` | 查询积分申请；`status`、`applicant_user_id`、分页 |
| `POST /admin/point-applications/{application_id}/review` | 审批；`{"decision":"APPROVED"}` 或 `{"decision":"REJECTED","reason":"..."}` |

批准时申请状态更新、积分流水入账、申请人通知必须在同一事务中完成；仅 `PENDING` 可审批，重复处理返回既有结果或 `409 INVALID_STATE`，不得重复加分。

### 兑换与审计

| 方法与路径 | 说明 |
|---|---|
| `GET /admin/redemptions` | 查询所有兑换；`status`、用户 ID、日期和分页筛选 |
| `GET /admin/redemptions/{redemption_id}` | 查看兑换详情及发票明细 |
| `POST /admin/redemptions/{redemption_id}/revoke` | 撤销已完成兑换；请求 `{"reason":"..."}` |
| `GET /admin/audit-logs` | 查询管理操作审计；支持操作者、操作类型、对象和日期筛选 |

撤销只能针对 `COMPLETED` 兑换。事务内将兑换改为 `REVOKED`，退还兑换人积分，回收上传者奖励（余额可为负），恢复发票可用状态，追加两笔积分流水并记录原因和操作人。重复撤销不得重复退款或回收积分。

## 10. 数据对象关键字段

### 发票 `invoice`

`invoice_id`、`uploader_user_id`、`category_id`、`category_name`、`invoice_no`、`amount`、`issue_date`、`seller`、`invoice_name`、`ocr_status`、`ocr_payload`、`review_status`、`invoice_status`、`file_url`、`uploaded_at`、`expires_at`。

### 兑换 `redemption`

`redemption_id`、`buyer_user_id`、`category_id`、`requested_amount`、`date_from`、`date_to`、`status`、`items`、`created_at`、`confirmed_at`、`ended_at`。明细含 `invoice_id`、`amount_snapshot`、`lock_expires_at`。

### 积分流水 `point_ledger`

`ledger_id`、`user_id`、`operator_user_id`、`redemption_id`、`point_application_id`、`invoice_id`、`delta_points`、`event_type`、`description`、`created_at`。流水只追加，不允许通过 API 修改或删除。

## 11. 当前 Demo 已有的页面路由（非 JSON API）

这些路径由 Flask + Jinja 返回 HTML 或执行表单跳转，仅供当前原型使用：

| 方法与路径 | 当前行为 |
|---|---|
| `GET /` | 发票列表、搜索/筛选页面 |
| `POST /upload` | 上传一张图片并跳转到编辑页 |
| `GET /uploads/{filename}` | 返回上传图片 |
| `GET, POST /invoice/{invoice_id}/edit` | 查看/修改发票并返回 HTML |
| `POST /invoice/{invoice_id}/delete` | 删除发票并跳转首页 |

不要让独立前端直接依赖这些页面路由作为正式 API；正式联调使用本文的 `/api/v1` JSON 契约。

## 12. 尚待产品/技术负责人确认

这些决定会影响实现，但不阻塞各模块先按本契约开发：

1. 公司 SSO、登录方式及未认证账号申请人的可信身份来源。
2. 匹配锁的有效时长和自动释放频率。
3. 支持的发票文件类型、OCR 服务，以及 `ocr_payload` 的字段范围。
4. 发票草稿存储方式、草稿过期时间；数据库需加 `DRAFT` 状态或独立草稿表。
5. 是否使用 `Idempotency-Key` 的统一存储周期和重复请求返回策略。
6. 文件访问链接是否使用短时签名 URL，以及上传者身份信息对普通用户的展示范围。

## 13. 并行开发约定

- 前端先按本文件的字段和错误码 mock 接口；如需改字段，先在 API 文档中协调并更新版本。
- 后端按资源/业务模块实现路由，统一复用认证、分页、错误响应和参数校验。
- 数据库修改同步更新关系说明和迁移脚本；不得直接删除历史积分流水、兑换记录或审计日志。
- 写接口先定义状态校验和事务范围，再并行接入页面。所有扣分、加分、审核和兑换操作需具备防重处理。
- 新增/变更接口时更新本文件中的方法、路径、请求/响应示例、权限和错误码。
