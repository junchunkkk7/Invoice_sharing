CREATE TABLE IF NOT EXISTS invoice_category (
  id CHAR(32) PRIMARY KEY,
  owner_user_id INT NOT NULL,
  name VARCHAR(80) NOT NULL,
  rule VARCHAR(200) NOT NULL DEFAULT '',
  UNIQUE KEY uq_category_owner_name (owner_user_id, name),
  FOREIGN KEY (owner_user_id) REFERENCES login_user(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
