from datetime import datetime
from functools import lru_cache, wraps
from io import BytesIO
import mimetypes
from pathlib import Path
import uuid

from pymysql import IntegrityError
from werkzeug.exceptions import HTTPException
from flask import abort, Blueprint, current_app, jsonify, request, send_file, send_from_directory, session, url_for

from app.common.database import con_my_sql, transaction
from app.invoices import batch, settings, sharing
from app.invoices.library import clean_text, extra_fields, invoice_fields, list_query, local_checks
from app.invoices.document_ocr import DOCUMENT_EXTENSIONS, IMAGE_EXTENSIONS, recognize_document
from app.invoices.ocr import recognize_invoice_fields


bp = Blueprint("shared_invoices", __name__)
MAX_FILE_SIZE = 10 * 1024 * 1024
DOWNLOAD_ONLY_EXTENSIONS = {".ofd", ".xml"}


def _recognize_file(content, extension):
    if extension in IMAGE_EXTENSIONS - {".tif", ".tiff"}:
        return recognize_invoice_fields(content)
    return recognize_document(content, extension)


def _invoice_mime(name):
    if Path(name).suffix.lower() in DOWNLOAD_ONLY_EXTENSIONS:
        return "application/octet-stream"
    return mimetypes.guess_type(name)[0] or "application/octet-stream"

CREATE_TABLE = """
CREATE TABLE IF NOT EXISTS shared_invoice (
  id CHAR(32) PRIMARY KEY,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(64) NOT NULL UNIQUE,
  mime_type VARCHAR(127) NOT NULL,
  invoice_date DATE NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  seller VARCHAR(120) NOT NULL,
  buyer VARCHAR(120) NOT NULL DEFAULT '',
  goods VARCHAR(160) NOT NULL DEFAULT '',
  category VARCHAR(80) NOT NULL,
  uploaded_by VARCHAR(50) NOT NULL,
  uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_shared_invoice_uploaded_at (uploaded_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
"""

CREATE_USER_INVOICE_TABLE = """
CREATE TABLE IF NOT EXISTS user_invoice (
  id CHAR(32) PRIMARY KEY,
  owner_user_id INT NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(64) NOT NULL UNIQUE,
  mime_type VARCHAR(127) NOT NULL,
  file_size_bytes BIGINT NOT NULL,
  invoice_date DATE NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  seller VARCHAR(120) NOT NULL,
  buyer VARCHAR(120) NOT NULL DEFAULT '',
  goods VARCHAR(160) NOT NULL DEFAULT '',
  category VARCHAR(80) NOT NULL DEFAULT '其他',
  uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_invoice_owner_uploaded (owner_user_id, uploaded_at),
  CONSTRAINT fk_user_invoice_owner FOREIGN KEY (owner_user_id)
    REFERENCES login_user(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
"""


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


@bp.cli.command("init-library")
def init_library():
    """Explicitly install the invoice library on a new or legacy database."""
    _query(CREATE_USER_INVOICE_TABLE)
    migrations = Path(__file__).resolve().parents[1] / "migrations"
    migration = migrations / "001_invoice_library.sql"
    # MySQL 8 applies the entire column migration in one atomic ALTER.
    if not _query("SHOW COLUMNS FROM user_invoice LIKE 'deleted_at'"):
        for statement in migration.read_text(encoding="utf-8").split(";"):
            if statement.strip():
                _query(statement.strip())
    _query(CREATE_TABLE)
    # MySQL commits each DDL statement separately. Resume a partial upgrade safely.
    sql = (migrations / "002_invoice_sharing.sql").read_text(encoding="utf-8")
    personal, shared, backfill, finalize, recipients = [s.strip() for s in sql.split(";") if s.strip()]
    if not _query("SHOW COLUMNS FROM user_invoice LIKE 'source_share_id'"):
        _query(personal)
    if not _query("SHOW COLUMNS FROM shared_invoice LIKE 'owner_user_id'"):
        _query(shared)
    if _query("SHOW COLUMNS FROM shared_invoice LIKE 'scope'")[0]["Null"] == "YES":
        _query(backfill)
        _query(finalize)
    _query(recipients)
    _query((migrations / "003_invoice_category.sql").read_text(encoding="utf-8").strip().rstrip(";"))
    print("个人发票库、共享与分类表结构已就绪")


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


def _serialize(row):
    invoice_date = row["invoice_date"]
    uploaded_at = row.get("uploaded_at")
    return {
        "id": row["id"],
        "name": row["original_name"],
        "file_url": url_for("shared_invoices.invoice_file", invoice_id=row["id"]),
        "date": invoice_date.isoformat() if hasattr(invoice_date, "isoformat") else str(invoice_date),
        "amount": float(row["amount"]),
        "seller": row["seller"],
        "buyer": row["buyer"],
        "goods": row["goods"],
        "category": row["category"],
        "invoice_number": row.get("invoice_number", ""),
        "scope": row["scope"],
        "is_mine": bool(row["is_mine"]),
        "saved": bool(row.get("saved")),
        "recipients": row.get("recipients", []),
        "uploaded_by": row["uploaded_by"],
        "uploaded_at": uploaded_at.isoformat(sep=" ", timespec="minutes")
        if isinstance(uploaded_at, datetime)
        else str(uploaded_at or ""),
        "mime_type": row["mime_type"],
    }


def _serialize_user_invoice(row):
    invoice_date = row["invoice_date"]
    uploaded_at = row.get("uploaded_at")
    return {
        "id": row["id"],
        "name": row["original_name"],
        "file_url": url_for("shared_invoices.user_invoice_file", invoice_id=row["id"]),
        "date": invoice_date.isoformat() if hasattr(invoice_date, "isoformat") else str(invoice_date),
        "amount": float(row["amount"]),
        "mime_type": row["mime_type"],
        "file_size_bytes": int(row["file_size_bytes"]),
        "uploaded_at": uploaded_at.isoformat(sep=" ", timespec="seconds")
        if isinstance(uploaded_at, datetime)
        else str(uploaded_at or ""),
        "deleted_at": row["deleted_at"].isoformat(sep=" ", timespec="seconds")
        if isinstance(row.get("deleted_at"), datetime) else (str(row["deleted_at"]) if row.get("deleted_at") else None),
        **extra_fields(row),
        "source_shared_by": row.get("source_shared_by"),
        "is_shared": bool(row.get("is_shared", False)),
    }


@bp.post("/api/invoices/recognize")
@_login_required
def recognize_invoice():
    invoice_file = request.files.get("file")
    if not invoice_file or not invoice_file.filename:
        return jsonify({"error": "请选择发票文件"}), 400

    original_name = invoice_file.filename.replace("\\", "/").rsplit("/", 1)[-1].strip()
    extension = Path(original_name).suffix.lower()
    if extension not in DOCUMENT_EXTENSIONS:
        return jsonify({"error": "支持 PDF、OFD、XML、PNG、JPG、TIFF、WEBP 和 BMP"}), 400

    content = invoice_file.read(MAX_FILE_SIZE + 1)
    if not content:
        return jsonify({"error": "文件内容为空"}), 400
    if len(content) > MAX_FILE_SIZE:
        return jsonify({"error": "单个文件不能超过 10 MB"}), 413

    try:
        result = _recognize_file(content, extension)
    except (OSError, ValueError) as error:
        return jsonify({"error": f"无法读取或识别发票文件：{error}"}), 422
    except Exception:
        current_app.logger.exception("Could not recognize invoice file")
        return jsonify({"error": "OCR 服务暂时无法识别，请稍后重试"}), 503

    return jsonify(result)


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


@bp.get("/api/user/categories")
@_personal
def list_categories(owner):
    _ensure_category_table()
    return jsonify(categories=settings.categories(_query, owner))


@bp.post("/api/user/categories")
@bp.patch("/api/user/categories/<category_id>")
@bp.delete("/api/user/categories/<category_id>")
@_personal
def manage_category(owner, category_id=None):
    _ensure_category_table()
    deleting = request.method == "DELETE"
    try:
        category = settings.save_category(owner, category_id, None if deleting else _body(), deleting)
    except IntegrityError as error:
        if error.args[0] != 1062:
            raise
        abort(409, "已有同名分类")
    if deleting:
        return jsonify(deleted=True)
    return jsonify(category=category), 201 if category_id is None else 200


@bp.post("/api/user/invoices/deduplicate")
@_personal
def deduplicate_invoices(owner):
    return jsonify(removed=settings.remove_duplicates(owner))


@bp.post("/api/user/invoices")
@_personal
def save_user_invoice(owner):
    name, extension, content = _upload(DOCUMENT_EXTENSIONS)
    fields = invoice_fields(request.form)
    invoice_id = uuid.uuid4().hex
    row = {
        "id": invoice_id, "owner_user_id": owner, "original_name": name,
        "stored_name": invoice_id + extension, "mime_type": _invoice_mime(name),
        "file_size_bytes": len(content), **fields,
    }
    path = Path(current_app.config["INVOICE_UPLOAD_FOLDER"]) / row["stored_name"]
    try:
        path.write_bytes(content)
        # All column names come from the fixed invoice_fields allowlist.
        result = _query(
            f"INSERT INTO user_invoice ({', '.join(row)}) VALUES ({', '.join(['%s'] * len(row))})",
            tuple(row.values()),
        )
        if result != 1:
            raise RuntimeError("Could not save personal invoice")
    except Exception:
        path.unlink(missing_ok=True)
        raise
    return jsonify(invoice=_serialize_user_invoice(_invoice(owner, invoice_id))), 201


@bp.get("/api/user/invoices")
@_personal
def list_user_invoices(owner):
    rows = _query(*list_query(owner, request.args))
    payload = {"invoices": [_serialize_user_invoice(row) for row in rows]}
    if request.args.get("context") == "1":
        payload["folders"] = _query(
            "SELECT id, name, icon FROM invoice_folder WHERE owner_user_id = %s ORDER BY name", (owner,)
        )
        deleted = _query(*list_query(owner, {}, deleted=True))
        payload["trash"] = [_serialize_user_invoice(row) for row in deleted]
    return jsonify(payload)


def _attachments(invoice_id):
    rows = _query(
        "SELECT id, original_name FROM invoice_attachment WHERE invoice_id = %s ORDER BY uploaded_at, id",
        (invoice_id,),
    )
    return [
        {"id": row["id"], "name": row["original_name"],
         "url": url_for("shared_invoices.attachment_file", invoice_id=invoice_id, attachment_id=row["id"])}
        for row in rows
    ]


@lru_cache(maxsize=32)
def _stored_ocr(path, modified_ns, size):
    """Cache only parsed fields. A replacement file has a different cache key."""
    if not 0 < size <= MAX_FILE_SIZE:
        raise ValueError("原图大小不支持识别")
    with path.open("rb") as stream:
        content = stream.read(MAX_FILE_SIZE + 1)
    if len(content) > MAX_FILE_SIZE:
        raise ValueError("原件大小不支持识别")
    return _recognize_file(content, path.suffix.lower())["fields"]


def _detail_fields(row):
    """Fill only missing fields on the response copy, never on the database row."""
    keys = ("buyer", "goods", "category", "invoice_number", "invoice_type", "title",
            "seller_tax_id", "issuer", "pre_tax_amount", "tax_amount", "items")
    missing = [key for key in keys if row.get(key) in (None, "")]
    # Older clients sent just the six basic fields, with an empty item list.
    if row.get("items") in ("[]", []) and {"invoice_number", "title", "invoice_type"} <= set(missing):
        missing.append("items")
    if not missing:
        return row, []
    root = Path(current_app.config["INVOICE_UPLOAD_FOLDER"]).resolve()
    try:
        path = (root / row["stored_name"]).resolve()
        if path.parent != root or path.suffix.lower() not in DOCUMENT_EXTENSIONS:
            return row, []
        stat = path.stat()
        recognized = _stored_ocr(path, stat.st_mtime_ns, stat.st_size)
    except Exception:
        # The saved data and attachments must still open if OCR is unavailable.
        current_app.logger.warning("Cannot preview OCR for invoice %s", row["id"], exc_info=True)
        return row, []

    additions = {}
    for key in missing:
        value = recognized.get(key)
        if value in (None, "", []):
            continue
        try:
            additions.update(invoice_fields({key: value}, partial=True))
        except ValueError:
            continue
    return {**row, **additions}, list(additions)


def _detail_payload(owner, invoice_id):
    row, preview = _detail_fields(_invoice(owner, invoice_id))
    return {**_serialize_user_invoice(row), "ocr_preview_fields": preview}


@bp.get("/api/user/invoices/<invoice_id>")
@_personal
def invoice_detail(owner, invoice_id):
    invoice = _detail_payload(owner, invoice_id)
    return jsonify(invoice=invoice, attachments=_attachments(invoice_id))


@bp.patch("/api/user/invoices/<invoice_id>")
@_personal
def update_invoice(owner, invoice_id):
    fields = invoice_fields(_body(), partial=True)
    _invoice(owner, invoice_id)
    # Personal changes stay private. A shared invoice is a snapshot at sharing time.
    _query("UPDATE user_invoice SET " + ", ".join(f"{key} = %s" for key in fields)
           + " WHERE id = %s AND owner_user_id = %s AND deleted_at IS NULL",
           (*fields.values(), invoice_id, owner))
    return jsonify(invoice=_detail_payload(owner, invoice_id))


@bp.post("/api/user/invoices/<invoice_id>/verify")
@_personal
def verify_invoice(owner, invoice_id):
    row, _ = _detail_fields(_invoice(owner, invoice_id))
    duplicate = row["invoice_number"] and _query(
        "SELECT id FROM user_invoice WHERE owner_user_id = %s AND invoice_number = %s "
        "AND id <> %s AND deleted_at IS NULL LIMIT 1", (owner, row["invoice_number"], invoice_id)
    )
    return jsonify(mode="local", issues=local_checks(row, duplicate))


@bp.delete("/api/user/invoices/<invoice_id>")
@_personal
def delete_invoice(owner, invoice_id):
    if _invoice(owner, invoice_id)["claim_id"]:
        abort(409, "发票已关联报销单，无法删除")
    if not _query("UPDATE user_invoice SET deleted_at = NOW() WHERE id = %s AND owner_user_id = %s "
                  "AND deleted_at IS NULL AND claim_id IS NULL", (invoice_id, owner)):
        abort(409, "发票状态已更改，请刷新列表")
    return jsonify(deleted=True)


@bp.post("/api/user/invoices/<invoice_id>/restore")
@_personal
def restore_invoice(owner, invoice_id):
    if not _query("UPDATE user_invoice SET deleted_at = NULL WHERE id = %s AND owner_user_id = %s "
                  "AND deleted_at IS NOT NULL", (invoice_id, owner)):
        abort(404, "回收站中没有这张发票")
    return jsonify(restored=True)


@bp.post("/api/user/invoices/restore")
@_personal
def batch_restore_invoices(owner):
    ids = _batch_ids(_body())
    if len(ids) > 200:
        abort(400, "一次最多恢复 200 张发票")
    placeholders = ", ".join(["%s"] * len(ids))
    with transaction() as cursor:
        cursor.execute(
            "SELECT id FROM user_invoice WHERE owner_user_id = %s AND deleted_at IS NOT NULL "
            f"AND id IN ({placeholders}) FOR UPDATE", (owner, *ids),
        )
        rows = cursor.fetchall()
        if len(rows) != len(ids):
            abort(404, "回收站中部分发票不存在，请刷新后重试")
        cursor.execute(
            "UPDATE user_invoice SET deleted_at = NULL WHERE owner_user_id = %s "
            f"AND deleted_at IS NOT NULL AND id IN ({placeholders})", (owner, *ids),
        )
    return jsonify(restored=len(ids), ids=ids)


def _purge_deleted_invoices(owner, ids=None):
    """删除回收站中的发票记录及其独占文件，返回删除条数。

    shared_invoice 快照与个人票夹共用物理原件：只要还有共享记录引用同一
    stored_name，就保留原件，只删除个人记录。附件只属于该个人发票，一并清理。
    """
    with transaction() as cursor:
        where = "owner_user_id = %s AND deleted_at IS NOT NULL"
        params = [owner]
        if ids is not None:
            placeholders = ", ".join(["%s"] * len(ids))
            where += f" AND id IN ({placeholders})"
            params.extend(ids)
        cursor.execute("SELECT id, stored_name FROM user_invoice WHERE " + where + " FOR UPDATE", tuple(params))
        rows = cursor.fetchall()
        if ids is not None and len(rows) != len(ids):
            abort(404, "回收站中部分发票不存在，请刷新后重试")
        if not rows:
            return 0
        invoice_ids = [row["id"] for row in rows]
        id_placeholders = ", ".join(["%s"] * len(invoice_ids))
        cursor.execute(f"SELECT stored_name FROM invoice_attachment WHERE invoice_id IN ({id_placeholders})",
                       tuple(invoice_ids))
        attachment_names = [row["stored_name"] for row in cursor.fetchall()]
        stored_names = sorted({row["stored_name"] for row in rows})
        name_placeholders = ", ".join(["%s"] * len(stored_names))
        cursor.execute(f"SELECT DISTINCT stored_name FROM shared_invoice WHERE stored_name IN ({name_placeholders})",
                       tuple(stored_names))
        shared_names = {row["stored_name"] for row in cursor.fetchall()}
        cursor.execute("DELETE FROM user_invoice WHERE " + where, tuple(params))

    root = Path(current_app.config["INVOICE_UPLOAD_FOLDER"]).resolve()
    for stored_name in stored_names:
        if stored_name in shared_names:
            continue
        target = (root / stored_name).resolve()
        if target.parent == root:
            target.unlink(missing_ok=True)
    attachment_root = (root / "attachments").resolve()
    for stored_name in attachment_names:
        target = (attachment_root / stored_name).resolve()
        if target.parent == attachment_root:
            target.unlink(missing_ok=True)
    return len(rows)


@bp.post("/api/user/invoices/purge")
@_personal
def purge_user_invoices(owner):
    ids = _batch_ids(_body())
    if len(ids) > 200:
        abort(400, "一次最多彻底删除 200 张发票")
    purged = _purge_deleted_invoices(owner, ids)
    return jsonify(purged=purged, ids=ids)


@bp.post("/api/user/invoices/trash/empty")
@_personal
def empty_trash(owner):
    purged = _purge_deleted_invoices(owner)
    return jsonify(purged=purged)


@bp.post("/api/user/invoices/<invoice_id>/attachments")
@_personal
def add_attachment(owner, invoice_id):
    _invoice(owner, invoice_id)
    name, ext, content = _upload(IMAGE_EXTENSIONS | {".pdf"})
    attachment_id = uuid.uuid4().hex
    folder = Path(current_app.config["INVOICE_UPLOAD_FOLDER"]) / "attachments"
    folder.mkdir(exist_ok=True)
    path = folder / (attachment_id + ext)
    try:
        path.write_bytes(content)
        if not _query(
            "INSERT INTO invoice_attachment (id, invoice_id, original_name, stored_name) "
            "SELECT %s, id, %s, %s FROM user_invoice WHERE id = %s AND owner_user_id = %s AND deleted_at IS NULL",
            (attachment_id, name, path.name, invoice_id, owner),
        ):
            abort(404, "未找到个人发票")
    except Exception:
        path.unlink(missing_ok=True)
        raise
    return jsonify(attachments=_attachments(invoice_id)), 201


@bp.get("/api/user/invoices/<invoice_id>/attachments/<attachment_id>")
@_personal
def attachment_file(owner, invoice_id, attachment_id):
    _invoice(owner, invoice_id)
    rows = _query("SELECT stored_name, original_name FROM invoice_attachment WHERE id = %s AND invoice_id = %s",
                  (attachment_id, invoice_id))
    if not rows:
        abort(404, "未找到附件")
    return send_from_directory(
        Path(current_app.config["INVOICE_UPLOAD_FOLDER"]) / "attachments", rows[0]["stored_name"],
        download_name=rows[0]["original_name"], as_attachment=True, max_age=0,
    )


@bp.route("/api/user/folders", methods=["POST"])
@bp.route("/api/user/folders/<folder_id>", methods=["PATCH", "DELETE"])
@_personal
def manage_folder(owner, folder_id=None):
    if folder_id and not _query("SELECT id FROM invoice_folder WHERE id = %s AND owner_user_id = %s",
                                (folder_id, owner)):
        abort(404, "文件夹不存在")
    if request.method == "DELETE":
        _query("DELETE FROM invoice_folder WHERE id = %s AND owner_user_id = %s", (folder_id, owner))
        return jsonify(deleted=True)
    data = _body()
    name = clean_text(data.get("name", ""), 60)
    icon = clean_text(data.get("icon", "folder"), 32)
    if not name:
        abort(400, "请输入文件夹名称")
    if _query("SELECT id FROM invoice_folder WHERE owner_user_id = %s AND name = %s AND id <> %s",
              (owner, name, folder_id or "")):
        abort(409, "已有同名文件夹")
    if folder_id:
        _query("UPDATE invoice_folder SET name = %s, icon = %s WHERE id = %s AND owner_user_id = %s",
               (name, icon, folder_id, owner))
    else:
        folder_id = uuid.uuid4().hex
        _query("INSERT INTO invoice_folder (id, owner_user_id, name, icon) VALUES (%s, %s, %s, %s)",
               (folder_id, owner, name, icon))
    return jsonify(folder={"id": folder_id, "name": name, "icon": icon})


def _batch_ids(data):
    ids = data.get("ids")
    if not isinstance(ids, list) or not ids or not all(isinstance(i, str) and len(i) == 32 for i in ids):
        abort(400, "请选择要操作的发票")
    return sorted(set(ids))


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


@bp.post("/api/user/invoices/export")
@_personal
def export_user_invoices(owner):
    rows = _selected_rows(owner, _body())
    content = batch.export_excel(rows)
    return send_file(
        BytesIO(content),
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        as_attachment=True,
        download_name=f"发票导出_{datetime.now():%Y%m%d_%H%M}.xlsx",
    )


@bp.post("/api/user/invoices/merge")
@_personal
def merge_user_invoices(owner):
    rows = _selected_rows(owner, _body(), limit=50)
    try:
        content = batch.merge_invoices(rows, current_app.config["INVOICE_UPLOAD_FOLDER"])
    except FileNotFoundError as error:
        abort(404, f"找不到“{error.args[0]}”的发票原件")
    except ValueError as error:
        abort(400, str(error))
    except RuntimeError as error:
        abort(503, str(error))
    return send_file(
        BytesIO(content),
        mimetype="application/pdf",
        as_attachment=True,
        download_name=f"合并发票_{datetime.now():%Y%m%d_%H%M}.pdf",
    )


@bp.post("/api/user/invoices/rename")
@_personal
def rename_user_invoices(owner):
    data = _body()
    rows = _selected_rows(owner, data)
    try:
        renamed = batch.renamed_names(rows, data.get("template"))
    except ValueError as error:
        abort(400, str(error))
    with transaction() as cursor:
        for item in renamed:
            cursor.execute(
                "UPDATE user_invoice SET original_name = %s WHERE id = %s "
                "AND owner_user_id = %s AND deleted_at IS NULL",
                (item["name"], item["id"], owner),
            )
    return jsonify(updated=len(renamed), renamed=renamed)


@bp.post("/api/user/invoices/category")
@_personal
def batch_update_category(owner):
    data = _body()
    rows = _selected_rows(owner, data)
    category = clean_text(data.get("category", ""), 80)
    if not category:
        abort(400, "请选择分类")
    placeholders = ", ".join(["%s"] * len(rows))
    with transaction() as cursor:
        cursor.execute(
            "UPDATE user_invoice SET category = %s WHERE owner_user_id = %s AND deleted_at IS NULL "
            f"AND id IN ({placeholders})", (category, owner, *(row["id"] for row in rows)),
        )
    return jsonify(updated=len(rows))


@bp.post("/api/user/invoices/delete")
@_personal
def batch_delete_invoices(owner):
    rows = _selected_rows(owner, _body())
    if any(row.get("claim_id") for row in rows):
        abort(409, "已关联报销单的发票不能删除，请先解除关联")
    placeholders = ", ".join(["%s"] * len(rows))
    with transaction() as cursor:
        cursor.execute(
            "UPDATE user_invoice SET deleted_at = NOW() WHERE owner_user_id = %s AND deleted_at IS NULL "
            f"AND claim_id IS NULL AND id IN ({placeholders})",
            (owner, *(row["id"] for row in rows)),
        )
        if cursor.rowcount != len(rows):
            abort(409, "发票状态已更改，请刷新列表")
    return jsonify(deleted=len(rows))


@bp.post("/api/user/invoices/move")
@bp.post("/api/user/claims")
@_personal
def organize_invoices(owner):
    data = _body()
    ids = _batch_ids(data)
    create_claim = request.path.endswith("/claims")
    where = ("owner_user_id = %s AND deleted_at IS NULL AND id IN ("
             + ", ".join(["%s"] * len(ids)) + ")")
    with transaction() as cursor:
        cursor.execute("SELECT id, claim_id FROM user_invoice WHERE " + where + " FOR UPDATE", (owner, *ids))
        rows = cursor.fetchall()
        if len(rows) != len(ids):
            abort(404, "未找到所选发票")
        if any(row["claim_id"] for row in rows):
            abort(409, "已关联的发票不能重复报销或移动")
        if create_claim:
            name = clean_text(data.get("name", ""), 100)
            if not name:
                abort(400, "请填写报销单名称")
            target = uuid.uuid4().hex
            cursor.execute("INSERT INTO invoice_claim (id, owner_user_id, name) VALUES (%s, %s, %s)",
                           (target, owner, name))
            field = "claim_id"
        else:
            target = clean_text(data.get("folder_id"), 32) or None
            if target:
                cursor.execute("SELECT id FROM invoice_folder WHERE id = %s AND owner_user_id = %s FOR UPDATE",
                               (target, owner))
                if not cursor.fetchone():
                    abort(404, "文件夹不存在")
            field = "folder_id"
        try:
            cursor.execute(f"UPDATE user_invoice SET {field} = %s WHERE " + where, (target, owner, *ids))
        except IntegrityError as error:
            if error.args[0] == 1062 and "uq_claimed_origin" in str(error):
                abort(409, "所选发票或同一来源的共享副本已关联报销单，不能重复报销")
            raise
    return jsonify(updated=len(ids))


@bp.get("/api/user/invoices/<invoice_id>/file")
@_login_required
def user_invoice_file(invoice_id):
    try:
        owner_user_id = _current_user_id()
        _ensure_user_invoice_table()
        rows = _query(
            "SELECT stored_name, original_name, mime_type FROM user_invoice "
            "WHERE id = %s AND owner_user_id = %s AND deleted_at IS NULL",
            (invoice_id, owner_user_id),
        )
        if not isinstance(rows, list):
            raise RuntimeError("Could not find personal invoice file")
    except Exception:
        current_app.logger.exception("Could not load personal invoice file")
        return jsonify({"error": "发票文件暂时无法读取"}), 503
    if not rows:
        return jsonify({"error": "没有找到这张个人发票"}), 404

    invoice = rows[0]
    return send_from_directory(
        current_app.config["INVOICE_UPLOAD_FOLDER"],
        invoice["stored_name"],
        mimetype=invoice["mime_type"],
        as_attachment=(request.args.get("preview") != "1"
                       or Path(invoice["stored_name"]).suffix.lower() in DOWNLOAD_ONLY_EXTENSIONS),
        download_name=invoice["original_name"],
        max_age=0,
    )


@bp.get("/api/invoices/recipients")
@_personal
def find_recipients(owner):
    q = clean_text(request.args.get("q", ""), 50)
    if not q:
        return jsonify(users=[])
    users = _query(
        "SELECT id, username FROM login_user WHERE id <> %s AND LOCATE(%s, username) > 0 "
        "ORDER BY (username = %s) DESC, username LIMIT 20", (owner, q, q)
    )
    return jsonify(users=users)


@bp.post("/api/user/invoices/share")
@bp.post("/api/user/invoices/<invoice_id>/share")
@_personal
def share_user_invoice(owner, invoice_id=None):
    data = _body()
    ids = [invoice_id] if invoice_id else _batch_ids(data)
    sharing.share_personal(owner, ids, data)
    return jsonify(invoice_id=ids[0], ids=ids, is_shared=True, already_shared=False)


@bp.get("/api/invoices")
@_personal
def list_invoices(owner):
    rows = _query(*sharing.listing(owner, request.args))
    mine = {row["id"]: row for row in rows if row["is_mine"] and row["scope"] == "selected"}
    if mine:
        recipients = _query(
            "SELECT r.invoice_id, u.username FROM shared_invoice_recipient r "
            "JOIN shared_invoice s ON s.id = r.invoice_id JOIN login_user u ON u.id = r.user_id "
            "WHERE s.owner_user_id = %s ORDER BY u.username", (owner,)
        )
        for recipient in recipients:
            if recipient["invoice_id"] in mine:
                mine[recipient["invoice_id"]].setdefault("recipients", []).append(recipient["username"])
    return jsonify(invoices=[_serialize(row) for row in rows])


@bp.post("/api/invoices")
@_personal
def upload_invoice(owner):
    name, extension, content = _upload(DOCUMENT_EXTENSIONS)
    fields = invoice_fields(request.form)
    invoice_id = uuid.uuid4().hex
    row = {
        "id": invoice_id, "original_name": name, "stored_name": invoice_id + extension,
        "mime_type": _invoice_mime(name),
        "uploaded_by": session["username"], "uploaded_at": datetime.now(), "is_mine": True,
        **fields,
    }
    path = Path(current_app.config["INVOICE_UPLOAD_FOLDER"]) / row["stored_name"]
    data = {"scope": request.form.get("scope"),
            "recipient_ids": [int(i) for i in request.form.getlist("recipient_ids")]}
    try:
        with transaction() as cursor:
            scope, recipients = sharing.audience(cursor, owner, data)
            row["scope"] = scope
            path.write_bytes(content)
            sharing.publish(cursor, owner, row, scope, recipients)
    except Exception:
        path.unlink(missing_ok=True)
        raise
    return jsonify(invoice=_serialize(row)), 201


@bp.get("/api/invoices/<invoice_id>/file")
@_personal
def invoice_file(owner, invoice_id):
    rows = _query("SELECT s.stored_name, s.original_name, s.mime_type FROM shared_invoice s "
                  "WHERE s.id = %s AND " + sharing.VISIBLE, (invoice_id, owner, owner))
    if not rows:
        abort(404, "共享已取消或你无权访问这张发票")
    row = rows[0]
    response = send_from_directory(
        current_app.config["INVOICE_UPLOAD_FOLDER"], row["stored_name"], mimetype=row["mime_type"],
        as_attachment=request.args.get("download") == "1" or row["mime_type"] == "application/octet-stream",
        download_name=row["original_name"], max_age=0,
    )
    response.cache_control.no_store = True
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@bp.post("/api/invoices/archive")
@_personal
def download_invoices(owner):
    ids = _batch_ids(_body())
    if len(ids) > 50:
        abort(400, "一次最多下载 50 张发票")
    rows = _query(
        "SELECT s.stored_name, s.original_name FROM shared_invoice s WHERE " + sharing.VISIBLE +
        " AND s.id IN (" + ",".join(["%s"] * len(ids)) + ") ORDER BY s.uploaded_at DESC, s.id DESC",
        (owner, owner, *ids),
    )
    if len(rows) != len(ids):
        abort(404, "部分发票已取消共享或无法访问，请刷新列表")
    return sharing.archive(rows)


@bp.post("/api/invoices/<invoice_id>/save")
@_personal
def save_shared_invoice(owner, invoice_id):
    return jsonify(invoice_id=sharing.save_copy(owner, invoice_id)), 201


@bp.delete("/api/invoices/<invoice_id>")
@_personal
def revoke_invoice(owner, invoice_id):
    if not _query("DELETE FROM shared_invoice WHERE id = %s AND owner_user_id = %s", (invoice_id, owner)):
        abort(404, "未找到你共享的这张发票")
    return jsonify(revoked=True)
