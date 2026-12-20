"""登录、注册、注销页面入口以及 Vue 使用的 JSON 认证接口。"""

from pathlib import Path

from flask import (
    Blueprint,
    current_app,
    jsonify,
    redirect,
    request,
    send_file,
    session,
    url_for,
)
from markupsafe import escape

from app.auth import service
from app.auth.service import AuthError


bp = Blueprint("auth", __name__)


def vue_entry(path=""):
    """Serve the Vue build, or send local Flask requests to the Vite dev server."""
    entry = Path(__file__).resolve().parent.parent / "static" / "vue" / "index.html"
    if entry.is_file():
        return send_file(entry, max_age=0)
    return redirect(f"http://localhost:5173/{path}")


def _message_page(message, link_href="/", link_text="返回登录", success=False):
    color = "#2f6f4e" if success else "#a33b2b"
    return (
        '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        "<title>票夹 · 账号提示</title>"
        "<style>body{margin:0;display:grid;min-height:100vh;place-items:center;"
        "background:#f7f8f5;color:#252a28;font-family:'Segoe UI','Microsoft YaHei',sans-serif}"
        "main{max-width:560px;margin:24px;padding:32px;background:#fff;border:1px solid #e8e9e3;"
        "border-radius:18px;box-shadow:0 18px 50px rgba(36,53,45,.08)}"
        f"p{{margin:0 0 22px;color:{color};font-size:17px;line-height:1.8}}"
        "a{display:inline-block;padding:10px 18px;border-radius:9px;background:#24352d;"
        "color:#fff;text-decoration:none}button{margin-left:10px;padding:10px 18px;border:0;"
        "border-radius:9px;background:#24352d;color:#fff;cursor:pointer;font:inherit}"
        "</style></head><body><main>"
        f"<p>{escape(message)}</p>"
        f'<a href="{escape(link_href)}">{escape(link_text)}</a>'
        "</main></body></html>"
    )


def _api_data():
    if request.is_json:
        payload = request.get_json(silent=True)
        return payload if isinstance(payload, dict) else {}
    return request.form.to_dict()


def _login_session(user):
    session.clear()
    session.permanent = True
    session["user_id"] = int(user["user_id"])
    session["username"] = user["login_name"]
    session["role"] = user["role"]


@bp.get("/")
def index_login():
    return vue_entry()


@bp.get("/register")
def index_register():
    return vue_entry("register")


@bp.get("/index")
def index():
    return vue_entry("index")


@bp.post("/login")
def login():
    """兼容不使用 JavaScript 的原生表单登录。"""

    try:
        user = service.authenticate_user(
            request.form.get("username"), request.form.get("password")
        )
    except AuthError as error:
        return (
            _message_page(error.message, "/register" if error.code == "ACCOUNT_PENDING" else "/"),
            error.status_code,
        )
    except Exception:
        current_app.logger.exception("Login could not read the database")
        return (
            _message_page("数据库暂时不可用，请稍后重试。"),
            503,
        )

    _login_session(user)
    return redirect(url_for("auth.index"))


@bp.post("/register")
def register():
    """兼容不使用 JavaScript 的原生表单注册（提交账号开通申请）。"""

    try:
        result = service.register_account(
            username=request.form.get("username"),
            password=request.form.get("password"),
            password2=request.form.get("password2"),
            display_name=request.form.get("display_name"),
            reason=request.form.get("reason"),
        )
    except AuthError as error:
        return _message_page(error.message, "/register", "返回注册"), error.status_code
    except Exception:
        current_app.logger.exception("Registration could not write the database")
        return (
            _message_page("数据库暂时不可用，请稍后重试。", "/register", "返回注册"),
            503,
        )

    return (
        _message_page(
            f"账号申请已提交。申请人：{result['display_name']}（{result['login_name']}）。"
            "请等待管理员审批，审批通过后即可登录。",
            "/",
            "返回登录",
            success=True,
        ),
        201,
    )


@bp.post("/logout")
def logout():
    session.clear()
    return redirect(url_for("auth.index_login"))


@bp.post("/api/auth/register")
def api_register():
    data = _api_data()
    try:
        result = service.register_account(
            username=data.get("username") or data.get("login_name"),
            password=data.get("password"),
            password2=data.get("password2"),
            display_name=data.get("display_name"),
            reason=data.get("reason"),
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


@bp.post("/api/auth/login")
def api_login():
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

    _login_session(user)
    return jsonify({"message": "登录成功。", "user": user, "redirect": "/index"})


@bp.post("/api/auth/logout")
def api_logout():
    session.clear()
    return jsonify({"message": "已退出登录。"})


@bp.get("/api/auth/me")
def api_me():
    user_id = session.get("user_id")
    if not isinstance(user_id, int):
        return (
            jsonify({"error": "请先登录。", "code": "UNAUTHENTICATED"}),
            401,
        )
    try:
        user = service.get_user_by_id(user_id)
    except Exception:
        current_app.logger.exception("Could not load the current user")
        return (
            jsonify(
                {
                    "error": "数据库暂时不可用，请稍后重试。",
                    "code": "DATABASE_UNAVAILABLE",
                }
            ),
            503,
        )
    if not user:
        session.clear()
        return jsonify({"error": "请先登录。", "code": "UNAUTHENTICATED"}), 401
    if user["account_status"] != "ACTIVE":
        session.clear()
        message = (
            "账号已被停用，请联系管理员。"
            if user["account_status"] == "DISABLED"
            else "登录状态已失效，请重新登录。"
        )
        return jsonify({"error": message, "code": "ACCOUNT_UNAVAILABLE"}), 403
    return jsonify({"user": user})
