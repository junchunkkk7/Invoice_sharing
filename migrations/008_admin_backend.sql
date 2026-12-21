-- =====================================================================
-- 008_admin_backend.sql
-- 管理后台接入真实数据库所需的表与字段。
--
-- 1. account_application 增加 review_reason：保存拒绝/审批说明。
-- 2. shared_invoice 增加 review_status / review_reason / reviewed_by / reviewed_at：
--    管理员在「发票管理」中审核共享池里的发票；已有共享发票默认 APPROVED。
-- 3. admin_audit_log：管理员关键操作留痕，供「审计日志」和「最近操作」读取。
-- 4. point_application / point_redemption：积分申请与兑换记录的后台表，
--    目前没有面向前端的写入入口，管理后台读取到空列表属于正常情况。
-- =====================================================================

SET NAMES utf8mb4;

ALTER TABLE `account_application`
  ADD COLUMN `review_reason` VARCHAR(1000) NULL COMMENT '审批说明/拒绝原因' AFTER `reviewed_at`;

ALTER TABLE `shared_invoice`
  ADD COLUMN `review_status` ENUM('PENDING','APPROVED','REMOVED') NOT NULL DEFAULT 'APPROVED' COMMENT '管理员审核状态',
  ADD COLUMN `review_reason` VARCHAR(1000) NULL COMMENT '审核/下架原因',
  ADD COLUMN `reviewed_by` VARCHAR(100) NULL COMMENT '审核管理员名称',
  ADD COLUMN `reviewed_at` DATETIME(3) NULL COMMENT '审核时间';

CREATE TABLE IF NOT EXISTS `admin_audit_log` (
  `log_id`           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '日志ID',
  `operator_user_id` INT NULL COMMENT '操作人 → login_user.id（系统操作为空）',
  `operator_name`    VARCHAR(100) NOT NULL COMMENT '操作人显示名称',
  `action`           VARCHAR(50)  NOT NULL COMMENT '操作类型：账号审批/用户管理/发票管理等',
  `target`           VARCHAR(255) NOT NULL COMMENT '操作对象（申请人或发票号）',
  `detail`           VARCHAR(1000) NOT NULL COMMENT '操作说明',
  `created_at`       DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '操作时间',
  PRIMARY KEY (`log_id`),
  KEY `idx_audit_time` (`created_at`, `log_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='管理后台审计日志';

CREATE TABLE IF NOT EXISTS `point_application` (
  `application_id`    BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '积分申请ID',
  `applicant_user_id` INT NOT NULL COMMENT '申请人 → login_user.id',
  `reviewer_user_id`  INT NULL COMMENT '审核人 → login_user.id',
  `points`            INT NOT NULL COMMENT '申请积分',
  `reason`            VARCHAR(1000) NULL COMMENT '申请理由',
  `status`            ENUM('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING' COMMENT '审批状态',
  `review_reason`     VARCHAR(1000) NULL COMMENT '拒绝原因',
  `submitted_at`      DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '提交时间',
  `reviewed_at`       DATETIME(3) NULL COMMENT '审批时间',
  PRIMARY KEY (`application_id`),
  KEY `idx_pa_status_time` (`status`, `submitted_at`),
  CONSTRAINT `fk_pa_applicant` FOREIGN KEY (`applicant_user_id`) REFERENCES `login_user` (`id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_pa_reviewer` FOREIGN KEY (`reviewer_user_id`) REFERENCES `login_user` (`id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='积分申请：审批留痕';

CREATE TABLE IF NOT EXISTS `point_redemption` (
  `redemption_id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '兑换记录ID',
  `user_id`       INT NOT NULL COMMENT '兑换人 → login_user.id',
  `invoice_id`    CHAR(32) NULL COMMENT '被兑换发票ID',
  `invoice_title` VARCHAR(200) NOT NULL DEFAULT '' COMMENT '发票标题快照',
  `points`        INT NOT NULL COMMENT '消耗积分',
  `status`        ENUM('COMPLETED','PENDING','REVOKED') NOT NULL DEFAULT 'COMPLETED' COMMENT '兑换状态',
  `review_reason` VARCHAR(1000) NULL COMMENT '撤销原因',
  `created_at`    DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '兑换时间',
  `revoked_at`    DATETIME(3) NULL COMMENT '撤销时间',
  PRIMARY KEY (`redemption_id`),
  KEY `idx_pr_user_time` (`user_id`, `created_at`),
  CONSTRAINT `fk_pr_user` FOREIGN KEY (`user_id`) REFERENCES `login_user` (`id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='积分/发票兑换记录';