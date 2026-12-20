-- =====================================================================
-- 005_auth_tables.sql
-- 为合并进来的“注册申请 + 管理员审批 + JSON 登录”功能补充字段与表。
--
-- 账号统一使用本地已有的 login_user 表（不新建 user 表）。
--   login_user 新增：display_name / role / account_status / created_at
--   account_status 默认 ACTIVE，已有账号不受影响；通过 /api/auth/register
--   新注册的账号显式写入 PENDING，审批通过后才变为 ACTIVE。
--
-- account_application / notification 的外键指向 login_user(id)（INT）。
-- 只新增字段和两张辅助表，不改动 login_user 已有列，也不动其他业务表。
-- =====================================================================

SET NAMES utf8mb4;

ALTER TABLE `login_user`
  ADD COLUMN `display_name`   VARCHAR(100) NULL COMMENT '显示姓名',
  ADD COLUMN `role`           ENUM('USER','ADMIN') NOT NULL DEFAULT 'USER' COMMENT '角色',
  ADD COLUMN `account_status` ENUM('PENDING','ACTIVE','DISABLED','DELETED') NOT NULL DEFAULT 'ACTIVE' COMMENT '账号状态',
  ADD COLUMN `created_at`     DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间';

CREATE TABLE IF NOT EXISTS `account_application` (
  `application_id`    BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '申请ID',
  `applicant_user_id` INT NOT NULL COMMENT '申请人 → login_user.id',
  `reviewer_user_id`  INT NULL COMMENT '审核人 → login_user.id（待审时为空）',
  `status`            ENUM('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING' COMMENT '审批状态',
  `reason`            VARCHAR(1000)   NULL     COMMENT '申请理由',
  `submitted_at`      DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '提交时间',
  `reviewed_at`       DATETIME(3)     NULL     COMMENT '审批时间',
  PRIMARY KEY (`application_id`),
  KEY `idx_aa_status_time` (`status`, `submitted_at`),
  KEY `idx_aa_applicant_time` (`applicant_user_id`, `submitted_at`),
  KEY `idx_aa_reviewer` (`reviewer_user_id`),
  CONSTRAINT `fk_aa_applicant` FOREIGN KEY (`applicant_user_id`) REFERENCES `login_user` (`id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_aa_reviewer` FOREIGN KEY (`reviewer_user_id`) REFERENCES `login_user` (`id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='账号开通申请：申请与审批留痕';

CREATE TABLE IF NOT EXISTS `notification` (
  `notification_id`      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '消息ID',
  `recipient_user_id`    INT NOT NULL COMMENT '接收人 → login_user.id',
  `message_type`         ENUM('ACCOUNT_REVIEW','INVOICE_REVIEW','POINT_APPLICATION',
                              'POINT_RESULT','INVOICE_REDEEMED') NOT NULL COMMENT '消息类型',
  `content`              VARCHAR(1000)   NOT NULL COMMENT '消息内容',
  `account_application_id` BIGINT UNSIGNED NULL COMMENT '目标：账号申请 → account_application',
  `is_read`              BOOLEAN         NOT NULL DEFAULT FALSE COMMENT '是否已读',
  `created_at`           DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  PRIMARY KEY (`notification_id`),
  KEY `idx_noti_unread` (`recipient_user_id`, `is_read`, `created_at`),
  KEY `idx_noti_account_app` (`account_application_id`),
  CONSTRAINT `fk_noti_recipient` FOREIGN KEY (`recipient_user_id`) REFERENCES `login_user` (`id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_noti_account_app` FOREIGN KEY (`account_application_id`) REFERENCES `account_application` (`application_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='站内消息（账号审批通知用）';