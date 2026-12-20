import os
from contextlib import contextmanager

import pymysql


# 数据库连接参数优先从环境变量读取，未设置时回退到本机开发默认值
DB_CONFIG = {
    "host": os.environ.get("MYSQL_HOST", "localhost"),
    "port": int(os.environ.get("MYSQL_PORT", "3306")),
    "user": os.environ.get("MYSQL_USER", "root"),
    "password": os.environ.get("MYSQL_PASSWORD", "123456"),
    "database": os.environ.get("MYSQL_DATABASE", "invoice_app"),
    "charset": "utf8mb4",
}


def _connection():
    return pymysql.connect(**DB_CONFIG)


@contextmanager
def transaction():
    """Keep related writes and their ownership checks on the same connection."""
    conn = _connection()
    try:
        with conn.cursor(pymysql.cursors.DictCursor) as cursor:
            yield cursor
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def con_my_sql(sql_code, params=()):
    try:
        with transaction() as cursor:
            cursor.execute(sql_code, params)
            return cursor.fetchall() if cursor.description else cursor.rowcount
    except pymysql.MySQLError as error:
        return type(error), error