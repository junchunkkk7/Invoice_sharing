"""管理后台 Flask 蓝图：管理员登录会话与管理员专用 JSON 接口。

管理员账号保存在独立的 ``admin_user`` 表，与普通用户 ``login_user`` 完全隔离：
- 管理员登录只调用 ``/api/admin/login``，成功后会话写入 ``admin_id`` / ``admin_username``；
- 普通用户登录接口不识别管理员账号，管理员会话也没有 ``user_id``，无法访问普通用户页面与接口；
- 普通用户会话没有 ``admin_id``，访问任何 ``/api/admin/*`` 接口都会得到 401。

接口列表：
- POST /api/admin/login                        管理员登录（只查 admin_user）
- POST /api/admin/logout                       管理员退出登录
- GET  /api/admin/me                           读取当前管理员信息
- GET  /api/admin/overview                     读取六个管理模块的完整数据快照
- POST /api/admin/applications/<id>/approve    通过账号申请
- POST /api/admin/applications/<id>/reject     拒绝账号申请（必须填写原因）
- POST /api/admin/users/<id>/status            启用/停用普通用户
- POST /api/admin/users/<id>/points/grant      管理员赠送积分（正数增加、负数减少，备注必填）
- POST /api/admin/points/grants/<id>/revoke    撤销一条管理员赠送记录
- POST /api/admin/invoices/<id>/<action>       发票通过/驳回/下架/恢复

所有写接口成功时都返回最新快照 ``data``，前端直接整体替换列表，避免数据不同步。
"""

from __future__ import annotations

from functools import wraps

from flask import Blueprint, current_app, jsonify, request, send_from_directory, session

from app.admin import accounts
from app.admin import service
from app.auth.service import AuthError
from app.invoices.storage import user_invoice_folder


bp = Blueprint("admin_api", __name__, url_prefix="/api/admin")


def _json_body():
    """读取请求体：兼容 JSON 与表单，无法解析时返回空字典。"""
    if request.is_json:
        payload = request.get_json(silent=True)
        return payload if isinstance(payload, dict) else {}
    return request.form.to_dict()


def _clear_admin_session():
    """清空管理员登录态：管理端请求只操作 admin_session Cookie，不影响普通用户的 session Cookie。"""
    session.clear()


def _current_admin():
    """按会话里的 admin_id 查 admin_user 表确认管理员身份，不直接相信 session。"""
    admin_id = session.get("admin_id")
    if not isinstance(admin_id, int):
        return None, (jsonify({"error": "请先登录管理员账号。", "code": "UNAUTHORIZED"}), 401)
    admin = accounts.get_admin_by_id(admin_id)
    if not admin:
        _clear_admin_session()
        return None, (jsonify({"error": "管理员登录状态已失效，请重新登录。", "code": "UNAUTHORIZED"}), 401)
    if admin.get("account_status") != "ACTIVE":
        _clear_admin_session()
        return None, (jsonify({"error": "管理员账号已被停用。", "code": "FORBIDDEN"}), 403)
    return {
        "id": int(admin["id"]),
        "username": admin["username"],
        "display_name": admin.get("display_name") or admin["username"],
    }, None


def admin_required(view):
    """路由装饰器：校验管理员身份并把 admin 字典传给视图函数。"""

    @wraps(view)
    def wrapper(*args, **kwargs):
        admin, error = _current_admin()
        if error:
            return error
        return view(admin, *args, **kwargs)

    return wrapper


def _run_action(action, message_key="message"):
    """统一执行写操作：捕获业务错误并附带最新快照返回。"""
    try:
        message = action()
        admin, error = _current_admin()
        if error:
            return error
        return jsonify({"message": message, "data": service.get_admin_snapshot(admin)})
    except AuthError as error:
        return jsonify({"error": error.message, "code": error.code}), error.status_code
    except Exception:
        current_app.logger.exception("Admin action failed")
        return jsonify({"error": "数据库操作失败，请稍后重试。", "code": "ADMIN_ACTION_FAILED"}), 500


# ---------------------------------------------------------------------
# 管理员登录 / 退出 / 当前管理员
# ---------------------------------------------------------------------


@bp.post("/login")
def login():
    """管理员登录：只查询 admin_user 表，普通用户账号无法从这里登录。"""
    data = _json_body()
    try:
        admin = accounts.authenticate_admin(
            data.get("username") or data.get("login_name"),
            data.get("password"),
        )
    except AuthError as error:
        return jsonify({"error": error.message, "code": error.code}), error.status_code
    except Exception:
        current_app.logger.exception("Admin login could not read the database")
        return (
            jsonify({"error": "数据库暂时不可用，请稍后重试。", "code": "DATABASE_UNAVAILABLE"}),
            503,
        )

    # 登录成功后换用全新会话：管理员路径只读写 admin_session Cookie，只写管理员自己的 key
    # （不写 user_id / username），普通用户在同一浏览器里的 session Cookie 保持不变。
    session.clear()
    session.permanent = True
    session["principal_type"] = "admin"
    session["admin_id"] = int(admin["id"])
    session["admin_username"] = admin["username"]
    return jsonify(
        {
            "message": "登录成功。",
            "admin": {
                "id": admin["id"],
                "username": admin["username"],
                "display_name": admin["display_name"],
                "account_status": admin["account_status"],
            },
            "redirect": "/admin",
        }
    )


@bp.post("/logout")
def logout():
    """管理员退出登录：清空会话。"""
    _clear_admin_session()
    return jsonify({"message": "已退出登录。"})


@bp.get("/me")
def me():
    """返回当前登录管理员信息，供管理后台前端校验登录态。"""
    admin, error = _current_admin()
    if error:
        return error
    return jsonify(
        {
            "id": admin["id"],
            "username": admin["username"],
            "admin": {
                "id": admin["id"],
                "username": admin["username"],
                "display_name": admin["display_name"],
                "account_status": "ACTIVE",
            },
        }
    )


# ---------------------------------------------------------------------
# 管理后台业务接口
# ---------------------------------------------------------------------


@bp.get("/overview")
@admin_required
def overview(admin):
    """管理后台首屏与刷新时读取的数据快照。"""
    try:
        return jsonify({"data": service.get_admin_snapshot(admin)})
    except Exception:
        current_app.logger.exception("Admin overview could not read the database")
        return jsonify({"error": "读取管理数据失败，请稍后重试。", "code": "ADMIN_LOAD_FAILED"}), 500


@bp.post("/applications/<int:application_id>/approve")
@admin_required
def approve_application(admin, application_id):
    """通过账号开通申请。"""
    return _run_action(lambda: service.approve_application(admin, application_id))


@bp.post("/applications/<int:application_id>/reject")
@admin_required
def reject_application(admin, application_id):
    """拒绝账号开通申请，请求体需要 reason。"""
    reason = _json_body().get("reason")
    return _run_action(lambda: service.reject_application(admin, application_id, reason))


@bp.post("/users/<int:user_id>/status")
@admin_required
def set_user_status(admin, user_id):
    """启用或停用普通用户，请求体需要 status（ACTIVE / DISABLED）。"""
    status = _json_body().get("status")
    return _run_action(lambda: service.set_user_status(admin, user_id, status))


@bp.post("/users/<int:user_id>/points/grant")
@admin_required
def grant_points(admin, user_id):
    """管理员赠送积分：请求体 amount 为非零整数（正数增加、负数减少），note 必填。"""
    body = _json_body()
    return _run_action(
        lambda: service.grant_points(admin, user_id, body.get("amount"), body.get("note"))
    )


@bp.post("/points/grants/<int:ledger_id>/revoke")
@admin_required
def revoke_grant(admin, ledger_id):
    """撤销一条管理员赠送的积分流水。"""
    return _run_action(lambda: service.revoke_grant(admin, ledger_id))


@bp.post("/invoices/<invoice_id>/<action>")
@admin_required
def review_invoice(admin, invoice_id, action):
    """发票审核动作：approve / reject / remove / restore；通过时可附带 amount 修改金额。"""
    body = _json_body()
    reason = body.get("reason")
    amount = body.get("amount")
    return _run_action(lambda: service.review_invoice(admin, invoice_id, action, reason, amount))


@bp.get("/invoices/<invoice_id>/file")
@admin_required
def admin_invoice_file(admin, invoice_id):
    """管理员查看共享发票原件（审核界面预览/下载）。"""
    try:
        row = service.get_invoice_file(admin, invoice_id)
    except AuthError as error:
        return jsonify({"error": error.message, "code": error.code}), error.status_code
    return send_from_directory(
        user_invoice_folder(row["owner_user_id"]),
        row["stored_name"],
        mimetype=row["mime_type"],
        as_attachment=request.args.get("download") == "1",
        download_name=row["original_name"],
        max_age=0,
    )