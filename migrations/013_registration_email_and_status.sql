-- 013：注册邮箱与审核状态查询
-- 1) login_user 增加可空邮箱，兼容已有账号；新注册申请由后端强制填写并校验邮箱。
-- 2) registration_status_attempt 独立记录状态查询成败，避免与登录限流互相影响。

SET NAMES utf8mb4;

ALTER TABLE `login_user`
  ADD COLUMN `email` VARCHAR(254) NULL COMMENT '注册邮箱（已有账号可为空）' AFTER `display_name`;

CREATE TABLE IF NOT EXISTS `registration_status_attempt` (
  `id` BIGINT AUTO_INCREMENT PRIMARY KEY,
  `username` VARCHAR(45) NOT NULL,
  `ip` VARCHAR(45) NOT NULL,
  `success` TINYINT(1) NOT NULL DEFAULT 0,
  `attempted_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_registration_status_attempt` (`username`, `ip`, `attempted_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT='注册审核状态查询尝试记录（同一用户名和 IP 失败 5 次后限制 15 分钟）';
