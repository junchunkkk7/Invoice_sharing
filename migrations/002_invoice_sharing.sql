ALTER TABLE user_invoice
  ADD COLUMN source_share_id CHAR(32) NULL,
  ADD COLUMN source_shared_by VARCHAR(50) NULL,
  ADD UNIQUE KEY uq_saved_origin (owner_user_id, source_share_id),
  ADD COLUMN claimed_origin CHAR(32) GENERATED ALWAYS AS
    (IF(claim_id IS NULL, NULL, COALESCE(source_share_id, id))) VIRTUAL,
  ADD UNIQUE KEY uq_claimed_origin (claimed_origin);

ALTER TABLE shared_invoice
  ADD COLUMN owner_user_id INT NULL,
  ADD COLUMN scope ENUM('selected', 'all') NULL,
  ADD COLUMN origin_id CHAR(32) NULL,
  ADD COLUMN invoice_number VARCHAR(32) NOT NULL DEFAULT '',
  ADD COLUMN details JSON NULL,
  ADD INDEX idx_shared_owner (owner_user_id, uploaded_at),
  ADD FOREIGN KEY (owner_user_id) REFERENCES login_user(id) ON DELETE CASCADE;

UPDATE shared_invoice s
  LEFT JOIN user_invoice u ON u.id = s.id AND u.stored_name = s.stored_name
  LEFT JOIN login_user l ON BINARY l.username = BINARY s.uploaded_by
SET s.owner_user_id = COALESCE(u.owner_user_id, l.id), s.scope = 'all'
WHERE s.scope IS NULL;

ALTER TABLE shared_invoice MODIFY scope ENUM('selected', 'all') NOT NULL DEFAULT 'selected';

CREATE TABLE IF NOT EXISTS shared_invoice_recipient (
  invoice_id CHAR(32) NOT NULL,
  user_id INT NOT NULL,
  PRIMARY KEY (invoice_id, user_id),
  INDEX idx_recipient_invoices (user_id, invoice_id),
  FOREIGN KEY (invoice_id) REFERENCES shared_invoice(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES login_user(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
