# 公共依赖模块：集中提供数据库查询、登录态校验、请求解析、权限装饰器和文件上传等路由共享逻辑。
from functools import wraps
from pathlib import Path
import mimetypes

from flask import abort, current_app, jsonify, request, session
from werkzeug.exceptions import HTTPException

from app.common.database import con_my_sql, transaction
from app.invoices.library import list_query

MAX_FILE_SIZE = 10 * 1024 * 1024
DOWNLOAD_ONLY_EXTENSIONS = {".ofd", ".xml"}


def _invoice_mime(name):
    if Path(name).suffix.lower() in DOWNLOAD_ONLY_EXTENSIONS:
        return "application/octet-stream"
    return mimetypes.guess_type(name)[0] or "application/octet-stream"


def _query(sql, params=()):
    result = con_my_sql(sql, params)
    if isinstance(result, tuple):
        if result and isinstance(result[0], type):
            raise RuntimeError("Database operation failed") from result[1]
        return list(result)
    return result


def _ensure_table():
    if current_app.extensions.get("shared_invoice_table_ready"):
        return
    if not _query("SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() "
                  "AND TABLE_NAME = 'shared_invoice_recipient' AND COLUMN_NAME = 'user_id'"):
        abort(503, "共享功能尚未初始化，请运行 flask --app run shared_invoices init-library")
    current_app.extensions["shared_invoice_table_ready"] = True


def _ensure_user_invoice_table():
    if current_app.extensions.get("user_invoice_table_ready"):
        return
    if not _query(
        "SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() "
        "AND TABLE_NAME = 'user_invoice' AND COLUMN_NAME = 'deleted_at'"
    ):
        abort(503, "个人发票库尚未初始化。请按 README 的数据库设置步骤准备表结构。")
    current_app.extensions["user_invoice_table_ready"] = True


def _ensure_category_table():
    if current_app.extensions.get("invoice_category_table_ready"):
        return
    if not _query("SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() "
                  "AND TABLE_NAME = 'invoice_category' AND COLUMN_NAME = 'rule'"):
        abort(503, "分类表尚未初始化。请按 README 的数据库设置步骤升级。")
    current_app.extensions["invoice_category_table_ready"] = True


def _ensure_verification_table():
    if current_app.extensions.get("invoice_verification_table_ready"):
        return
    if not _query("SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() "
                  "AND TABLE_NAME = 'invoice_verification_record' AND COLUMN_NAME = 'issues'"):
        abort(503, "发票查验记录表尚未初始化。请运行 flask --app run shared_invoices init-library")
    current_app.extensions["invoice_verification_table_ready"] = True


def _current_user_id():
    # 优先使用登录时写入会话的用户 ID，省掉每次按用户名查库
    user_id = session.get("user_id")
    if user_id is not None:
        return user_id
    # 兼容旧会话和测试：没有 user_id 时回退到按用户名查询
    rows = _query(
        "SELECT id FROM login_user WHERE username = %s",
        (session["username"],),
    )
    if not isinstance(rows, list) or not rows:
        raise LookupError("当前登录用户不存在")
    return rows[0]["id"]


def _login_required(handler):
    @wraps(handler)
    def wrapped(*args, **kwargs):
        if not session.get("username"):
            return jsonify({"error": "请先登录后查看发票"}), 401
        return handler(*args, **kwargs)

    return wrapped


def _personal(handler):
    @wraps(handler)
    @_login_required
    def wrapped(*args, **kwargs):
        try:
            owner = _current_user_id()
            _ensure_user_invoice_table()
            _ensure_table()
            return handler(owner, *args, **kwargs)
        except LookupError as error:
            return jsonify(error=str(error)), 401
        except ValueError as error:
            return jsonify(error=str(error)), 400
        except HTTPException as error:
            return jsonify(error=error.description), error.code
        except Exception:
            current_app.logger.exception("Personal invoice operation failed")
            return jsonify(error="发票操作未完成，请稍后重试"), 503

    return wrapped


def _body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        abort(400, "请提交有效的表单")
    return data


def _invoice(owner, invoice_id, deleted=False):
    rows = _query(*list_query(owner, {}, invoice_id=invoice_id, deleted=deleted))
    if not rows:
        abort(404, "未找到个人发票")
    return rows[0]


def _upload(extensions):
    file = request.files.get("file")
    if not file or not file.filename:
        abort(400, "请选择要上传的文件")
    name = file.filename.replace("\\", "/").rsplit("/", 1)[-1].strip()
    extension = Path(name).suffix.lower()
    if extension not in extensions or len(name) > 255 or any(ord(c) < 32 for c in name):
        abort(400, "文件名或格式不支持")
    content = file.read(MAX_FILE_SIZE + 1)
    if not content:
        abort(400, "文件内容为空")
    if len(content) > MAX_FILE_SIZE:
        abort(413, "单个文件不能超过 10 MB")
    return name, extension, content


def _batch_ids(data, keep_order=False):
    ids = data.get("ids")
    if not isinstance(ids, list) or not ids or not all(isinstance(i, str) and len(i) == 32 for i in ids):
        abort(400, "请选择要操作的发票")
    unique = list(dict.fromkeys(ids))
    return unique if keep_order else sorted(unique)


def _selected_rows(owner, data, limit=200):
    """按客户端传入顺序取出当前用户的发票行，用于批量操作。"""
    ids = data.get("ids")
    if not isinstance(ids, list) or not ids or not all(isinstance(i, str) and len(i) == 32 for i in ids):
        abort(400, "请选择要操作的发票")
    ids = list(dict.fromkeys(ids))
    if len(ids) > limit:
        abort(400, f"一次最多选择 {limit} 张发票")
    placeholders = ", ".join(["%s"] * len(ids))
    rows = _query(
        "SELECT * FROM user_invoice WHERE owner_user_id = %s AND deleted_at IS NULL "
        f"AND id IN ({placeholders})", (owner, *ids),
    )
    by_id = {row["id"]: row for row in rows}
    if len(by_id) != len(ids):
        abort(404, "部分发票不存在或已删除，请刷新列表")
    return [by_id[invoice_id] for invoice_id in ids]