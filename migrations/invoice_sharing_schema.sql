-- =====================================================================
-- 项目内发票共享平台 · MySQL 8.0 建表脚本
-- 依据：migrations/项目内发票共享平台_ER图.drawio
--       migrations/项目内发票共享平台_MySQL关系图.md
--      用例图/需求分析.md
-- 约定：InnoDB / utf8mb4 / BIGINT UNSIGNED 自增主键 / DATETIME(3)
-- 关系：E-R 图中的 22 条关系线，在本脚本中落实为 22 个外键约束
-- 登录：user.password_hash 保存 Werkzeug 生成的密码哈希，不保存明文密码；
--       注册账号为 PENDING，并由 account_application 记录申请与审批。
-- 执行：mysql -u root -p < 项目内发票共享平台_建表脚本.sql
-- =====================================================================

SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS `invoice_sharing`
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_0900_ai_ci;

USE `invoice_sharing`;

-- 先按依赖倒序清理，保证脚本可以重复执行（会清空本库数据，生产环境勿直接运行）
SET FOREIGN_KEY_CHECKS = 0;
DROP VIEW  IF EXISTS `v_user_points`;
DROP TABLE IF EXISTS `audit_log`;
DROP TABLE IF EXISTS `notification`;
DROP TABLE IF EXISTS `point_ledger`;
DROP TABLE IF EXISTS `redemption_item`;
DROP TABLE IF EXISTS `redemption`;
DROP TABLE IF EXISTS `invoice`;
DROP TABLE IF EXISTS `invoice_category`;
DROP TABLE IF EXISTS `point_application`;
DROP TABLE IF EXISTS `account_application`;
DROP TABLE IF EXISTS `user`;
SET FOREIGN_KEY_CHECKS = 1;


-- ---------------------------------------------------------------------
-- 1. user 用户
--    平台唯一的身份主体。申请人、审核人、上传者、兑换人、积分所有人、
--    操作人都复用这一张表，通过不同外键列区分角色。
--    刻意不存 points_balance：余额 = point_ledger.delta_points 之和。
-- ---------------------------------------------------------------------
CREATE TABLE `user` (
  `user_id`        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '用户ID',
  `login_name`     VARCHAR(128)    NOT NULL                COMMENT '登录名，唯一',
  `display_name`   VARCHAR(100)    NOT NULL                COMMENT '显示姓名',
  `password_hash`  VARCHAR(255)    NOT NULL                COMMENT '登录密码哈希（Werkzeug 生成，绝不存明文）',
  `role`           ENUM('USER','ADMIN') NOT NULL DEFAULT 'USER' COMMENT '角色',
  `account_status` ENUM('PENDING','ACTIVE','DISABLED','DELETED') NOT NULL DEFAULT 'PENDING' COMMENT '账号状态',
  `created_at`     DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `deleted_at`     DATETIME(3)     NULL                    COMMENT '逻辑删除时间；保留历史关联',
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `uk_user_login_name` (`login_name`),
  KEY `idx_user_status` (`account_status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='用户：所有角色的统一身份主体';


-- ---------------------------------------------------------------------
-- 2. account_application 账号开通申请
--    账号开通是"申请—审批"单据，需要保留申请人、审核人、理由与时间，
--    不能只靠 user.account_status 表达。
-- ---------------------------------------------------------------------
CREATE TABLE `account_application` (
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


-- ---------------------------------------------------------------------
-- 3. point_application 积分申请
--    记录"想要的积分"（意图），审批通过后由 point_ledger 入账（事实）。
-- ---------------------------------------------------------------------
CREATE TABLE `point_application` (
  `application_id`     BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '申请ID',
  `applicant_user_id`  BIGINT UNSIGNED NOT NULL COMMENT '申请人 → user',
  `reviewer_user_id`   BIGINT UNSIGNED NULL     COMMENT '审批人 → user',
  `requested_points`   BIGINT          NOT NULL COMMENT '申请积分（正整数）',
  `reason`             VARCHAR(2000)   NOT NULL COMMENT '申请理由',
  `status`             ENUM('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING' COMMENT '审批状态',
  `submitted_at`       DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '提交时间',
  `reviewed_at`        DATETIME(3)     NULL     COMMENT '审批时间',
  PRIMARY KEY (`application_id`),
  KEY `idx_pa_status_time` (`status`, `submitted_at`),
  KEY `idx_pa_applicant_time` (`applicant_user_id`, `submitted_at`),
  KEY `idx_pa_reviewer` (`reviewer_user_id`),
  CONSTRAINT `ck_pa_points` CHECK (`requested_points` > 0),
  CONSTRAINT `fk_pa_applicant` FOREIGN KEY (`applicant_user_id`) REFERENCES `user` (`user_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_pa_reviewer` FOREIGN KEY (`reviewer_user_id`) REFERENCES `user` (`user_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='积分申请：申请—审批单据';


-- ---------------------------------------------------------------------
-- 4. invoice_category 发票类别
--    类别字典。发票与兑换只存 category_id，避免类别名重复存储；
--    停用用 is_active，不删除历史类别。
-- ---------------------------------------------------------------------
CREATE TABLE `invoice_category` (
  `category_id`   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '类别ID',
  `category_name` VARCHAR(80)     NOT NULL COMMENT '类别名称，唯一',
  `is_active`     BOOLEAN         NOT NULL DEFAULT TRUE COMMENT '是否启用',
  PRIMARY KEY (`category_id`),
  UNIQUE KEY `uk_category_name` (`category_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='发票类别字典：餐费/话费/交通/购物等';


-- ---------------------------------------------------------------------
-- 5. invoice 发票
--    共享池的核心资源。一次上传一行，文件本体存对象存储/磁盘，
--    这里只存 file_uri。OCR、审核、可用性拆成三个独立状态列。
-- ---------------------------------------------------------------------
CREATE TABLE `invoice` (
  `invoice_id`       BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '发票ID',
  `uploader_user_id` BIGINT UNSIGNED NOT NULL COMMENT '上传人 → user',
  `category_id`      BIGINT UNSIGNED NOT NULL COMMENT '类别 → invoice_category',
  `reviewer_user_id` BIGINT UNSIGNED NULL     COMMENT '审核人 → user',
  `invoice_no`       VARCHAR(128)    NULL     COMMENT '发票号码；普通索引，不假定全局唯一',
  `amount`           DECIMAL(12,2)   NOT NULL COMMENT '发票金额（元）',
  `issue_date`       DATE            NOT NULL COMMENT '开票日期',
  `ocr_status`       ENUM('SUCCESS','FAILED','NOT_RUN') NOT NULL DEFAULT 'NOT_RUN' COMMENT 'OCR识别结果',
  `ocr_payload`      JSON            NULL     COMMENT 'OCR扩展字段（按票种不同）',
  `review_status`    ENUM('NOT_REQUIRED','PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING' COMMENT '审核状态',
  `invoice_status`   ENUM('PENDING_REVIEW','AVAILABLE','REMOVED','USED','EXPIRED') NOT NULL DEFAULT 'PENDING_REVIEW' COMMENT '发票可用状态',
  `file_uri`         VARCHAR(1024)   NOT NULL COMMENT '文件定位符，不存二进制',
  `uploaded_at`      DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '上传时间',
  `expires_at`       DATETIME(3)     NOT NULL COMMENT '到期时间，上传后最长360天',
  `reviewed_at`      DATETIME(3)     NULL     COMMENT '审核时间',
  PRIMARY KEY (`invoice_id`),
  KEY `idx_invoice_match` (`invoice_status`, `category_id`, `issue_date`, `amount`),
  KEY `idx_invoice_uploader` (`uploader_user_id`, `uploaded_at`),
  KEY `idx_invoice_reviewer` (`reviewer_user_id`),
  KEY `idx_invoice_category` (`category_id`),
  KEY `idx_invoice_no` (`invoice_no`),
  CONSTRAINT `ck_invoice_amount` CHECK (`amount` > 0),
  CONSTRAINT `ck_invoice_expiry` CHECK (`expires_at` > `uploaded_at`
                                     AND `expires_at` <= DATE_ADD(`uploaded_at`, INTERVAL 360 DAY)),
  CONSTRAINT `fk_invoice_uploader` FOREIGN KEY (`uploader_user_id`) REFERENCES `user` (`user_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_invoice_category` FOREIGN KEY (`category_id`) REFERENCES `invoice_category` (`category_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_invoice_reviewer` FOREIGN KEY (`reviewer_user_id`) REFERENCES `user` (`user_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='发票：共享池资源，一次上传一条记录';


-- ---------------------------------------------------------------------
-- 6. redemption 兑换请求
--    一次兑换请求的"头"：谁要、要什么类别、要多少钱、日期范围、结果。
--    具体用了哪几张发票放在 redemption_item。
-- ---------------------------------------------------------------------
CREATE TABLE `redemption` (
  `redemption_id`    BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '兑换请求ID',
  `buyer_user_id`    BIGINT UNSIGNED NOT NULL COMMENT '兑换人 → user',
  `category_id`      BIGINT UNSIGNED NOT NULL COMMENT '请求类别 → invoice_category',
  `requested_amount` DECIMAL(12,2)   NOT NULL COMMENT '请求金额（元）',
  `date_from`        DATE            NOT NULL COMMENT '开票日期范围起',
  `date_to`          DATE            NOT NULL COMMENT '开票日期范围止',
  `status`           ENUM('MATCHED','COMPLETED','CANCELLED','EXPIRED','REVOKED') NOT NULL DEFAULT 'MATCHED' COMMENT '兑换状态',
  `created_at`       DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  `confirmed_at`     DATETIME(3)     NULL     COMMENT '确认兑换时间',
  `ended_at`         DATETIME(3)     NULL     COMMENT '结束/取消/过期/撤销时间',
  PRIMARY KEY (`redemption_id`),
  KEY `idx_red_buyer` (`buyer_user_id`, `created_at`),
  KEY `idx_red_status` (`status`, `created_at`),
  KEY `idx_red_category` (`category_id`),
  CONSTRAINT `ck_red_amount` CHECK (`requested_amount` > 0),
  CONSTRAINT `ck_red_date_range` CHECK (`date_from` <= `date_to`),
  CONSTRAINT `fk_red_buyer` FOREIGN KEY (`buyer_user_id`) REFERENCES `user` (`user_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_red_category` FOREIGN KEY (`category_id`) REFERENCES `invoice_category` (`category_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='兑换请求：一次匹配/兑换的头部单据';


-- ---------------------------------------------------------------------
-- 7. redemption_item 兑换发票明细
--    redemption 与 invoice 的多对多桥表：一个请求可含多张发票，
--    一张发票也可出现在多次历史匹配中。
--    两个生成列 + 唯一索引，在数据库层保证：
--      ACTIVE   → 同一发票同时只能被一个流程锁定
--      CONSUMED → 同一发票最多成功兑换一次
--    RELEASED 时两列均为 NULL，唯一索引自动放行。
-- ---------------------------------------------------------------------
CREATE TABLE `redemption_item` (
  `item_id`             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '明细ID',
  `redemption_id`       BIGINT UNSIGNED NOT NULL COMMENT '兑换请求 → redemption',
  `invoice_id`          BIGINT UNSIGNED NOT NULL COMMENT '发票 → invoice',
  `amount_snapshot`     DECIMAL(12,2)   NOT NULL COMMENT '匹配时的发票金额快照',
  `lock_status`         ENUM('ACTIVE','RELEASED','CONSUMED') NOT NULL DEFAULT 'ACTIVE' COMMENT '锁状态',
  `locked_at`           DATETIME(3)     NULL     COMMENT '加锁时间',
  `released_at`         DATETIME(3)     NULL     COMMENT '释放时间',
  `active_invoice_id`   BIGINT UNSIGNED GENERATED ALWAYS AS
                          (CASE WHEN `lock_status` = 'ACTIVE' THEN `invoice_id` ELSE NULL END) STORED
                        COMMENT '生成列：仅ACTIVE时等于invoice_id',
  `consumed_invoice_id` BIGINT UNSIGNED GENERATED ALWAYS AS
                          (CASE WHEN `lock_status` = 'CONSUMED' THEN `invoice_id` ELSE NULL END) STORED
                        COMMENT '生成列：仅CONSUMED时等于invoice_id',
  PRIMARY KEY (`item_id`),
  UNIQUE KEY `uk_ri_redemption_invoice` (`redemption_id`, `invoice_id`),
  UNIQUE KEY `uk_ri_active_invoice` (`active_invoice_id`),
  UNIQUE KEY `uk_ri_consumed_invoice` (`consumed_invoice_id`),
  KEY `idx_ri_invoice_status` (`invoice_id`, `lock_status`),
  CONSTRAINT `ck_ri_amount` CHECK (`amount_snapshot` > 0),
  CONSTRAINT `fk_ri_redemption` FOREIGN KEY (`redemption_id`) REFERENCES `redemption` (`redemption_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_ri_invoice` FOREIGN KEY (`invoice_id`) REFERENCES `invoice` (`invoice_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='兑换发票明细：多对多桥表 + 临时锁 + 金额快照';


-- ---------------------------------------------------------------------
-- 8. point_ledger 积分流水
--    积分的唯一事实来源：只追加、不修改、不删除。
--    delta_points 正数加分、负数扣分，允许用户余额为负。
--    idempotency_key 保证重试不重复入账。
-- ---------------------------------------------------------------------
CREATE TABLE `point_ledger` (
  `ledger_id`            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '流水ID',
  `user_id`              BIGINT UNSIGNED NOT NULL COMMENT '积分所属人 → user',
  `operator_user_id`     BIGINT UNSIGNED NULL     COMMENT '执行人/管理员 → user',
  `redemption_id`        BIGINT UNSIGNED NULL     COMMENT '关联兑换 → redemption',
  `point_application_id` BIGINT UNSIGNED NULL     COMMENT '关联积分申请 → point_application',
  `invoice_id`           BIGINT UNSIGNED NULL     COMMENT '关联发票 → invoice',
  `delta_points`         BIGINT          NOT NULL COMMENT '积分变动，正加负减',
  `event_type`           ENUM('REDEMPTION_DEBIT','INVOICE_REWARD','APPLICATION_GRANT',
                              'ADMIN_ADJUSTMENT','REDEMPTION_REFUND','REWARD_REVERSAL') NOT NULL COMMENT '变动类型',
  `description`          VARCHAR(1000)   NULL     COMMENT '说明',
  `idempotency_key`      VARCHAR(128)    NOT NULL COMMENT '幂等键，唯一',
  `created_at`           DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '发生时间',
  PRIMARY KEY (`ledger_id`),
  UNIQUE KEY `uk_pl_idempotency` (`idempotency_key`),
  KEY `idx_pl_user_time` (`user_id`, `created_at`),
  KEY `idx_pl_redemption` (`redemption_id`, `event_type`),
  KEY `idx_pl_application` (`point_application_id`, `event_type`),
  KEY `idx_pl_invoice` (`invoice_id`),
  KEY `idx_pl_operator` (`operator_user_id`),
  CONSTRAINT `ck_pl_delta` CHECK (`delta_points` <> 0),
  CONSTRAINT `fk_pl_user` FOREIGN KEY (`user_id`) REFERENCES `user` (`user_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_pl_operator` FOREIGN KEY (`operator_user_id`) REFERENCES `user` (`user_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_pl_redemption` FOREIGN KEY (`redemption_id`) REFERENCES `redemption` (`redemption_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_pl_application` FOREIGN KEY (`point_application_id`) REFERENCES `point_application` (`application_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_pl_invoice` FOREIGN KEY (`invoice_id`) REFERENCES `invoice` (`invoice_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='积分流水：append-only，余额的唯一事实来源';


-- ---------------------------------------------------------------------
-- 9. notification 站内消息
--    红点提醒。E-R 图的 reference_type/reference_id 改为四个目标外键，
--    CHECK 保证至多一个非空（一条消息只指向一个业务对象）。
-- ---------------------------------------------------------------------
CREATE TABLE `notification` (
  `notification_id`      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '消息ID',
  `recipient_user_id`    BIGINT UNSIGNED NOT NULL COMMENT '接收人 → user',
  `message_type`         ENUM('ACCOUNT_REVIEW','INVOICE_REVIEW','POINT_APPLICATION',
                              'POINT_RESULT','INVOICE_REDEEMED') NOT NULL COMMENT '消息类型',
  `content`              VARCHAR(1000)   NOT NULL COMMENT '消息内容',
  `invoice_id`           BIGINT UNSIGNED NULL COMMENT '目标：发票 → invoice',
  `account_application_id` BIGINT UNSIGNED NULL COMMENT '目标：账号申请 → account_application',
  `point_application_id` BIGINT UNSIGNED NULL COMMENT '目标：积分申请 → point_application',
  `redemption_id`        BIGINT UNSIGNED NULL COMMENT '目标：兑换请求 → redemption',
  `is_read`              BOOLEAN         NOT NULL DEFAULT FALSE COMMENT '是否已读',
  `created_at`           DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  PRIMARY KEY (`notification_id`),
  KEY `idx_noti_unread` (`recipient_user_id`, `is_read`, `created_at`),
  KEY `idx_noti_invoice` (`invoice_id`),
  KEY `idx_noti_account_app` (`account_application_id`),
  KEY `idx_noti_point_app` (`point_application_id`),
  KEY `idx_noti_redemption` (`redemption_id`),
  CONSTRAINT `ck_noti_one_target` CHECK (
    (`invoice_id` IS NOT NULL) + (`account_application_id` IS NOT NULL)
    + (`point_application_id` IS NOT NULL) + (`redemption_id` IS NOT NULL) <= 1
  ),
  CONSTRAINT `fk_noti_recipient` FOREIGN KEY (`recipient_user_id`) REFERENCES `user` (`user_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_noti_invoice` FOREIGN KEY (`invoice_id`) REFERENCES `invoice` (`invoice_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_noti_account_app` FOREIGN KEY (`account_application_id`) REFERENCES `account_application` (`application_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_noti_point_app` FOREIGN KEY (`point_application_id`) REFERENCES `point_application` (`application_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_noti_redemption` FOREIGN KEY (`redemption_id`) REFERENCES `redemption` (`redemption_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='站内消息：红点提醒，指向单一业务对象';


-- ---------------------------------------------------------------------
-- 10. audit_log 管理操作记录
--     覆盖账号、发票、积分、兑换撤销等管理动作。
--     object_type/object_id 是多态引用，刻意不建外键：
--     审计记录不能因为被审对象被删除或改名而失效。
-- ---------------------------------------------------------------------
CREATE TABLE `audit_log` (
  `audit_id`         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '审计ID',
  `operator_user_id` BIGINT UNSIGNED NOT NULL COMMENT '操作人 → user',
  `action_type`      VARCHAR(64)     NOT NULL COMMENT '动作类型，如 INVOICE_REMOVE',
  `object_type`      VARCHAR(64)     NOT NULL COMMENT '对象类型，如 INVOICE',
  `object_id`        BIGINT UNSIGNED NOT NULL COMMENT '对象ID（多态，不设外键）',
  `reason`           VARCHAR(1000)   NULL     COMMENT '原因',
  `detail`           JSON            NULL     COMMENT '操作前后数据摘要',
  `created_at`       DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '操作时间',
  PRIMARY KEY (`audit_id`),
  KEY `idx_al_operator` (`operator_user_id`, `created_at`),
  KEY `idx_al_object` (`object_type`, `object_id`),
  KEY `idx_al_action` (`action_type`, `created_at`),
  CONSTRAINT `fk_al_operator` FOREIGN KEY (`operator_user_id`) REFERENCES `user` (`user_id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='管理操作记录：多态对象，不设对象外键';


-- ---------------------------------------------------------------------
-- 视图：用户积分余额
-- 对应 E-R 图中 USER.points_balance 这个属性，但不落成物理列，
-- 每次由流水汇总计算，保证只有一份事实来源。
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW `v_user_points` AS
SELECT
  u.`user_id`,
  u.`login_name`,
  u.`display_name`,
  u.`account_status`,
  COALESCE(SUM(l.`delta_points`), 0) AS `points_balance`
FROM `user` u
LEFT JOIN `point_ledger` l ON l.`user_id` = u.`user_id`
GROUP BY u.`user_id`, u.`login_name`, u.`display_name`, u.`account_status`;


-- ---------------------------------------------------------------------
-- 基础类别数据（需求分析 3.3：餐费、话费、交通、购物等）
-- ---------------------------------------------------------------------
INSERT IGNORE INTO `invoice_category` (`category_name`, `is_active`) VALUES
  ('餐费', TRUE),
  ('话费', TRUE),
  ('交通', TRUE),
  ('购物', TRUE);
