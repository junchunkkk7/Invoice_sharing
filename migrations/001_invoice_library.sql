CREATE TABLE IF NOT EXISTS invoice_folder (
  id CHAR(32) PRIMARY KEY,
  owner_user_id INT NOT NULL,
  name VARCHAR(60) NOT NULL,
  icon VARCHAR(32) NOT NULL DEFAULT 'folder',
  UNIQUE KEY uq_folder_owner_name (owner_user_id, name),
  FOREIGN KEY (owner_user_id) REFERENCES login_user(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS invoice_claim (
  id CHAR(32) PRIMARY KEY,
  owner_user_id INT NOT NULL,
  name VARCHAR(100) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (owner_user_id) REFERENCES login_user(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS invoice_attachment (
  id CHAR(32) PRIMARY KEY,
  invoice_id CHAR(32) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(64) NOT NULL UNIQUE,
  uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (invoice_id) REFERENCES user_invoice(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE user_invoice
  ADD COLUMN invoice_number VARCHAR(32) NOT NULL DEFAULT '',
  ADD COLUMN invoice_type VARCHAR(8) NOT NULL DEFAULT '',
  ADD COLUMN title VARCHAR(120) NOT NULL DEFAULT '',
  ADD COLUMN seller_tax_id VARCHAR(32) NOT NULL DEFAULT '',
  ADD COLUMN pre_tax_amount DECIMAL(12,2) NULL,
  ADD COLUMN tax_amount DECIMAL(12,2) NULL,
  ADD COLUMN issuer VARCHAR(60) NOT NULL DEFAULT '',
  ADD COLUMN items JSON NULL,
  ADD COLUMN note VARCHAR(100) NOT NULL DEFAULT '',
  ADD COLUMN folder_id CHAR(32) NULL,
  ADD COLUMN claim_id CHAR(32) NULL,
  ADD COLUMN deleted_at DATETIME NULL,
  ADD INDEX idx_invoice_owner_date (owner_user_id, deleted_at, invoice_date),
  ADD INDEX idx_invoice_owner_number (owner_user_id, invoice_number),
  ADD FOREIGN KEY (folder_id) REFERENCES invoice_folder(id) ON DELETE SET NULL,
  ADD FOREIGN KEY (claim_id) REFERENCES invoice_claim(id) ON DELETE SET NULL;
