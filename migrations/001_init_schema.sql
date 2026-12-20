-- ============================================================
-- 项目内发票共享平台：初始化建表脚本
-- 依据：
--   migrations/项目内发票共享平台_MySQL关系图.md
--   migrations/项目内发票共享平台_ER图.drawio
-- 环境：MySQL 8.0.16+（CHECK 约束生效；生成列需 5.7.6+）
-- 约定：InnoDB / utf8mb4 / BIGINT UNSIGNED 主键 / DATETIME(3)
--
-- 与 ER 图属性层的两处刻意差异（关系文档中已说明）：
--   1) USER 不存 points_balance，余额 = SUM(POINT_LEDGER.delta_points)
--   2) NOTIFICATION 不用 reference_type/reference_id 多态引用，
--      改为 4 个可空目标外键，应用层保证至多 1 个非空
-- 认证凭据字段未定（公司 SSO 或平台账号），本脚本不建密码列。
--
-- 建议先在目标环境创建数据库（库名按环境调整）：
--   CREATE DATABASE IF NOT EXISTS invoice_share
--     DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
--   USE invoice_share;
-- ============================================================

SET NAMES utf8mb4;

-- ------------------------------------------------------------
-- 1. USER 平台用户
--    不含积分余额（由 POINT_LEDGER 汇总），不含认证凭据
-- ------------------------------------------------------------
CREATE TABLE `USER` (
  `user_id`        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `login_name`     VARCHAR(128)    NOT NULL COMMENT '登录名，唯一',
  `display_name`   VARCHAR(100)    NOT NULL,
  `role`           ENUM('USER','ADMIN') NOT NULL DEFAULT 'USER',
  `account_status` ENUM('PENDING','ACTIVE','DISABLED','DELETED') NOT NULL DEFAULT 'PENDING',
  `created_at`     DATETIME(3)     NOT NULL,
  `deleted_at`     DATETIME(3)     NULL COMMENT '逻辑删除时间，保留关联历史',
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `uk_user_login_name` (`login_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='平台用户';

-- ------------------------------------------------------------
-- 2. ACCOUNT_APPLICATION 账号开通申请
-- ------------------------------------------------------------
CREATE TABLE `ACCOUNT_APPLICATION` (
  `application_id`    BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `applicant_user_id` BIGINT UNSIGNED NOT NULL,
  `reviewer_user_id`  BIGINT UNSIGNED NULL,
  `status`            ENUM('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING',
  `reason`            VARCHAR(1000)   NULL,
  `submitted_at`      DATETIME(3)     NOT NULL,
  `reviewed_at`       DATETIME(3)     NULL,
  PRIMARY KEY (`application_id`),
  KEY `idx_acct_app_status_time` (`status`, `submitted_at`),
  KEY `idx_acct_app_applicant_time` (`applicant_user_id`, `submitted_at`),
  KEY `idx_acct_app_reviewer` (`reviewer_user_id`),
  CONSTRAINT `fk_acct_app_applicant` FOREIGN KEY (`applicant_user_id`)
    REFERENCES `USER` (`user_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_acct_app_reviewer` FOREIGN KEY (`reviewer_user_id`)
    REFERENCES `USER` (`user_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='账号开通申请';

-- ------------------------------------------------------------
-- 3. POINT_APPLICATION 积分申请
-- ------------------------------------------------------------
CREATE TABLE `POINT_APPLICATION` (
  `application_id`    BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `applicant_user_id` BIGINT UNSIGNED NOT NULL,
  `reviewer_user_id`  BIGINT UNSIGNED NULL,
  `requested_points`  BIGINT          NOT NULL,
  `reason`            VARCHAR(2000)   NOT NULL,
  `status`            ENUM('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING',
  `submitted_at`      DATETIME(3)     NOT NULL,
  `reviewed_at`       DATETIME(3)     NULL,
  PRIMARY KEY (`application_id`),
  KEY `idx_point_app_status_time` (`status`, `submitted_at`),
  KEY `idx_point_app_applicant_time` (`applicant_user_id`, `submitted_at`),
  KEY `idx_point_app_reviewer` (`reviewer_user_id`),
  CONSTRAINT `chk_point_app_requested_points` CHECK (`requested_points` > 0),
  CONSTRAINT `fk_point_app_applicant` FOREIGN KEY (`applicant_user_id`)
    REFERENCES `USER` (`user_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_point_app_reviewer` FOREIGN KEY (`reviewer_user_id`)
    REFERENCES `USER` (`user_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='积分申请';

-- ------------------------------------------------------------
-- 4. INVOICE_CATEGORY 发票类别
--    类别名称只保存在此表，发票/兑换只引用 category_id
-- ------------------------------------------------------------
CREATE TABLE `INVOICE_CATEGORY` (
  `category_id`   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `category_name` VARCHAR(80)     NOT NULL,
  `is_active`     BOOLEAN         NOT NULL DEFAULT TRUE COMMENT '停用不删除，保留历史类别',
  PRIMARY KEY (`category_id`),
  UNIQUE KEY `uk_invoice_category_name` (`category_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='发票类别字典';

-- ------------------------------------------------------------
-- 5. INVOICE 发票
--    文件二进制不入库，只存 file_uri；OCR 扩展字段进 ocr_payload
-- ------------------------------------------------------------
CREATE TABLE `INVOICE` (
  `invoice_id`       BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `uploader_user_id` BIGINT UNSIGNED NOT NULL,
  `category_id`      BIGINT UNSIGNED NOT NULL,
  `reviewer_user_id` BIGINT UNSIGNED NULL,
  `invoice_no`       VARCHAR(128)    NULL COMMENT '普通索引，不假定全局唯一',
  `amount`           DECIMAL(12,2)   NOT NULL,
  `issue_date`       DATE            NOT NULL,
  `ocr_status`       ENUM('SUCCESS','FAILED','NOT_RUN') NOT NULL,
  `ocr_payload`      JSON            NULL COMMENT '不同票种的扩展识别字段',
  `review_status`    ENUM('NOT_REQUIRED','PENDING','APPROVED','REJECTED') NOT NULL,
  `invoice_status`   ENUM('PENDING_REVIEW','AVAILABLE','REMOVED','USED','EXPIRED') NOT NULL,
  `file_uri`         VARCHAR(1024)   NOT NULL COMMENT '存储定位符，非文件二进制',
  `uploaded_at`      DATETIME(3)     NOT NULL,
  `expires_at`       DATETIME(3)     NOT NULL COMMENT '上传后最长 360 天',
  `reviewed_at`      DATETIME(3)     NULL,
  PRIMARY KEY (`invoice_id`),
  KEY `idx_invoice_pool` (`invoice_status`, `category_id`, `issue_date`, `amount`),
  KEY `idx_invoice_uploader` (`uploader_user_id`),
  KEY `idx_invoice_reviewer` (`reviewer_user_id`),
  KEY `idx_invoice_category` (`category_id`),
  KEY `idx_invoice_no` (`invoice_no`),
  CONSTRAINT `chk_invoice_amount` CHECK (`amount` > 0),
  CONSTRAINT `chk_invoice_expires` CHECK (
    `expires_at` > `uploaded_at`
    AND `expires_at` <= DATE_ADD(`uploaded_at`, INTERVAL 360 DAY)
  ),
  CONSTRAINT `fk_invoice_uploader` FOREIGN KEY (`uploader_user_id`)
    REFERENCES `USER` (`user_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_invoice_category` FOREIGN KEY (`category_id`)
    REFERENCES `INVOICE_CATEGORY` (`category_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_invoice_reviewer` FOREIGN KEY (`reviewer_user_id`)
    REFERENCES `USER` (`user_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='共享发票';

-- ------------------------------------------------------------
-- 6. REDEMPTION 兑换请求（一次请求可含多张发票）
-- ------------------------------------------------------------
CREATE TABLE `REDEMPTION` (
  `redemption_id`   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `buyer_user_id`   BIGINT UNSIGNED NOT NULL,
  `category_id`     BIGINT UNSIGNED NOT NULL,
  `requested_amount` DECIMAL(12,2)  NOT NULL,
  `date_from`       DATE            NOT NULL,
  `date_to`         DATE            NOT NULL,
  `status`          ENUM('MATCHED','COMPLETED','CANCELLED','EXPIRED','REVOKED') NOT NULL,
  `created_at`      DATETIME(3)     NOT NULL,
  `confirmed_at`    DATETIME(3)     NULL,
  `ended_at`        DATETIME(3)     NULL,
  PRIMARY KEY (`redemption_id`),
  KEY `idx_redemption_buyer_time` (`buyer_user_id`, `created_at`),
  KEY `idx_redemption_status_time` (`status`, `created_at`),
  KEY `idx_redemption_category` (`category_id`),
  CONSTRAINT `chk_redemption_requested_amount` CHECK (`requested_amount` > 0),
  CONSTRAINT `chk_redemption_date_range` CHECK (`date_from` <= `date_to`),
  CONSTRAINT `fk_redemption_buyer` FOREIGN KEY (`buyer_user_id`)
    REFERENCES `USER` (`user_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_redemption_category` FOREIGN KEY (`category_id`)
    REFERENCES `INVOICE_CATEGORY` (`category_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='发票兑换请求';

-- ------------------------------------------------------------
-- 7. REDEMPTION_ITEM 兑换明细（锁的唯一存放处）
--    active_invoice_id / consumed_invoice_id 为存储生成列：
--    同一发票同时只能有一个 ACTIVE 锁，且只能被 CONSUMED 一次
-- ------------------------------------------------------------
CREATE TABLE `REDEMPTION_ITEM` (
  `item_id`         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `redemption_id`   BIGINT UNSIGNED NOT NULL,
  `invoice_id`      BIGINT UNSIGNED NOT NULL,
  `amount_snapshot` DECIMAL(12,2)   NOT NULL COMMENT '匹配时的金额快照',
  `lock_status`     ENUM('ACTIVE','RELEASED','CONSUMED') NOT NULL,
  `locked_at`       DATETIME(3)     NULL,
  `released_at`     DATETIME(3)     NULL,
  `active_invoice_id` BIGINT UNSIGNED
    GENERATED ALWAYS AS (CASE WHEN `lock_status` = 'ACTIVE' THEN `invoice_id` ELSE NULL END) STORED,
  `consumed_invoice_id` BIGINT UNSIGNED
    GENERATED ALWAYS AS (CASE WHEN `lock_status` = 'CONSUMED' THEN `invoice_id` ELSE NULL END) STORED,
  PRIMARY KEY (`item_id`),
  UNIQUE KEY `uk_item_active_invoice` (`active_invoice_id`),
  UNIQUE KEY `uk_item_consumed_invoice` (`consumed_invoice_id`),
  UNIQUE KEY `uk_item_redemption_invoice` (`redemption_id`, `invoice_id`),
  CONSTRAINT `chk_item_amount_snapshot` CHECK (`amount_snapshot` > 0),
  CONSTRAINT `fk_item_redemption` FOREIGN KEY (`redemption_id`)
    REFERENCES `REDEMPTION` (`redemption_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_item_invoice` FOREIGN KEY (`invoice_id`)
    REFERENCES `INVOICE` (`invoice_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='兑换明细与发票锁';

-- ------------------------------------------------------------
-- 8. POINT_LEDGER 积分流水（积分余额的唯一事实来源）
--    只追加；余额 = SUM(delta_points)；允许负数余额
-- ------------------------------------------------------------
CREATE TABLE `POINT_LEDGER` (
  `ledger_id`            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id`              BIGINT UNSIGNED NOT NULL COMMENT '积分所属人',
  `operator_user_id`     BIGINT UNSIGNED NULL COMMENT '管理员/执行人',
  `redemption_id`        BIGINT UNSIGNED NULL,
  `point_application_id` BIGINT UNSIGNED NULL,
  `invoice_id`           BIGINT UNSIGNED NULL,
  `delta_points`         BIGINT          NOT NULL COMMENT '正数加分，负数扣分',
  `event_type`           ENUM('REDEMPTION_DEBIT','INVOICE_REWARD','APPLICATION_GRANT','ADMIN_ADJUSTMENT','REDEMPTION_REFUND','REWARD_REVERSAL') NOT NULL,
  `description`          VARCHAR(1000)   NULL,
  `idempotency_key`      VARCHAR(128)    NOT NULL COMMENT '防止重复入账',
  `created_at`           DATETIME(3)     NOT NULL,
  PRIMARY KEY (`ledger_id`),
  UNIQUE KEY `uk_ledger_idempotency_key` (`idempotency_key`),
  KEY `idx_ledger_user_time` (`user_id`, `created_at`),
  KEY `idx_ledger_redemption_event` (`redemption_id`, `event_type`),
  KEY `idx_ledger_point_app_event` (`point_application_id`, `event_type`),
  KEY `idx_ledger_invoice` (`invoice_id`),
  CONSTRAINT `chk_ledger_delta_points` CHECK (`delta_points` <> 0),
  CONSTRAINT `fk_ledger_user` FOREIGN KEY (`user_id`)
    REFERENCES `USER` (`user_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_ledger_operator` FOREIGN KEY (`operator_user_id`)
    REFERENCES `USER` (`user_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_ledger_redemption` FOREIGN KEY (`redemption_id`)
    REFERENCES `REDEMPTION` (`redemption_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_ledger_point_application` FOREIGN KEY (`point_application_id`)
    REFERENCES `POINT_APPLICATION` (`application_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_ledger_invoice` FOREIGN KEY (`invoice_id`)
    REFERENCES `INVOICE` (`invoice_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='积分流水';

-- ------------------------------------------------------------
-- 9. NOTIFICATION 站内消息
--    4 个目标外键至多 1 个非 NULL（应用层 + CHECK 双保险）
-- ------------------------------------------------------------
CREATE TABLE `NOTIFICATION` (
  `notification_id`      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `recipient_user_id`    BIGINT UNSIGNED NOT NULL,
  `message_type`         ENUM('ACCOUNT_REVIEW','INVOICE_REVIEW','POINT_APPLICATION','POINT_RESULT','INVOICE_REDEEMED') NOT NULL,
  `content`              VARCHAR(1000)   NOT NULL,
  `invoice_id`           BIGINT UNSIGNED NULL,
  `account_application_id` BIGINT UNSIGNED NULL,
  `point_application_id` BIGINT UNSIGNED NULL,
  `redemption_id`        BIGINT UNSIGNED NULL,
  `is_read`              BOOLEAN         NOT NULL DEFAULT FALSE,
  `created_at`           DATETIME(3)     NOT NULL,
  PRIMARY KEY (`notification_id`),
  KEY `idx_notification_recipient` (`recipient_user_id`, `is_read`, `created_at`),
  CONSTRAINT `chk_notification_single_target` CHECK (
    (`invoice_id` IS NOT NULL)
    + (`account_application_id` IS NOT NULL)
    + (`point_application_id` IS NOT NULL)
    + (`redemption_id` IS NOT NULL) <= 1
  ),
  CONSTRAINT `fk_notification_recipient` FOREIGN KEY (`recipient_user_id`)
    REFERENCES `USER` (`user_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_notification_invoice` FOREIGN KEY (`invoice_id`)
    REFERENCES `INVOICE` (`invoice_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_notification_account_app` FOREIGN KEY (`account_application_id`)
    REFERENCES `ACCOUNT_APPLICATION` (`application_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_notification_point_app` FOREIGN KEY (`point_application_id`)
    REFERENCES `POINT_APPLICATION` (`application_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_notification_redemption` FOREIGN KEY (`redemption_id`)
    REFERENCES `REDEMPTION` (`redemption_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='站内消息';

-- ------------------------------------------------------------
-- 10. AUDIT_LOG 管理操作审计
--     对象为多态引用（object_type + object_id），不设伪外键
-- ------------------------------------------------------------
CREATE TABLE `AUDIT_LOG` (
  `audit_id`         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `operator_user_id` BIGINT UNSIGNED NOT NULL,
  `action_type`      VARCHAR(64)     NOT NULL,
  `object_type`      VARCHAR(64)     NOT NULL,
  `object_id`        BIGINT UNSIGNED NOT NULL,
  `reason`           VARCHAR(1000)   NULL,
  `detail`           JSON            NULL COMMENT '操作前后数据摘要',
  `created_at`       DATETIME(3)     NOT NULL,
  PRIMARY KEY (`audit_id`),
  KEY `idx_audit_operator_time` (`operator_user_id`, `created_at`),
  KEY `idx_audit_object` (`object_type`, `object_id`),
  KEY `idx_audit_action_time` (`action_type`, `created_at`),
  CONSTRAINT `fk_audit_operator` FOREIGN KEY (`operator_user_id`)
    REFERENCES `USER` (`user_id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='管理操作审计日志';

-- ------------------------------------------------------------
-- 初始类别（需求文档 3.3：餐费、话费、交通、购物等）
-- ------------------------------------------------------------
INSERT IGNORE INTO `INVOICE_CATEGORY` (`category_name`, `is_active`) VALUES
  ('餐费', TRUE),
  ('话费', TRUE),
  ('交通', TRUE),
  ('购物', TRUE);
