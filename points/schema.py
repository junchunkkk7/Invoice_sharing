# 积分表结构：账户余额表与流水表的建表语句，以及幂等的建表命令。
from pathlib import Path

from flask import current_app


# 发票兑换按 1 元 = 1 积分结算，金额可带两位小数，因此余额使用 DECIMAL(12,2)。
CREATE_ACCOUNT_TABLE = """
CREATE TABLE IF NOT EXISTS point_account (
    user_id INT NOT NULL,
    balance DECIMAL(12, 2) NOT NULL DEFAULT 0,
    updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    PRIMARY KEY (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='积分账户余额';
"""

# 流水类型：充值/兑换人民币/共享扣分(保留)/取消共享退分(保留)/调整，
# 共享发票兑换的 USE_SHARE（使用扣分）、SHARE_EARN（发起人收益 70%）、PLATFORM（平台分成 30%），
# 以及管理员赠送的 ADMIN_GRANT（管理员赠送，可正可负）、ADMIN_GRANT_REVOKE（赠送撤销）。
CREATE_LEDGER_TABLE = """
CREATE TABLE IF NOT EXISTS point_ledger (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  delta DECIMAL(12,2) NOT NULL,
  balance_after DECIMAL(12,2) NOT NULL,
  type ENUM('RECHARGE','REDEEM','SHARE','SHARE_REFUND','ADJUST','USE_SHARE','SHARE_EARN','PLATFORM','ADMIN_GRANT','ADMIN_GRANT_REVOKE') NOT NULL,
  ref_id VARCHAR(64) NULL,
  note VARCHAR(255) NOT NULL DEFAULT '',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_point_ledger_user (user_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='积分流水'
"""


def ensure_tables(query):
    """幂等创建积分账户表与流水表；已存在时跳过。

    'query' 为执行单条 SQL 并返回结果的函数（通常来自 service._query）。
    """
    if not query(
        "SELECT COLUMN_NAME FROM information_schema.COLUMNS "
        "WHERE TABLE_SCHEMA = DATABASE() "
        "AND TABLE_NAME = 'point_account' AND COLUMN_NAME = 'balance'"
    ):
        query(CREATE_ACCOUNT_TABLE)

    if not query(
        "SELECT COLUMN_NAME FROM information_schema.COLUMNS "
        "WHERE TABLE_SCHEMA = DATABASE() "
        "AND TABLE_NAME = 'point_ledger' AND COLUMN_NAME = 'delta'"
    ):
        query(CREATE_LEDGER_TABLE)


def migrate():
    """供 scripts/manage.py 直接调用的建表入口，返回是否发生了结构变更。"""
    from app.common.database import transaction

    with transaction() as cursor:
        cursor.execute(CREATE_ACCOUNT_TABLE)
        cursor.execute(CREATE_LEDGER_TABLE)
    return True


def migration_path():
    """返回 009 迁移文件的绝对路径，便于复用建表 SQL。"""
    return Path(__file__).resolve().parents[1] / "migrations" / "009_points.sql"
