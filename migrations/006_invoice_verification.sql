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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;