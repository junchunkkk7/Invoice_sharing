# 数据库结构模块：保存共享发票、个人发票和查验记录在初始化命令中使用的建表语句。
CREATE_TABLE = """
CREATE TABLE IF NOT EXISTS shared_invoice (
  id CHAR(32) PRIMARY KEY,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(64) NOT NULL UNIQUE,
  mime_type VARCHAR(127) NOT NULL,
  invoice_date DATE NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  seller VARCHAR(120) NOT NULL,
  buyer VARCHAR(120) NOT NULL DEFAULT '',
  goods VARCHAR(160) NOT NULL DEFAULT '',
  category VARCHAR(80) NOT NULL,
  uploaded_by VARCHAR(50) NOT NULL,
  uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_shared_invoice_uploaded_at (uploaded_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
"""

CREATE_USER_INVOICE_TABLE = """
CREATE TABLE IF NOT EXISTS user_invoice (
  id CHAR(32) PRIMARY KEY,
  owner_user_id INT NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(64) NOT NULL UNIQUE,
  mime_type VARCHAR(127) NOT NULL,
  file_size_bytes BIGINT NOT NULL,
  invoice_date DATE NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  seller VARCHAR(120) NOT NULL,
  buyer VARCHAR(120) NOT NULL DEFAULT '',
  goods VARCHAR(160) NOT NULL DEFAULT '',
  category VARCHAR(80) NOT NULL DEFAULT '其他',
  uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_invoice_owner_uploaded (owner_user_id, uploaded_at),
  CONSTRAINT fk_user_invoice_owner FOREIGN KEY (owner_user_id)
    REFERENCES login_user(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
"""

CREATE_VERIFICATION_TABLE = """
CREATE TABLE IF NOT EXISTS invoice_verification_record (
  id CHAR(32) PRIMARY KEY,
  owner_user_id INT NOT NULL,
  invoice_number VARCHAR(32) NOT NULL,
  invoice_code VARCHAR(20) NOT NULL DEFAULT '',
  invoice_date DATE NOT NULL,
  amount DECIMAL(12, 2) NULL,
  check_code VARCHAR(6) NOT NULL DEFAULT '',
  result VARCHAR(16) NOT NULL,
  issues JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_verify_owner_number_time (owner_user_id, invoice_number, created_at),
  CONSTRAINT fk_verify_owner FOREIGN KEY (owner_user_id)
    REFERENCES login_user(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
"""