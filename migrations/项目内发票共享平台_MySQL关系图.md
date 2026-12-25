# 项目内发票共享平台：MySQL 关系图与逻辑模式

本文件把现有 E-R 图整理为可继续编写 MySQL DDL 的关系模型。列出的 SQL 类型是实施建议，未指定 MySQL 版本、认证方式或运行环境。

## 冗余控制与映射原则

- 积分余额以积分流水为唯一事实来源，不在 USER 表存 points_balance。余额通过积分流水汇总；若以后为性能加缓存，缓存必须可重建并在同一事务内更新。
- 类别名称只保存在 INVOICE_CATEGORY；发票和兑换请求使用 category_id。
- 临时锁只保存在 REDEMPTION_ITEM，避免 INVOICE 和兑换明细重复保存锁状态。
- REDEMPTION_ITEM.amount_snapshot 是有意保留的历史快照，防止发票当前金额变化影响已发生的兑换/匹配记录。
- 原 E-R 图中的 NOTIFICATION.reference_type/reference_id 改成目标外键列，便于数据库执行参照完整性。
- OCR 识别内容在发票核心字段外增加 ocr_payload JSON，以容纳不同票种的扩展字段；金额、日期、号码和类别等检索字段仍单独保存。

## Mermaid E-R 图

~~~mermaid
erDiagram
    USER ||--o{ ACCOUNT_APPLICATION : applicant
    USER o|--o{ ACCOUNT_APPLICATION : reviewer
    USER ||--o{ POINT_APPLICATION : applicant
    USER o|--o{ POINT_APPLICATION : reviewer
    USER ||--o{ INVOICE : uploader
    USER o|--o{ INVOICE : reviewer
    INVOICE_CATEGORY ||--o{ INVOICE : category
    USER ||--o{ REDEMPTION : buyer
    INVOICE_CATEGORY ||--o{ REDEMPTION : requested_category
    REDEMPTION ||--o{ REDEMPTION_ITEM : includes
    INVOICE ||--o{ REDEMPTION_ITEM : matched_invoice
    USER ||--o{ POINT_LEDGER : owner
    USER o|--o{ POINT_LEDGER : operator
    REDEMPTION o|--o{ POINT_LEDGER : source
    POINT_APPLICATION o|--o{ POINT_LEDGER : source
    INVOICE o|--o{ POINT_LEDGER : source
    USER ||--o{ NOTIFICATION : recipient
    INVOICE o|--o{ NOTIFICATION : target
    ACCOUNT_APPLICATION o|--o{ NOTIFICATION : target
    POINT_APPLICATION o|--o{ NOTIFICATION : target
    REDEMPTION o|--o{ NOTIFICATION : target
    USER ||--o{ AUDIT_LOG : operator
~~~

USER 同时以申请人、审核人、上传者、兑换人、积分所属人和操作人等角色参与关系；角色对应不同外键列。AUDIT_LOG 的对象使用 object_type/object_id 多态引用，不建立指向多张表的伪外键。

## 表定义

建议统一使用 InnoDB、utf8mb4，主键为 BIGINT UNSIGNED AUTO_INCREMENT；创建、更新时间用 DATETIME(3)。表中未另行说明的 ID 字段均为 BIGINT UNSIGNED。

### USER

| 字段 | 类型 | 约束与说明 |
|---|---|---|
| user_id | BIGINT UNSIGNED | PK |
| login_name | VARCHAR(128) | NOT NULL, UNIQUE |
| display_name | VARCHAR(100) | NOT NULL |
| email | VARCHAR(254) | NULL；已有账号可为空，新注册必填 |
| role | ENUM('USER','ADMIN') | NOT NULL |
| account_status | ENUM('PENDING','ACTIVE','DISABLED','DELETED') | NOT NULL |
| created_at | DATETIME(3) | NOT NULL |
| deleted_at | DATETIME(3) | NULL；逻辑删除时间，保留关联历史 |

不存积分余额。认证凭据字段由最终认证方式决定，本模型不假定密码登录或单点登录。

### ACCOUNT_APPLICATION

| 字段 | 类型 | 约束与说明 |
|---|---|---|
| application_id | BIGINT UNSIGNED | PK |
| applicant_user_id | BIGINT UNSIGNED | NOT NULL, FK → USER.user_id |
| reviewer_user_id | BIGINT UNSIGNED | NULL, FK → USER.user_id |
| status | ENUM('PENDING','APPROVED','REJECTED') | NOT NULL |
| reason | VARCHAR(1000) | NULL |
| submitted_at | DATETIME(3) | NOT NULL |
| reviewed_at | DATETIME(3) | NULL |

索引： (status, submitted_at), (applicant_user_id, submitted_at), reviewer_user_id。

### REGISTRATION_STATUS_ATTEMPT

| 字段 | 类型 | 约束与说明 |
|---|---|---|
| id | BIGINT | PK |
| username | VARCHAR(45) | NOT NULL；联合索引，不建用户外键，避免暴露或依赖账号存在性 |
| ip | VARCHAR(45) | NOT NULL；联合索引 |
| success | BOOLEAN | NOT NULL，默认 FALSE |
| attempted_at | DATETIME | NOT NULL |

索引：(username, ip, attempted_at)。仅用于注册审核状态查询限流，与登录失败记录分开。

### POINT_APPLICATION

| 字段 | 类型 | 约束与说明 |
|---|---|---|
| application_id | BIGINT UNSIGNED | PK |
| applicant_user_id | BIGINT UNSIGNED | NOT NULL, FK → USER.user_id |
| reviewer_user_id | BIGINT UNSIGNED | NULL, FK → USER.user_id |
| requested_points | BIGINT | NOT NULL, CHECK > 0 |
| reason | VARCHAR(2000) | NOT NULL |
| status | ENUM('PENDING','APPROVED','REJECTED') | NOT NULL |
| submitted_at | DATETIME(3) | NOT NULL |
| reviewed_at | DATETIME(3) | NULL |

索引： (status, submitted_at), (applicant_user_id, submitted_at), reviewer_user_id。

### INVOICE_CATEGORY

| 字段 | 类型 | 约束与说明 |
|---|---|---|
| category_id | BIGINT UNSIGNED | PK |
| category_name | VARCHAR(80) | NOT NULL, UNIQUE |
| is_active | BOOLEAN | NOT NULL, DEFAULT TRUE；停用不删除历史类别 |

### INVOICE

| 字段 | 类型 | 约束与说明 |
|---|---|---|
| invoice_id | BIGINT UNSIGNED | PK |
| uploader_user_id | BIGINT UNSIGNED | NOT NULL, FK → USER.user_id |
| category_id | BIGINT UNSIGNED | NOT NULL, FK → INVOICE_CATEGORY.category_id |
| reviewer_user_id | BIGINT UNSIGNED | NULL, FK → USER.user_id |
| invoice_no | VARCHAR(128) | NULL；普通索引，不假定全局唯一 |
| amount | DECIMAL(12,2) | NOT NULL, CHECK > 0 |
| issue_date | DATE | NOT NULL |
| ocr_status | ENUM('SUCCESS','FAILED','NOT_RUN') | NOT NULL |
| ocr_payload | JSON | NULL；扩展识别字段 |
| review_status | ENUM('NOT_REQUIRED','PENDING','APPROVED','REJECTED') | NOT NULL |
| invoice_status | ENUM('PENDING_REVIEW','AVAILABLE','REMOVED','USED','EXPIRED') | NOT NULL |
| file_uri | VARCHAR(1024) | NOT NULL；存储定位符，不将文件二进制放入此表 |
| uploaded_at | DATETIME(3) | NOT NULL |
| expires_at | DATETIME(3) | NOT NULL；上传后最长 360 天 |
| reviewed_at | DATETIME(3) | NULL |

组合索引： (invoice_status, category_id, issue_date, amount)。另为 uploader_user_id、reviewer_user_id 和 category_id 建索引。

### REDEMPTION

| 字段 | 类型 | 约束与说明 |
|---|---|---|
| redemption_id | BIGINT UNSIGNED | PK |
| buyer_user_id | BIGINT UNSIGNED | NOT NULL, FK → USER.user_id |
| category_id | BIGINT UNSIGNED | NOT NULL, FK → INVOICE_CATEGORY.category_id |
| requested_amount | DECIMAL(12,2) | NOT NULL, CHECK > 0 |
| date_from | DATE | NOT NULL |
| date_to | DATE | NOT NULL, CHECK date_from <= date_to |
| status | ENUM('MATCHED','COMPLETED','CANCELLED','EXPIRED','REVOKED') | NOT NULL |
| created_at | DATETIME(3) | NOT NULL |
| confirmed_at | DATETIME(3) | NULL |
| ended_at | DATETIME(3) | NULL |

索引： (buyer_user_id, created_at), (status, created_at), category_id。

### REDEMPTION_ITEM

| 字段 | 类型 | 约束与说明 |
|---|---|---|
| item_id | BIGINT UNSIGNED | PK |
| redemption_id | BIGINT UNSIGNED | NOT NULL, FK → REDEMPTION.redemption_id |
| invoice_id | BIGINT UNSIGNED | NOT NULL, FK → INVOICE.invoice_id |
| amount_snapshot | DECIMAL(12,2) | NOT NULL, CHECK > 0；该次匹配金额快照 |
| lock_status | ENUM('ACTIVE','RELEASED','CONSUMED') | NOT NULL |
| locked_at | DATETIME(3) | NULL |
| released_at | DATETIME(3) | NULL |
| active_invoice_id | BIGINT UNSIGNED | 生成列：ACTIVE 时等于 invoice_id，否则 NULL；UNIQUE |
| consumed_invoice_id | BIGINT UNSIGNED | 生成列：CONSUMED 时等于 invoice_id，否则 NULL；UNIQUE |

另加 UNIQUE(redemption_id, invoice_id)。active_invoice_id 的唯一索引确保同一发票同时只能有一个有效锁；consumed_invoice_id 防止同一发票被重复成功兑换。撤销兑换时，明细改为 RELEASED，发票状态恢复 AVAILABLE，消费唯一键随之清空。

### POINT_LEDGER

| 字段 | 类型 | 约束与说明 |
|---|---|---|
| ledger_id | BIGINT UNSIGNED | PK |
| user_id | BIGINT UNSIGNED | NOT NULL, FK → USER.user_id；积分所属人 |
| operator_user_id | BIGINT UNSIGNED | NULL, FK → USER.user_id；管理员/执行人 |
| redemption_id | BIGINT UNSIGNED | NULL, FK → REDEMPTION.redemption_id |
| point_application_id | BIGINT UNSIGNED | NULL, FK → POINT_APPLICATION.application_id |
| invoice_id | BIGINT UNSIGNED | NULL, FK → INVOICE.invoice_id |
| delta_points | BIGINT | NOT NULL, CHECK <> 0；正数加分，负数扣分 |
| event_type | ENUM('REDEMPTION_DEBIT','INVOICE_REWARD','APPLICATION_GRANT','ADMIN_ADJUSTMENT','REDEMPTION_REFUND','REWARD_REVERSAL') | NOT NULL |
| description | VARCHAR(1000) | NULL |
| idempotency_key | VARCHAR(128) | NOT NULL, UNIQUE；防止重复入账 |
| created_at | DATETIME(3) | NOT NULL |

索引： (user_id, created_at), (redemption_id, event_type), (point_application_id, event_type), invoice_id。积分可为负数；当前余额为该用户 delta_points 总和。

### NOTIFICATION

| 字段 | 类型 | 约束与说明 |
|---|---|---|
| notification_id | BIGINT UNSIGNED | PK |
| recipient_user_id | BIGINT UNSIGNED | NOT NULL, FK → USER.user_id |
| message_type | ENUM('ACCOUNT_REVIEW','INVOICE_REVIEW','POINT_APPLICATION','POINT_RESULT','INVOICE_REDEEMED') | NOT NULL |
| content | VARCHAR(1000) | NOT NULL |
| invoice_id | BIGINT UNSIGNED | NULL, FK → INVOICE.invoice_id |
| account_application_id | BIGINT UNSIGNED | NULL, FK → ACCOUNT_APPLICATION.application_id |
| point_application_id | BIGINT UNSIGNED | NULL, FK → POINT_APPLICATION.application_id |
| redemption_id | BIGINT UNSIGNED | NULL, FK → REDEMPTION.redemption_id |
| is_read | BOOLEAN | NOT NULL, DEFAULT FALSE |
| created_at | DATETIME(3) | NOT NULL |

应用层保证四个目标外键列至多一个非 NULL。索引： (recipient_user_id, is_read, created_at)。

### AUDIT_LOG

| 字段 | 类型 | 约束与说明 |
|---|---|---|
| audit_id | BIGINT UNSIGNED | PK |
| operator_user_id | BIGINT UNSIGNED | NOT NULL, FK → USER.user_id |
| action_type | VARCHAR(64) | NOT NULL |
| object_type | VARCHAR(64) | NOT NULL |
| object_id | BIGINT UNSIGNED | NOT NULL；多态对象 ID，不设 FK |
| reason | VARCHAR(1000) | NULL |
| detail | JSON | NULL；操作前后数据摘要 |
| created_at | DATETIME(3) | NOT NULL |

索引： (operator_user_id, created_at), (object_type, object_id), (action_type, created_at)。

## 关系基数

| 一端 | 多端 | 基数/含义 |
|---|---|---|
| USER | ACCOUNT_APPLICATION | 1:N 申请人；审核人是第二个可空 USER 外键 |
| USER | POINT_APPLICATION | 1:N 申请人；审批人是第二个可空 USER 外键 |
| USER | INVOICE | 1:N 上传者；审核人是第二个可空 USER 外键 |
| INVOICE_CATEGORY | INVOICE | 1:N |
| USER | REDEMPTION | 1:N 兑换人 |
| INVOICE_CATEGORY | REDEMPTION | 1:N 请求类别 |
| REDEMPTION | REDEMPTION_ITEM | 1:N；一次兑换含一张或多张发票 |
| INVOICE | REDEMPTION_ITEM | 1:N 历史匹配明细；有效锁和成功兑换受唯一约束限制 |
| USER | POINT_LEDGER | 1:N 积分所属人；执行人是第二个可空 USER 外键 |
| USER | NOTIFICATION | 1:N 接收人 |
| USER | AUDIT_LOG | 1:N 操作人 |

## 事务与状态规则

1. 确认兑换时在同一事务内锁定兑换请求、发票明细及相关账户；校验锁属于当前请求、积分足够、发票可用。
2. 同一事务内更新明细为 CONSUMED、发票为 USED、写入兑换双方积分流水、更新兑换状态并生成站内消息。任一步失败则整体回滚。
3. 结束/超时的未完成请求释放 ACTIVE 锁并填写 released_at。锁超时时长需求尚未指定。
4. 撤销兑换追加退款和积分回收流水，记录原因和管理员；明细置 RELEASED，发票重新置为 AVAILABLE，再次允许匹配和兑换。积分流水原记录不修改或删除。
5. 余额不足时允许上传者积分为负；积分流水 delta_points 不得限制为非负。
6. 文件清理按 expires_at 执行；发票元数据及审计记录的保留时间仍需按实际审计要求确定。
7. 用户、发票、申请和兑换采用逻辑删除或状态变更；外键删除策略建议 RESTRICT，避免级联删除财务流水和审计记录。

## 仍未由需求指定的项目

- 登录认证字段和认证方式。
- 匹配锁超时时长及自动释放频率。
- 各票种 OCR JSON 的具体字段结构。
- 数据库版本、索引/分区策略，以及文件和审计数据的备份保留策略。
