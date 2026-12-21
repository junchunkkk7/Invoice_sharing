-- 积分账户与流水表（008）
-- 积分来源：人民币充值（1 元 = 10 积分）；消耗：共享发票每张扣 10 积分。
-- 所有余额变动都写入 point_ledger 流水，账户余额只作为当前可用值冗余存储。

CREATE TABLE IF NOT EXISTS point_account (
  user_id INT NOT NULL COMMENT '关联 login_user.id',
  balance INT NOT NULL DEFAULT 0 COMMENT '当前可用积分余额',
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3) COMMENT '最后变动时间',
  PRIMARY KEY (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='积分账户余额';

CREATE TABLE IF NOT EXISTS point_ledger (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '流水主键',
  user_id INT NOT NULL COMMENT '关联 login_user.id',
  delta INT NOT NULL COMMENT '本次积分变动（正数为加、负数为扣）',
  balance_after INT NOT NULL COMMENT '变动后余额',
  type ENUM('RECHARGE','REDEEM','SHARE','SHARE_REFUND','ADJUST') NOT NULL COMMENT '流水类型',
  ref_id VARCHAR(64) NULL COMMENT '关联业务 ID（如共享发票 ID）',
  note VARCHAR(255) NOT NULL DEFAULT '' COMMENT '展示给用户的说明',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '发生时间',
  PRIMARY KEY (id),
  KEY idx_point_ledger_user (user_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='积分流水';
