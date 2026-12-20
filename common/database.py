"""MySQL 连接配置与通用查询函数。

连接信息来自项目根目录的 ``.env``（真实环境变量优先），不再把密码写进源码。
PyMySQL 的 ``DictCursor`` 让查询结果直接以列名为键。
"""

import os
from pathlib import Path

from dotenv import load_dotenv
import pymysql


PROJECT_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(PROJECT_ROOT / ".env")


def get_db_config():
    """读取当前环境的数据库连接参数。"""

    return {
        "host": os.environ.get("MYSQL_HOST", "127.0.0.1"),
        "port": int(os.environ.get("MYSQL_PORT", "3306")),
        "user": os.environ.get("MYSQL_USER", "root"),
        "password": os.environ.get("MYSQL_PASSWORD", ""),
        "database": os.environ.get("MYSQL_DATABASE", "invoice_sharing"),
        "charset": "utf8mb4",
    }


def get_db_connection(**overrides):
    """创建项目数据库连接；调用方负责提交/回滚并关闭连接。"""

    config = get_db_config()
    config.update(overrides)
    return pymysql.connect(
        **config,
        cursorclass=pymysql.cursors.DictCursor,
        autocommit=False,
        connect_timeout=5,
    )


def con_my_sql(sql_code, params=()):
    """执行一条参数化 SQL。

    查询返回字典列表，写操作返回受影响行数。数据库错误会向上抛出，由路由层记录
    日志并给出合适的提示，不再把异常对象当成查询结果返回。
    """

    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(sql_code, params)
            if cursor.description:
                return list(cursor.fetchall())
            conn.commit()
            return cursor.rowcount
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()

