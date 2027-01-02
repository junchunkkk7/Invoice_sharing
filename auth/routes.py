import re
import secrets
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

import click
from flask import Blueprint, current_app, jsonify, redirect, request, send_file, session, url_for
from werkzeug.security import check_password_hash, generate_password_hash

from app.auth import service
from app.auth.service import AuthError
from app.common.database import con_my_sql


bp = Blueprint("auth", __name__)

# 密码规则与登录限流参数，集中放在这里方便统一调整
HASH_PREFIXES = ("scrypt:", "pbkdf2:")   # Werkzeug 哈希的算法前缀，用来区分新旧数据
MIN_PASSWORD_LENGTH = 8                  # 注册/改密允许的最短密码长度
MAX_PASSWORD_LENGTH = 64                 # 最长密码长度，防止超长输入拖慢哈希计算
MAX_USERNAME_LENGTH = 45                 # 与 login_user.username 的 VARCHAR(45) 保持一致
MAX_FAILURES = 5                         # 同一用户名 + IP 允许的连续失败次数
LOCK_MINUTES = 15                        # 失败次数统计的时间窗口（分钟）
STATUS_MAX_FAILURES = 5                  # 审核状态查询允许的连续失败次数
STATUS_LOCK_MINUTES = 15                 # 审核状态查询失败统计窗口（分钟）


def _password_policy_error(password):
    """密码规则：8-64 位，且必须同时包含字母和数字。返回空字符串表示通过。"""
    if len(password) < MIN_PASSWORD_LENGTH or len(password) > MAX_PASSWORD_LENGTH:
        return f"密码长度需为 {MIN_PASSWORD_LENGTH}-{MAX_PASSWORD_LENGTH} 位"
    if not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
        return "密码需同时包含字母和数字"
    return ""

# 用户不存在时用来“陪跑”的假哈希：让不存在的用户名也执行一次同样耗时的哈希校验
_DUMMY_HASH = generate_password_hash("dummy-password-for-timing", method="scrypt")


def _hash_password(password):
    """把明文密码转换为带随机盐的 scrypt 哈希。"""
    return generate_password_hash(password, method="scrypt")


def _is_hashed(stored):
    """判断数据库里的密码字段是否已经是哈希，而不是历史明文。"""
    return stored.startswith(HASH_PREFIXES)


def _verify_password(stored, password):
    """校验密码：新数据走哈希校验，历史明文数据走常量时间比较。"""
    if _is_hashed(stored):
        # check_password_hash 内部使用常量时间比较，不会因匹配长度不同而泄露时间
        return check_password_hash(stored, password)
    # 历史明文数据：转成字节后做常量时间比较，支持任意字符且避免按响应时间猜密码
    return secrets.compare_digest(stored.encode("utf-8"), password.encode("utf-8"))


def _first_query_row(result: object) -> dict[str, Any]:
    """只从数据库返回的行列表中读取首行。"""
    if isinstance(result, list) and result and isinstance(result[0], dict):
        return result[0]
    return {}


def _too_many_failures(name, ip):
    """统计该用户名 + IP 在锁定时间窗口内的失败次数是否达到上限。"""
    cutoff = datetime.now() - timedelta(minutes=LOCK_MINUTES)
    rows = con_my_sql(
        "SELECT COUNT(*) AS n FROM login_attempt "
        "WHERE username = %s AND ip = %s AND success = 0 AND attempted_at > %s",
        (name, ip, cutoff),
    )
    # 查库失败或表不存在时返回的不是列表，容错跳过，避免误伤正常登录
    if not isinstance(rows, list) or len(rows) != 1:
        return False
    return _first_query_row(rows).get("n", 0) >= MAX_FAILURES


def _record_attempt(name, ip, success):
    """记录一次登录尝试；登录成功时清空该用户名 + IP 之前的失败记录。"""
    if success:
        # 成功登录后重置失败计数，避免很久以前的失败把账号一直锁住
        con_my_sql(
            "DELETE FROM login_attempt WHERE username = %s AND ip = %s AND success = 0",
            (name, ip),
        )
    con_my_sql(
        "INSERT INTO login_attempt (username, ip, success, attempted_at) VALUES (%s, %s, %s, %s)",
        (name, ip, 1 if success else 0, datetime.now()),
    )


def _registration_status_too_many_failures(name, ip):
    cutoff = datetime.now() - timedelta(minutes=STATUS_LOCK_MINUTES)
    rows = con_my_sql(
        "SELECT COUNT(*) AS n FROM registration_status_attempt "
        "WHERE username = %s AND ip = %s AND success = 0 AND attempted_at > %s",
        (name, ip, cutoff),
    )
    if not isinstance(rows, list) or len(rows) != 1:
        return False
    return _first_query_row(rows).get("n", 0) >= STATUS_MAX_FAILURES


def _record_registration_status_attempt(name, ip, success):
    if success:
        con_my_sql(
            "DELETE FROM registration_status_attempt "
            "WHERE username = %s AND ip = %s AND success = 0",
            (name, ip),
        )
    con_my_sql(
        "INSERT INTO registration_status_attempt "
        "(username, ip, success, attempted_at) VALUES (%s, %s, %s, %s)",
        (name, ip, 1 if success else 0, datetime.now()),
    )


def vue_entry(path=""):
    """Serve the Vue build, or send local Flask requests to the Vite dev server."""
    entry = Path(__file__).resolve().parent.parent / "static" / "vue" / "index.html"
    if entry.is_file():
        return send_file(entry)
    return redirect(f"http://localhost:5173/{path}")


@bp.get("/favicon.ico")
def favicon():
    """浏览器标签页图标：使用与页面顶部品牌一致的橙色「票」标识。"""
    return send_file(
        Path(__file__).resolve().parent.parent / "static" / "vue" / "favicon.ico"
    )


@bp.get("/")
def index_login():
    # 普通用户页面只读取用户自己的 session Cookie，管理员登录态保存在独立的 admin_session Cookie 中，
    # 两种身份互不覆盖，因此这里不再根据管理员会话做跳转。
    return vue_entry()


@bp.get("/register")
def index_register():
    return vue_entry("register")


@bp.get("/registration-status")
def index_registration_status():
    if session.get("admin_id"):
        return redirect("/admin")
    return vue_entry("registration-status")

# 工作台子页面：每个页面对应一条独立路径 /index/<page>（全部发票为 /index/all）。
WORKSPACE_PAGES = {
    "all",
    "reimburse",
    "unlinked",
    "linked",
    "projectshare",
    "verify",
    "mail",
    "trash",
    "imports",
    "personal",
    "home",
    "points",
}


@bp.get("/index")
@bp.get("/index/<page>")
def index(page=None):
    # 用户工作台只认普通用户会话；请求路径不属于 /admin 或 /api/admin，
    # 会话接口只会读取用户 session Cookie，不会读取管理员的 admin_session Cookie。
    if page is None:
        return redirect(url_for("auth.index", page="all"))
    if page.lower() not in WORKSPACE_PAGES or page.lower() == "all_invoice":
        return redirect(url_for("auth.index", page="all"))
    return vue_entry("index/" + page)


@bp.get("/admin")
@bp.get("/admin/<path:sub>")
def admin_page(sub=None):
    """管理员界面入口：未登录管理员时跳转到独立的管理员登录页。

    管理员账号只存在于 admin_user 表，管理页面与接口都使用独立的 admin_session Cookie；
    普通用户的 session Cookie 不会被管理端读取，因此未登录管理员时只会被送到 /admin/login。
    """
    if sub == "login":
        if session.get("admin_id"):
            return redirect("/admin")
        return vue_entry("admin/login")
    if not session.get("admin_id"):
        return redirect("/admin/login")
    return vue_entry("admin")


@bp.post("/login")
def login():
    name = (request.form.get("username") or "").strip()
    password = request.form.get("password") or ""
    ip = request.remote_addr or "unknown"

    # 先看失败次数，超过阈值直接返回 429，不再查库和计算哈希
    if _too_many_failures(name, ip):
        return f'尝试次数过多，请 {LOCK_MINUTES} 分钟后再试 <a href="/">返回登录</a>', 429

    sql = "SELECT * FROM login_user WHERE username = %s"
    rows = con_my_sql(sql, (name,))
    user = _first_query_row(rows)
    stored = user.get("password")
    user_id = user.get("id")

    if stored is None:
        # 用户不存在也执行一次哈希校验，让耗时和“密码错误”接近，避免通过响应快慢猜用户名
        check_password_hash(_DUMMY_HASH, password)
        _record_attempt(name, ip, False)
        return '用户名或密码错误 <a href="/">返回登录</a>', 400

    if not _verify_password(stored, password):
        _record_attempt(name, ip, False)
        # 与“用户不存在”使用同一句提示，不向外界暴露哪些用户名已注册
        return '用户名或密码错误 <a href="/">返回登录</a>', 400

    # 只有 ACTIVE 账号可以登录；旧表没有 account_status 列时按正常账号处理
    status = user.get("account_status")
    if status is not None and status != "ACTIVE":
        _record_attempt(name, ip, False)
        message = (
            "账号已被停用，请联系管理员"
            if status == "DISABLED"
            else "账号正在等待管理员审批，审批通过后才能登录"
        )
        return f'{message} <a href="/">返回登录</a>', 403

    session.clear()                      # 防止会话固定攻击：登录成功后换用全新会话（只清用户自己的 session Cookie）
    session["user_id"] = user_id
    session["username"] = user.get("username") or name
    # 历史明文密码在首次成功登录后立刻升级为哈希，之后库里不再出现明文
    if not _is_hashed(stored) and user_id is not None:
        con_my_sql(
            "UPDATE login_user SET password = %s WHERE id = %s",
            (_hash_password(password), user_id),
        )
    _record_attempt(name, ip, True)
    # 普通用户登录只进入票夹工作台；管理员账号不在 login_user 表，无法从这里登录
    return redirect(url_for("auth.index")) #url_for指得是函数名


@bp.post("/register")
def register():
    name = (request.form.get("username") or "").strip()
    password = request.form.get("password") or ""
    password2 = request.form.get("password2") or ""

    # 基础参数校验：用户名长度受数据库 VARCHAR(45) 限制，密码要求 8-64 位且包含字母和数字
    if not name or len(name) > MAX_USERNAME_LENGTH:
        return f'用户名不能为空且不超过 {MAX_USERNAME_LENGTH} 个字符 <a href="/register">返回注册</a>', 400
    password_error = _password_policy_error(password)
    if password_error:
        return f'{password_error} <a href="/register">返回注册</a>', 400
    if password != password2 :
        return '两次密码输入不一致 <a href="/register">返回注册</a>' , 400

    sql = "SELECT id FROM login_user WHERE username = %s"
    rows = con_my_sql(sql, (name,))

    if rows:
        return '用户已经存在 <a href="/">返回登录</a>'

    sql = "INSERT INTO login_user (username, password) VALUES (%s, %s)"
    # 入库前先做哈希，数据库里只保存不可逆的哈希值，不保存明文密码
    con_my_sql(sql, (name, _hash_password(password)))
    return '注册成功 <a href="/">返回登录</a>'


@bp.post("/logout")
def logout():
    """退出登录：清空会话后回到登录页。只允许 POST，避免被图片链接等方式触发。"""
    session.clear()
    return redirect(url_for("auth.index_login"))


@bp.post("/change-password")
def change_password():
    """已登录用户修改密码：校验原密码 -> 校验新密码 -> 存新哈希 -> 强制重新登录。"""
    name = session.get("username")
    if not name:
        return redirect(url_for("auth.index_login"))  # 未登录直接回登录页

    old = request.form.get("old_password") or ""
    new = request.form.get("new_password") or ""
    new2 = request.form.get("new_password2") or ""

    password_error = _password_policy_error(new)
    if password_error:
        return f'{password_error} <a href="/index/personal">返回</a>', 400
    if new != new2:
        return '两次输入的新密码不一致 <a href="/index/personal">返回</a>', 400

    rows = con_my_sql("SELECT id, password FROM login_user WHERE username = %s", (name,))
    user = _first_query_row(rows)
    stored = user.get("password")
    user_id = user.get("id")
    # 原密码不对、或查不到当前用户，统一提示“原密码错误”
    if not isinstance(stored, str) or user_id is None or not _verify_password(stored, old):
        return '原密码错误 <a href="/index/personal">返回</a>', 400

    con_my_sql(
        "UPDATE login_user SET password = %s WHERE id = %s",
        (_hash_password(new), user_id),
    )
    session.clear()  # 改密后清空当前会话，要求用新密码重新登录
    return redirect(url_for("auth.index_login"))


@bp.get("/api/auth/me")
def me():
    """返回当前登录普通用户信息，供前端账号区域显示真实用户名。

    管理员会话使用独立的 admin_id，不包含 username，这里会直接返回 401。
    """
    if not session.get("username") or session.get("admin_id"):
        return jsonify({"error": "未登录"}), 401
    user_id = session.get("user_id")
    user = None
    if isinstance(user_id, int):
        try:
            user = service.get_user_by_id(user_id)
        except Exception:
            current_app.logger.exception("Could not load the current user")
            user = None
    if user and user.get("account_status") != "ACTIVE":
        session.clear()
        message = (
            "账号已被停用，请联系管理员。"
            if user.get("account_status") == "DISABLED"
            else "登录状态已失效，请重新登录。"
        )
        return jsonify({"error": message, "code": "ACCOUNT_UNAVAILABLE"}), 403
    payload = {"id": user_id, "username": session["username"]}
    if user:
        payload["user"] = user
    return jsonify(payload)


@bp.cli.command("reset-password")
@click.argument("username")
@click.password_option()  # 交互式输入两次密码且不回显
def reset_password(username, password):
    """管理员在服务器上重置指定用户的密码（本机演示版的“找回密码”）。"""
    rows = con_my_sql("SELECT id FROM login_user WHERE username = %s", (username,))
    user_id = _first_query_row(rows).get("id")
    if user_id is None:
        raise click.ClickException("用户不存在")
    con_my_sql(
        "UPDATE login_user SET password = %s WHERE id = %s",
        (_hash_password(password), user_id),
    )
    click.echo("密码已重置")


# =====================================================================
# 新增：MySQL 注册 + 管理员审批 JSON 接口（与上面的现有登录逻辑并存）
# 数据表：login_user / account_application / notification（见 migrations/005_auth_tables.sql）
# =====================================================================


def _api_data():
    """读取 JSON 或表单请求体，统一转成字典。"""
    if request.is_json:
        payload = request.get_json(silent=True)
        return payload if isinstance(payload, dict) else {}
    return request.form.to_dict()


def _service_login_session(user):
    """接口登录成功后写普通用户会话：只写 user_id / username，不包含任何管理员标记。

    请求路径属于普通用户侧，会话接口只操作 ``session`` Cookie，不会影响管理员的 ``admin_session``。
    """
    session.clear()
    session.permanent = True
    session["user_id"] = int(user["user_id"])
    session["username"] = user["login_name"]


@bp.post("/api/auth/register")
def api_register():
    """提交账号开通申请（写入 login_user: PENDING，等待管理员审批）。"""
    data = _api_data()
    try:
        result = service.register_account(
            username=data.get("username") or data.get("login_name"),
            password=data.get("password"),
            password2=data.get("password2"),
            display_name=data.get("display_name"),
            reason=data.get("reason"),
            email=data.get("email"),
        )
    except AuthError as error:
        return jsonify({"error": error.message, "code": error.code}), error.status_code
    except Exception:
        current_app.logger.exception("Registration could not write the database")
        return (
            jsonify(
                {
                    "error": "数据库暂时不可用，请稍后重试。",
                    "code": "DATABASE_UNAVAILABLE",
                }
            ),
            503,
        )

    return (
        jsonify(
            {
                "message": "注册申请已提交，请等待管理员审批后再登录。",
                "application": result,
            }
        ),
        201,
    )


@bp.post("/api/auth/registration-status")
def api_registration_status():
    """验证注册凭据后查询审核状态，失败次数与登录接口分开统计。"""
    data = _api_data()
    name = str(data.get("username") or data.get("login_name") or "").strip()
    ip = request.remote_addr or "unknown"
    attempt_name = name[:MAX_USERNAME_LENGTH]

    if _registration_status_too_many_failures(attempt_name, ip):
        response = jsonify(
            {
                "error": f"尝试次数过多，请 {STATUS_LOCK_MINUTES} 分钟后再试。",
                "code": "TOO_MANY_ATTEMPTS",
            }
        )
        response.status_code = 429
        response.headers["Retry-After"] = str(STATUS_LOCK_MINUTES * 60)
        return response

    try:
        result = service.get_registration_status(name, data.get("password"))
    except AuthError as error:
        if error.code in ("INVALID_CREDENTIALS", "CREDENTIALS_REQUIRED"):
            _record_registration_status_attempt(attempt_name, ip, False)
        return jsonify({"error": error.message, "code": error.code}), error.status_code
    except Exception:
        current_app.logger.exception("Registration status could not read the database")
        return (
            jsonify(
                {
                    "error": "数据库暂时不可用，请稍后重试。",
                    "code": "DATABASE_UNAVAILABLE",
                }
            ),
            503,
        )

    _record_registration_status_attempt(attempt_name, ip, True)
    return jsonify({"application": result})


@bp.post("/api/auth/login")
def api_login():
    """JSON 登录接口：只允许 ACTIVE 账号登录。"""
    data = _api_data()
    try:
        user = service.authenticate_user(
            data.get("username") or data.get("login_name"), data.get("password")
        )
    except AuthError as error:
        return jsonify({"error": error.message, "code": error.code}), error.status_code
    except Exception:
        current_app.logger.exception("Login could not read the database")
        return (
            jsonify(
                {
                    "error": "数据库暂时不可用，请稍后重试。",
                    "code": "DATABASE_UNAVAILABLE",
                }
            ),
            503,
        )

    _service_login_session(user)
    return jsonify({"message": "登录成功。", "user": user, "redirect": "/index"})


@bp.post("/api/auth/logout")
def api_logout():
    """JSON 退出登录接口。"""
    session.clear()
    return jsonify({"message": "已退出登录。"})
