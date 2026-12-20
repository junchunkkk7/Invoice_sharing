-- 004：账号与登录安全
-- 1) 密码列改为保存 Werkzeug 哈希。scrypt 哈希约 162 个字符，原来的 VARCHAR(45) 存不下。
ALTER TABLE login_user MODIFY COLUMN password VARCHAR(255) NOT NULL;

-- 2) 记录每次登录尝试，用于限制暴力破解：
--    同一用户名 + IP 在 15 分钟内失败 5 次后，后续登录直接返回 429。
CREATE TABLE IF NOT EXISTS login_attempt (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(45) NOT NULL,
  ip VARCHAR(45) NOT NULL,
  success TINYINT(1) NOT NULL DEFAULT 0,
  attempted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_login_attempt (username, ip, attempted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;