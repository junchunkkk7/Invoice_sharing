-- 报销单详情：记录报销单最后修改时间；记录发票加入报销单的时间与先后序号，用于“添加倒序/添加正序”排序。
ALTER TABLE invoice_claim
  ADD COLUMN updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at;

ALTER TABLE user_invoice
  ADD COLUMN claimed_at DATETIME NULL AFTER claim_id,
  ADD COLUMN claim_seq INT NOT NULL DEFAULT 0 AFTER claimed_at,
  ADD INDEX idx_invoice_claim (claim_id);

-- 历史已关联发票回填加入时间，避免详情页排序缺少依据
UPDATE user_invoice
  JOIN invoice_claim ON invoice_claim.id = user_invoice.claim_id
SET user_invoice.claimed_at = invoice_claim.created_at
WHERE user_invoice.claim_id IS NOT NULL AND user_invoice.claimed_at IS NULL;