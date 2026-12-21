-- =====================================================================
-- 011_admin_account_isolation.sql
-- 管理员账号与普通用户账号彻底隔离：
--   1. 新建独立的管理员表 admin_user；
--   2. 把 login_user 里 role='ADMIN' 的管理员账号原样迁入 admin_user（保留 id 与密码哈希）；
--   3. account_application.reviewer_user_id 的外键改为指向 admin_user(id)；
--   4. admin_audit_log.operator_user_id 语义改为 admin_user.id；
--   5. 从 login_user 删除管理员行，并移除 role 列（普通用户表不再有管理员标记）。
-- 执行一次即可；执行前请备份数据库。
-- =====================================================================

SET NAMES utf8mb4;

-- 1. 管理员独立表：只保存管理员账号，与 login_user 没有任何关联
CREATE TABLE IF NOT EXISTS `admin_user` (
  `id`             INT NOT NULL AUTO_INCREMENT COMMENT '管理员ID',
  `username`       VARCHAR(45) NOT NULL COMMENT '管理员用户名',
  `password`       VARCHAR(255) NOT NULL COMMENT '密码哈希（scrypt）',
  `display_name`   VARCHAR(100) NULL COMMENT '显示名称',
  `account_status` ENUM('ACTIVE','DISABLED') NOT NULL DEFAULT 'ACTIVE' COMMENT '账号状态',
  `created_at`     DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_admin_user_username` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci
  COMMENT='管理员账号（与普通用户 login_user 完全隔离）';

-- 2. 迁移旧管理员：保留原 id、用户名、密码哈希、显示名和状态
INSERT IGNORE INTO `admin_user`
  (`id`, `username`, `password`, `display_name`, `account_status`, `created_at`)
SELECT
  `id`,
  `username`,
  `password`,
  `display_name`,
  IF(`account_status` = 'ACTIVE', 'ACTIVE', 'DISABLED'),
  `created_at`
FROM `login_user`
WHERE `role` = 'ADMIN';

-- 3. 审批人外键改为指向管理员表；先清掉异常的历史审核人（非管理员 id），管理员审核记录保持不变
UPDATE `account_application` aa
JOIN `login_user` u ON u.id = aa.reviewer_user_id
SET aa.reviewer_user_id = NULL
WHERE u.role <> 'ADMIN';

ALTER TABLE `account_application`
  DROP FOREIGN KEY `fk_aa_reviewer`;

ALTER TABLE `account_application`
  ADD CONSTRAINT `fk_aa_reviewer` FOREIGN KEY (`reviewer_user_id`) REFERENCES `admin_user` (`id`)
    ON DELETE RESTRICT ON UPDATE RESTRICT;

-- 4. 审计日志操作人语义改为管理员表（不加外键，避免删除管理员时连带丢失历史日志）
ALTER TABLE `admin_audit_log`
  MODIFY COLUMN `operator_user_id` INT NULL COMMENT '操作人 → admin_user.id（系统操作为空）';

-- 5. 普通用户表移除管理员行与 role 字段
DELETE FROM `login_user` WHERE `role` = 'ADMIN';
ALTER TABLE `login_user` DROP COLUMN `role`;