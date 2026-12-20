"""账号开通、审批、登录与密码校验。"""

from __future__ import annotations

import re
import secrets

import pymysql
from werkzeug.security import check_password_hash, generate_password_hash

from app.common.database import get_db_connection


# 账号统一使用本地 login_user 表：长度规则与 auth/routes.py 保持一致
HASH_PREFIXES = ("scrypt:", "pbkdf2:")
MIN_PASSWORD_LENGTH = 8
MAX_PASSWORD_LENGTH = 64
MAX_USERNAME_LENGTH = 45
MAX_DISPLAY_NAME_LENGTH = 100
MAX_REASON_LENGTH = 1000
USERNAME_PATTERN = re.compile(r"^[\w.@-]+$", re.UNICODE)


class AuthError(Exception):
    """可安全展示给用户的认证/账号业务错误。"""

    def __init__(self, message, code="AUTH_ERROR", status_code=400):
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code


class ValidationError(AuthError):
    def __init__(self, message, code="VALIDATION_ERROR"):
        super().__init__(message, code, 400)


class UsernameTaken(AuthError):
    def __init__(self, message="该用户名已被使用，请更换一个用户名。"):
        super().__init__(message, "USERNAME_TAKEN", 409)


class InvalidCredentials(AuthError):
    def __init__(self, message="用户名或密码错误。"):
        super().__init__(message, "INVALID_CREDENTIALS", 401)


class AccountPending(AuthError):
    def __init__(self):
        super().__init__(
            "注册申请正在等待管理员审批，审批通过后才能登录。",
            "ACCOUNT_PENDING",
            403,
        )


class AccountDisabled(AuthError):
    def __init__(self):
        super().__init__(
            "账号已被停用，请联系管理员。",
            "ACCOUNT_DISABLED",
            403,
        )


class NotFound(AuthError):
    def __init__(self, message):
        super().__init__(message, "NOT_FOUND", 404)


class InvalidState(AuthError):
    def __init__(self, message):
        super().__init__(message, "INVALID_STATE", 409)


class Forbidden(AuthError):
    def __init__(self, message="需要有效的管理员账号才能执行此操作。"):
        super().__init__(message, "FORBIDDEN", 403)


def _validate_username(raw_username):
    if not isinstance(raw_username, str):
        raise ValidationError("请输入用户名。", "USERNAME_REQUIRED")
    username = raw_username.strip()
    if not username:
        raise ValidationError("请输入用户名。", "USERNAME_REQUIRED")
    if len(username) < 3 or len(username) > MAX_USERNAME_LENGTH:
        raise ValidationError(
            f"用户名长度应为 3–{MAX_USERNAME_LENGTH} 个字符。", "USERNAME_INVALID"
        )
    if not USERNAME_PATTERN.fullmatch(username):
        raise ValidationError(
            "用户名只能包含中文、字母、数字、下划线、点、@ 或连字符，且不能包含空格。",
            "USERNAME_INVALID",
        )
    return username


def _validate_password(password):
    if not isinstance(password, str) or not password:
        raise ValidationError("请输入密码。", "PASSWORD_REQUIRED")
    if len(password) < MIN_PASSWORD_LENGTH:
        raise ValidationError(
            f"密码至少需要 {MIN_PASSWORD_LENGTH} 个字符。", "PASSWORD_TOO_SHORT"
        )
    if len(password) > MAX_PASSWORD_LENGTH:
        raise ValidationError(
            f"密码不能超过 {MAX_PASSWORD_LENGTH} 个字符。", "PASSWORD_TOO_LONG"
        )
    return password


def _validate_display_name(raw_display_name, username):
    if raw_display_name is None:
        raw_display_name = ""
    if not isinstance(raw_display_name, str):
        raise ValidationError("显示姓名格式不正确。", "DISPLAY_NAME_INVALID")
    display_name = raw_display_name.strip() or username
    if len(display_name) > MAX_DISPLAY_NAME_LENGTH:
        raise ValidationError("显示姓名不能超过 100 个字符。", "DISPLAY_NAME_INVALID")
    return display_name


def _validate_reason(raw_reason):
    if raw_reason is None:
        raw_reason = ""
    if not isinstance(raw_reason, str):
        raise ValidationError("申请理由格式不正确。", "REASON_INVALID")
    reason = raw_reason.strip() or "通过注册页面申请开通账号。"
    if len(reason) > MAX_REASON_LENGTH:
        raise ValidationError("申请理由不能超过 1000 个字符。", "REASON_INVALID")
    return reason


def _public_user(row):
    return {
        "user_id": int(row["user_id"]),
        "login_name": row["login_name"],
        "display_name": row["display_name"],
        "role": row["role"],
        "account_status": row["account_status"],
    }


def register_account(
    username,
    password,
    password2,
    display_name=None,
    reason=None,
):
    """提交账号开通申请。

    新账号保持 ``PENDING``，同时写入一条 ``account_application``。审批由管理员在
    管理命令中执行；只有 ``ACTIVE`` 账号可以登录。
    """

    login_name = _validate_username(username)
    _validate_password(password)
    if not isinstance(password2, str) or password != password2:
        raise ValidationError("两次输入的密码不一致。", "PASSWORD_MISMATCH")
    display_name = _validate_display_name(display_name, login_name)
    reason = _validate_reason(reason)

    password_hash = generate_password_hash(password)
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT id AS user_id FROM login_user WHERE username = %s",
                (login_name,),
            )
            if cursor.fetchone():
                raise UsernameTaken()

            cursor.execute(
                "INSERT INTO login_user "
                "(username, password, display_name, role, account_status) "
                "VALUES (%s, %s, %s, 'USER', 'PENDING')",
                (login_name, password_hash, display_name),
            )
            user_id = cursor.lastrowid
            cursor.execute(
                "INSERT INTO account_application "
                "(applicant_user_id, status, reason) VALUES (%s, 'PENDING', %s)",
                (user_id, reason),
            )
            application_id = cursor.lastrowid

            # 需求要求管理员收到账号开通申请提醒；没有管理员时申请仍然保留。
            cursor.execute(
                "SELECT id AS user_id FROM login_user "
                "WHERE role = 'ADMIN' AND account_status = 'ACTIVE'"
            )
            admin_ids = [row["user_id"] for row in cursor.fetchall()]
            notification = (
                f"用户 {display_name}（{login_name}）提交了账号开通申请，请及时审批。"
            )
            for admin_id in admin_ids:
                cursor.execute(
                    "INSERT INTO notification "
                    "(recipient_user_id, message_type, content, account_application_id) "
                    "VALUES (%s, 'ACCOUNT_REVIEW', %s, %s)",
                    (admin_id, notification, application_id),
                )

        conn.commit()
        return {
            "user_id": int(user_id),
            "application_id": int(application_id),
            "login_name": login_name,
            "display_name": display_name,
            "account_status": "PENDING",
            "application_status": "PENDING",
        }
    except UsernameTaken:
        conn.rollback()
        raise
    except pymysql.IntegrityError as exc:
        conn.rollback()
        if exc.args and exc.args[0] == 1062:
            raise UsernameTaken() from exc
        raise
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def authenticate_user(username, password):
    """校验密码与账号状态，成功时返回不含密码摘要的用户信息。"""

    if (
        not isinstance(username, str)
        or not username.strip()
        or not isinstance(password, str)
        or not password
    ):
        raise ValidationError("请输入用户名和密码。", "CREDENTIALS_REQUIRED")

    login_name = username.strip()
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT id AS user_id, username AS login_name, "
                "COALESCE(display_name, username) AS display_name, "
                "password AS password_hash, role, account_status "
                "FROM login_user WHERE username = %s",
                (login_name,),
            )
            row = cursor.fetchone()
    finally:
        conn.close()

    # 用户不存在、没有设置密码和密码错误使用同一提示，避免泄露账号是否存在。
    if not row or not row.get("password_hash"):
        raise InvalidCredentials()
    stored = row["password_hash"]
    try:
        if stored.startswith(HASH_PREFIXES):
            password_matches = check_password_hash(stored, password)
        else:
            # 兼容历史明文密码（与 auth/routes.py 的登录逻辑保持一致）
            password_matches = secrets.compare_digest(
                stored.encode("utf-8"), password.encode("utf-8")
            )
    except (TypeError, ValueError):
        password_matches = False
    if not password_matches:
        raise InvalidCredentials()

    status = row["account_status"]
    if status == "PENDING":
        raise AccountPending()
    if status == "DISABLED":
        raise AccountDisabled()
    if status != "ACTIVE":
        raise InvalidCredentials()
    return _public_user(row)


def get_user_by_id(user_id):
    """按主键查询用户，不过滤账号状态。"""

    if not isinstance(user_id, int) or user_id <= 0:
        return None
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT id AS user_id, username AS login_name, "
                "COALESCE(display_name, username) AS display_name, role, account_status "
                "FROM login_user WHERE id = %s",
                (user_id,),
            )
            row = cursor.fetchone()
    finally:
        conn.close()
    return _public_user(row) if row else None


def create_admin(username, password, display_name=None):
    """创建一个可直接登录的管理员账号（用于首次部署和账号审批）。"""

    login_name = _validate_username(username)
    _validate_password(password)
    display_name = _validate_display_name(display_name, login_name)
    password_hash = generate_password_hash(password)

    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT id AS user_id FROM login_user WHERE username = %s",
                (login_name,),
            )
            if cursor.fetchone():
                raise UsernameTaken()
            cursor.execute(
                "INSERT INTO login_user "
                "(username, password, display_name, role, account_status) "
                "VALUES (%s, %s, %s, 'ADMIN', 'ACTIVE')",
                (login_name, password_hash, display_name),
            )
            user_id = cursor.lastrowid
        conn.commit()
        return {
            "user_id": int(user_id),
            "login_name": login_name,
            "display_name": display_name,
            "role": "ADMIN",
            "account_status": "ACTIVE",
        }
    except UsernameTaken:
        conn.rollback()
        raise
    except pymysql.IntegrityError as exc:
        conn.rollback()
        if exc.args and exc.args[0] == 1062:
            raise UsernameTaken() from exc
        raise
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def approve_account(applicant_login_name, reviewer_login_name):
    """由有效管理员批准一条待审账号申请，并写入审批人与通知。"""

    applicant_name = str(applicant_login_name or "").strip()
    reviewer_name = str(reviewer_login_name or "").strip()
    if not applicant_name:
        raise ValidationError("请指定要审批的用户名。", "USERNAME_REQUIRED")
    if not reviewer_name:
        raise ValidationError("请指定审批管理员用户名。", "REVIEWER_REQUIRED")

    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT id AS user_id, username AS login_name, "
                "COALESCE(display_name, username) AS display_name, account_status "
                "FROM login_user WHERE username = %s FOR UPDATE",
                (applicant_name,),
            )
            applicant = cursor.fetchone()
            if not applicant:
                raise NotFound(f"没有找到用户：{applicant_name}")

            cursor.execute(
                "SELECT id AS user_id, role, account_status "
                "FROM login_user WHERE username = %s",
                (reviewer_name,),
            )
            reviewer = cursor.fetchone()
            if (
                not reviewer
                or reviewer["role"] != "ADMIN"
                or reviewer["account_status"] != "ACTIVE"
            ):
                raise Forbidden()

            if applicant["account_status"] == "ACTIVE":
                conn.commit()
                return {
                    "user_id": int(applicant["user_id"]),
                    "login_name": applicant["login_name"],
                    "account_status": "ACTIVE",
                    "already_active": True,
                }
            if applicant["account_status"] != "PENDING":
                raise InvalidState("只有待审批账号可以批准开通。")

            cursor.execute(
                "SELECT application_id, status FROM account_application "
                "WHERE applicant_user_id = %s "
                "ORDER BY application_id DESC LIMIT 1 FOR UPDATE",
                (applicant["user_id"],),
            )
            application = cursor.fetchone()
            if not application or application["status"] != "PENDING":
                raise InvalidState("该用户没有待审批的账号开通申请。")

            cursor.execute(
                "UPDATE login_user SET account_status = 'ACTIVE' "
                "WHERE id = %s AND account_status = 'PENDING'",
                (applicant["user_id"],),
            )
            if cursor.rowcount != 1:
                raise InvalidState("账号状态已发生变化，请刷新后重试。")
            cursor.execute(
                "UPDATE account_application "
                "SET status = 'APPROVED', reviewer_user_id = %s, reviewed_at = NOW(3) "
                "WHERE application_id = %s AND status = 'PENDING'",
                (reviewer["user_id"], application["application_id"]),
            )
            if cursor.rowcount != 1:
                raise InvalidState("申请状态已发生变化，请刷新后重试。")
            cursor.execute(
                "INSERT INTO notification "
                "(recipient_user_id, message_type, content, account_application_id) "
                "VALUES (%s, 'ACCOUNT_REVIEW', %s, %s)",
                (
                    applicant["user_id"],
                    "你的账号开通申请已通过审批，现在可以登录了。",
                    application["application_id"],
                ),
            )
        conn.commit()
        return {
            "user_id": int(applicant["user_id"]),
            "login_name": applicant["login_name"],
            "account_status": "ACTIVE",
            "reviewer_login_name": reviewer_name,
            "already_active": False,
        }
    except AuthError:
        conn.rollback()
        raise
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def list_pending_applications():
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT aa.application_id, u.username AS login_name, "
                "COALESCE(u.display_name, u.username) AS display_name, "
                "aa.reason, aa.submitted_at "
                "FROM account_application aa "
                "JOIN login_user u ON u.id = aa.applicant_user_id "
                "WHERE aa.status = 'PENDING' AND u.account_status = 'PENDING' "
                "ORDER BY aa.submitted_at, aa.application_id"
            )
            return list(cursor.fetchall())
    finally:
        conn.close()


def upgrade_auth_schema():
    """给已经建好的 login_user 表补充 display_name / role / account_status / created_at 列。"""

    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT COUNT(*) AS column_count "
                "FROM information_schema.columns "
                "WHERE table_schema = DATABASE() AND table_name = 'login_user' "
                "AND column_name = 'account_status'"
            )
            if cursor.fetchone()["column_count"]:
                return False
            cursor.execute(
                "ALTER TABLE `login_user` "
                "ADD COLUMN `display_name` VARCHAR(100) NULL COMMENT '显示姓名', "
                "ADD COLUMN `role` ENUM('USER','ADMIN') NOT NULL DEFAULT 'USER' COMMENT '角色', "
                "ADD COLUMN `account_status` ENUM('PENDING','ACTIVE','DISABLED','DELETED') "
                "NOT NULL DEFAULT 'ACTIVE' COMMENT '账号状态', "
                "ADD COLUMN `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) "
                "COMMENT '创建时间'"
            )
        conn.commit()
        return True
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
