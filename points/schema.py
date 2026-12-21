# 积分表结构：账户余额表与流水表的建表语句，以及幂等的建表命令。
from pathlib import Path

from flask import current_app

CREATE_ACCOUNT_TABLE = """
CREATE TABLE IF NOT EXISTS point_account (
  user_id INT NOT NULL,
  balance INT NOT NULL DEFAULT 0,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='积分账户余额'
"""

CREATE_LEDGER_TABLE = """
CREATE TABLE IF NOT EXISTS point_ledger (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  delta INT NOT NULL,
  balance_after INT NOT NULL,
  type ENUM('RECHARGE','REDEEM','SHARE','SHARE_REFUND','ADJUST') NOT NULL,
  ref_id VARCHAR(64) NULL,
  note VARCHAR(255) NOT NULL DEFAULT '',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_point_ledger_user (user_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='积分流水'
"""


def ensure_tables(query):
    """幂等创建积分账户表与流水表；已存在时跳过。

    ``query`` 为执行单条 SQL 并返回结果的函数（通常来自 service._query）。
    """
    if not query(
        "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() "
        "AND TABLE_NAME = 'point_account' AND COLUMN_NAME = 'balance'"
    ):
        query(CREATE_ACCOUNT_TABLE)
    if not query(
        "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() "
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
