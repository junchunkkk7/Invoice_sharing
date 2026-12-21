"""管理员账号服务：只读写独立的 ``admin_user`` 表，与普通用户 ``login_user`` 完全隔离。

- 普通用户登录只查 ``login_user``，管理员账号不在该表，因此无法登录普通用户页面；
- 管理员登录只查 ``admin_user``，普通用户账号不在该表，因此无法登录管理后台；
- 两边的会话 key 也分开（用户用 user_id，管理员用 admin_id），同一会话不会同时具备两种身份。
"""

from __future__ import annotations

import re
import secrets

import pymysql
from werkzeug.security import check_password_hash, generate_password_hash

from app.auth.service import (
    AuthError,
    InvalidCredentials,
    UsernameTaken,
    ValidationError,
    _validate_display_name,
    _validate_password,
)
from app.common.database import get_db_connection


HASH_PREFIXES = ("scrypt:", "pbkdf2:")          # 与普通用户一致，识别 Werkzeug 哈希前缀
MAX_ADMIN_USERNAME_LENGTH = 45                   # 与 admin_user.username VARCHAR(45) 一致
ADMIN_USERNAME_PATTERN = re.compile(r"^[\w.@-]+$", re.UNICODE)


class AdminAccountDisabled(AuthError):
    """管理员账号被停用时的业务错误。"""

    def __init__(self):
        super().__init__("管理员账号已被停用。", "ACCOUNT_DISABLED", 403)


def _validate_admin_username(raw_username):
    """管理员用户名允许 1–45 个字符（例如两字中文名「君醇」），字符集与普通用户一致。"""
    if not isinstance(raw_username, str):
        raise ValidationError("请输入管理员用户名。", "USERNAME_REQUIRED")
    username = raw_username.strip()
    if not username:
        raise ValidationError("请输入管理员用户名。", "USERNAME_REQUIRED")
    if len(username) > MAX_ADMIN_USERNAME_LENGTH:
        raise ValidationError(
            f"管理员用户名不能超过 {MAX_ADMIN_USERNAME_LENGTH} 个字符。", "USERNAME_INVALID"
        )
    if not ADMIN_USERNAME_PATTERN.fullmatch(username):
        raise ValidationError(
            "管理员用户名只能包含中文、字母、数字、下划线、点、@ 或连字符，且不能包含空格。",
            "USERNAME_INVALID",
        )
    return username


def _public_admin(row):
    """把数据库行整理成可返回给前端的管理员公开信息（不含密码哈希）。"""
    return {
        "id": int(row["admin_id"]),
        "admin_id": int(row["admin_id"]),
        "username": row["username"],
        "login_name": row["username"],
        "display_name": row["display_name"],
        "account_status": row["account_status"],
    }


def authenticate_admin(username, password):
    """管理员登录：只查询 admin_user 表，校验密码与账号状态。"""

    if (
        not isinstance(username, str)
        or not username.strip()
        or not isinstance(password, str)
        or not password
    ):
        raise ValidationError("请输入管理员用户名和密码。", "CREDENTIALS_REQUIRED")

    login_name = username.strip()
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT id AS admin_id, username, "
                "COALESCE(display_name, username) AS display_name, "
                "password AS password_hash, account_status "
                "FROM admin_user WHERE username = %s",
                (login_name,),
            )
            row = cursor.fetchone()
    finally:
        conn.close()

    # 账号不存在与密码错误使用同一提示，避免泄露管理员用户名是否存在
    if not row or not row.get("password_hash"):
        raise InvalidCredentials("管理员用户名或密码错误。")
    stored = row["password_hash"]
    try:
        if stored.startswith(HASH_PREFIXES):
            password_matches = check_password_hash(stored, password)
        else:
            # 兼容历史明文密码（与普通用户登录逻辑保持一致）
            password_matches = secrets.compare_digest(
                stored.encode("utf-8"), password.encode("utf-8")
            )
    except (TypeError, ValueError):
        password_matches = False
    if not password_matches:
        raise InvalidCredentials("管理员用户名或密码错误。")
    if row["account_status"] != "ACTIVE":
        raise AdminAccountDisabled()
    return _public_admin(row)


def get_admin_by_id(admin_id):
    """按主键查询管理员（不过滤状态，由调用方决定停用后的处理方式）。"""

    if not isinstance(admin_id, int) or admin_id <= 0:
        return None
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT id AS admin_id, username, "
                "COALESCE(display_name, username) AS display_name, account_status "
                "FROM admin_user WHERE id = %s",
                (admin_id,),
            )
            row = cursor.fetchone()
    finally:
        conn.close()
    return _public_admin(row) if row else None


def create_admin(username, password, display_name=None):
    """创建一个可直接登录管理后台的管理员账号（命令：python scripts/manage.py create-admin）。"""

    login_name = _validate_admin_username(username)
    _validate_password(password)
    display_name = _validate_display_name(display_name, login_name)
    password_hash = generate_password_hash(password, method="scrypt")

    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT id FROM admin_user WHERE username = %s",
                (login_name,),
            )
            if cursor.fetchone():
                raise UsernameTaken("该管理员用户名已被使用，请更换一个用户名。")
            cursor.execute(
                "INSERT INTO admin_user "
                "(username, password, display_name, account_status) "
                "VALUES (%s, %s, %s, 'ACTIVE')",
                (login_name, password_hash, display_name),
            )
            admin_id = cursor.lastrowid
        conn.commit()
        return {
            "id": int(admin_id),
            "admin_id": int(admin_id),
            "username": login_name,
            "login_name": login_name,
            "display_name": display_name,
            "account_status": "ACTIVE",
        }
    except AuthError:
        conn.rollback()
        raise
    except pymysql.IntegrityError as exc:
        conn.rollback()
        if exc.args and exc.args[0] == 1062:
            raise UsernameTaken("该管理员用户名已被使用，请更换一个用户名。") from exc
        raise
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()