-- =====================================================================
-- 005_auth_tables.sql
-- 为合并进来的 auth/service.py（MySQL 注册 + 管理员审批 JSON 接口）补充所需表。
-- 只新增 user / account_application / notification 三张表，不改动本地已有表。
--
-- 与她的完整建表脚本 invoice_sharing_schema.sql 的差异：
--   1) 仓库已有自己的 invoice_category 等业务表，完整脚本会 DROP/覆盖同名表，不能直接执行；
--   2) 本地没有 invoice / point_application / redemption 表，因此 notification 去掉
--      对这三张表的外键，只保留 recipient_user_id 与 account_application_id 的外键；
--   3) 使用 CREATE TABLE IF NOT EXISTS，可重复执行。
-- =====================================================================

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `user` (
  `user_id`        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '用户ID',
  `login_name`     VARCHAR(128)    NOT NULL COMMENT '登录名，唯一',
  `display_name`   VARCHAR(100)    NOT NULL COMMENT '显示姓名',
  `password_hash`  VARCHAR(255)    NOT NULL COMMENT '登录密码哈希（Werkzeug 生成，绝不存明文）',
  `role`           ENUM('USER','ADMIN') NOT NULL DEFAULT 'USER' COMMENT '角色',
  `account_status` ENUM('PENDING','ACTIVE','DISABLED','DELETED') NOT NULL DEFAULT 'PENDING' COMMENT '账号状态',
  `created_at`     DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `deleted_at`     DATETIME(3)     NULL COMMENT '逻辑删除时间',
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `uk_user_login_name` (`login_name`),
  KEY `idx_user_status` (`account_status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='平台用户（合并自她的认证模块）';

CREATE TABLE IF NOT EXISTS `account_application` (
  `application_id`    BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '申请ID',
  `applicant_user_id` BIGINT UNSIGNED NOT NULL COMMENT '申请人 → user',
  `reviewer_user_id`  BIGINT UNSIGNED NULL     COMMENT '审核人 → user（待审时为空）',
  `status`            ENUM('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING' COMMENT '审批状态',
  `reason`            VARCHAR(1000)   NULL     COMMENT '申请理由',
  `submitted_at`      DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '提交时间',
  `reviewed_at`       DATETIME(3)     NULL     COMMENT '审批时间',
  PRIMARY KEY (`application_id`),
  KEY `idx_aa_status_time` (`status`, `submitted_at`),
  KEY `idx_aa_applicant_time` (`applicant_user_id`, `submitted_at`),
  KEY `idx_aa_reviewer` (`reviewer_user_id`),
  CONSTRAINT `fk_aa_applicant` FOREIGN KEY (`applicant_user_id`) REFERENCES `user` (`user_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_aa_reviewer` FOREIGN KEY (`reviewer_user_id`) REFERENCES `user` (`user_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='账号开通申请：申请与审批留痕';

CREATE TABLE IF NOT EXISTS `notification` (
  `notification_id`      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '消息ID',
  `recipient_user_id`    BIGINT UNSIGNED NOT NULL COMMENT '接收人 → user',
  `message_type`         ENUM('ACCOUNT_REVIEW','INVOICE_REVIEW','POINT_APPLICATION',
                              'POINT_RESULT','INVOICE_REDEEMED') NOT NULL COMMENT '消息类型',
  `content`              VARCHAR(1000)   NOT NULL COMMENT '消息内容',
  `invoice_id`           BIGINT UNSIGNED NULL COMMENT '目标：发票（本地暂无 invoice 表，不建外键）',
  `account_application_id` BIGINT UNSIGNED NULL COMMENT '目标：账号申请 → account_application',
  `point_application_id` BIGINT UNSIGNED NULL COMMENT '目标：积分申请（本地暂无该表，不建外键）',
  `redemption_id`        BIGINT UNSIGNED NULL COMMENT '目标：兑换请求（本地暂无该表，不建外键）',
  `is_read`              BOOLEAN         NOT NULL DEFAULT FALSE COMMENT '是否已读',
  `created_at`           DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  PRIMARY KEY (`notification_id`),
  KEY `idx_noti_unread` (`recipient_user_id`, `is_read`, `created_at`),
  KEY `idx_noti_account_app` (`account_application_id`),
  CONSTRAINT `fk_noti_recipient` FOREIGN KEY (`recipient_user_id`) REFERENCES `user` (`user_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_noti_account_app` FOREIGN KEY (`account_application_id`) REFERENCES `account_application` (`application_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='站内消息（账号审批通知用）';