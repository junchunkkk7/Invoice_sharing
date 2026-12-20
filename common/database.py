from contextlib import contextmanager

import pymysql


def _connection():
    return pymysql.connect(
        host="localhost",
        port=3306,
        user="root",        
        password="123456",       
        database="invoice_app",        
        charset="utf8mb4"
    )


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
