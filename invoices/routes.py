from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from functools import wraps
import mimetypes
from pathlib import Path
import uuid

from flask import Blueprint, current_app, g, jsonify, request, send_from_directory, session, url_for

from app.common.database import con_my_sql
from app.invoices.ocr import recognize_invoice_fields


bp = Blueprint("shared_invoices", __name__)
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".pdf", ".ofd"}
MAX_FILE_SIZE = 12 * 1024 * 1024
OCR_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}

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
  owner_user_id BIGINT UNSIGNED NOT NULL,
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
    REFERENCES `user`(user_id) ON DELETE RESTRICT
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
    _query(CREATE_TABLE)
    current_app.extensions["shared_invoice_table_ready"] = True


def _ensure_user_invoice_table():
    if current_app.extensions.get("user_invoice_table_ready"):
        return
    _query(CREATE_USER_INVOICE_TABLE)
    current_app.extensions["user_invoice_table_ready"] = True


def _current_user_id():
    if getattr(g, "current_user_id", None) is not None:
        return g.current_user_id
    user_id = session.get("user_id")
    if not isinstance(user_id, int) or user_id <= 0:
        raise LookupError("当前登录用户不存在")
    rows = _query(
        "SELECT user_id FROM `user` WHERE user_id = %s AND account_status = 'ACTIVE'",
        (user_id,),
    )
    if not isinstance(rows, list) or not rows:
        raise LookupError("当前登录用户不存在")
    g.current_user_id = int(rows[0]["user_id"])
    return g.current_user_id


def _login_required(handler):
    @wraps(handler)
    def wrapped(*args, **kwargs):
        if not isinstance(session.get("user_id"), int):
            return jsonify({"error": "请先登录后查看共享发票"}), 401
        try:
            _current_user_id()
        except LookupError:
            session.clear()
            return jsonify({"error": "登录状态已失效，请重新登录。"}), 401
        except Exception:
            current_app.logger.exception("Could not verify the current user")
            return jsonify({"error": "暂时无法确认当前用户，请稍后重试。"}), 503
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
        "seller": row["seller"],
        "buyer": row["buyer"],
        "goods": row["goods"],
        "category": row["category"],
        "mime_type": row["mime_type"],
        "file_size_bytes": int(row["file_size_bytes"]),
        "uploaded_at": uploaded_at.isoformat(sep=" ", timespec="minutes")
        if isinstance(uploaded_at, datetime)
        else str(uploaded_at or ""),
        "status": "unlinked",
        "is_shared": bool(row.get("is_shared", False)),
    }


@bp.post("/api/invoices/recognize")
@_login_required
def recognize_invoice():
    invoice_file = request.files.get("file")
    if not invoice_file or not invoice_file.filename:
        return jsonify({"error": "请选择发票图片"}), 400

    original_name = invoice_file.filename.replace("\\", "/").rsplit("/", 1)[-1].strip()
    extension = Path(original_name).suffix.lower()
    if extension not in OCR_IMAGE_EXTENSIONS:
        return jsonify({"error": "OCR 暂支持 JPG、PNG、WEBP 或 BMP 图片"}), 400

    image_bytes = invoice_file.read(MAX_FILE_SIZE + 1)
    if not image_bytes:
        return jsonify({"error": "图片内容为空"}), 400
    if len(image_bytes) > MAX_FILE_SIZE:
        return jsonify({"error": "单个文件不能超过 12 MB"}), 413

    try:
        result = recognize_invoice_fields(image_bytes)
    except (OSError, ValueError) as error:
        return jsonify({"error": f"无法读取或识别这张图片：{error}"}), 422
    except Exception:
        current_app.logger.exception("Could not recognize invoice image")
        return jsonify({"error": "OCR 服务暂时无法识别，请稍后重试"}), 503

    return jsonify(result)


@bp.post("/api/user/invoices")
@_login_required
def save_user_invoice():
    invoice_file = request.files.get("file")
    if not invoice_file or not invoice_file.filename:
        return jsonify({"error": "请选择要保存的发票图片"}), 400

    original_name = invoice_file.filename.replace("\\", "/").rsplit("/", 1)[-1].strip()[:255]
    extension = Path(original_name).suffix.lower()
    if extension not in OCR_IMAGE_EXTENSIONS:
        return jsonify({"error": "个人发票目前支持 JPG、PNG、WEBP 或 BMP 图片"}), 400

    invoice_date_value = request.form.get("invoice_date", request.form.get("date", "")).strip()
    try:
        invoice_date = date.fromisoformat(invoice_date_value)
        amount = Decimal(request.form.get("amount", "").strip())
    except (ValueError, InvalidOperation):
        return jsonify({"error": "请填写有效的开票日期和金额"}), 400

    seller = request.form.get("seller", "").strip()
    buyer = request.form.get("buyer", "").strip()
    goods = request.form.get("goods", "").strip()
    category = request.form.get("category", "其他").strip() or "其他"
    if not seller or not amount.is_finite() or amount <= 0 or amount > Decimal("999999999.99"):
        return jsonify({"error": "请检查销售方和发票金额"}), 400
    if len(seller) > 120 or len(buyer) > 120 or len(goods) > 160 or len(category) > 80:
        return jsonify({"error": "发票信息超出允许长度"}), 400

    file_bytes = invoice_file.read(MAX_FILE_SIZE + 1)
    file_size = len(file_bytes)
    if file_size == 0:
        return jsonify({"error": "图片内容为空"}), 400
    if file_size > MAX_FILE_SIZE:
        return jsonify({"error": "单个文件不能超过 12 MB"}), 413

    try:
        owner_user_id = _current_user_id()
    except LookupError as error:
        return jsonify({"error": str(error)}), 401
    except Exception:
        current_app.logger.exception("Could not find current invoice owner")
        return jsonify({"error": "无法确认当前用户，请稍后重试"}), 503

    invoice_id = uuid.uuid4().hex
    stored_name = f"{invoice_id}{extension}"
    mime_type = mimetypes.guess_type(original_name)[0] or invoice_file.mimetype or "application/octet-stream"
    upload_folder = Path(current_app.config["INVOICE_UPLOAD_FOLDER"])
    upload_folder.mkdir(parents=True, exist_ok=True)
    saved_path = upload_folder / stored_name

    try:
        _ensure_user_invoice_table()
        saved_path.write_bytes(file_bytes)
        result = _query(
            "INSERT INTO user_invoice "
            "(id, owner_user_id, original_name, stored_name, mime_type, file_size_bytes, "
            "invoice_date, amount, seller, buyer, goods, category) "
            "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
            (
                invoice_id,
                owner_user_id,
                original_name,
                stored_name,
                mime_type,
                file_size,
                invoice_date,
                amount,
                seller,
                buyer,
                goods,
                category,
            ),
        )
        if result != 1:
            raise RuntimeError("Could not save personal invoice")

        row = {
            "id": invoice_id,
            "original_name": original_name,
            "mime_type": mime_type,
            "file_size_bytes": file_size,
            "invoice_date": invoice_date,
            "amount": amount,
            "seller": seller,
            "buyer": buyer,
            "goods": goods,
            "category": category,
            "uploaded_at": datetime.now(),
        }
        return jsonify({"invoice": _serialize_user_invoice(row)}), 201
    except Exception:
        saved_path.unlink(missing_ok=True)
        current_app.logger.exception("Could not save personal invoice")
        return jsonify({"error": "发票未能保存，请稍后重试"}), 503


@bp.get("/api/user/invoices")
@_login_required
def list_user_invoices():
    try:
        owner_user_id = _current_user_id()
        _ensure_user_invoice_table()
        _ensure_table()
        rows = _query(
            "SELECT user_invoice.id, user_invoice.original_name, user_invoice.mime_type, "
            "user_invoice.file_size_bytes, user_invoice.invoice_date, user_invoice.amount, "
            "user_invoice.seller, user_invoice.buyer, user_invoice.goods, user_invoice.category, "
            "user_invoice.uploaded_at, shared_invoice.id IS NOT NULL AS is_shared "
            "FROM user_invoice LEFT JOIN shared_invoice ON shared_invoice.id = user_invoice.id "
            "WHERE user_invoice.owner_user_id = %s "
            "ORDER BY user_invoice.uploaded_at DESC, user_invoice.id DESC",
            (owner_user_id,),
        )
        if not isinstance(rows, list):
            raise RuntimeError("Could not read personal invoices")
        return jsonify({"invoices": [_serialize_user_invoice(row) for row in rows]})
    except Exception:
        current_app.logger.exception("Could not list personal invoices")
        return jsonify({"error": "个人发票暂时无法加载，请稍后重试"}), 503


@bp.post("/api/user/invoices/<invoice_id>/share")
@_login_required
def share_user_invoice(invoice_id):
    try:
        owner_user_id = _current_user_id()
        _ensure_user_invoice_table()
        rows = _query(
            "SELECT id, original_name, stored_name, mime_type, invoice_date, amount, "
            "seller, buyer, goods, category FROM user_invoice "
            "WHERE id = %s AND owner_user_id = %s",
            (invoice_id, owner_user_id),
        )
        if not isinstance(rows, list):
            raise RuntimeError("Could not find personal invoice")
    except Exception:
        current_app.logger.exception("Could not load personal invoice to share")
        return jsonify({"error": "暂时无法读取这张发票"}), 503
    if not rows:
        return jsonify({"error": "没有找到你自己的这张发票"}), 404

    try:
        _ensure_table()
        existing = _query(
            "SELECT id FROM shared_invoice WHERE id = %s",
            (invoice_id,),
        )
        if not isinstance(existing, list):
            raise RuntimeError("Could not check shared invoice")
        if existing:
            return jsonify({"invoice_id": invoice_id, "is_shared": True, "already_shared": True})

        invoice = rows[0]
        result = _query(
            "INSERT INTO shared_invoice "
            "(id, original_name, stored_name, mime_type, invoice_date, amount, seller, buyer, goods, category, uploaded_by) "
            "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
            (
                invoice["id"],
                invoice["original_name"],
                invoice["stored_name"],
                invoice["mime_type"],
                invoice["invoice_date"],
                invoice["amount"],
                invoice["seller"],
                invoice["buyer"],
                invoice["goods"],
                invoice["category"],
                session["username"],
            ),
        )
        if result != 1:
            raise RuntimeError("Could not share personal invoice")
        return jsonify({"invoice_id": invoice_id, "is_shared": True, "already_shared": False})
    except Exception:
        current_app.logger.exception("Could not share personal invoice")
        return jsonify({"error": "发票暂时无法分享到共享空间"}), 503


@bp.get("/api/user/invoices/<invoice_id>/file")
@_login_required
def user_invoice_file(invoice_id):
    try:
        owner_user_id = _current_user_id()
        _ensure_user_invoice_table()
        rows = _query(
            "SELECT stored_name, original_name, mime_type FROM user_invoice "
            "WHERE id = %s AND owner_user_id = %s",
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
        as_attachment=True,
        download_name=invoice["original_name"],
        max_age=0,
    )


@bp.get("/api/invoices")
@_login_required
def list_invoices():
    try:
        _ensure_table()
        rows = _query(
            "SELECT id, original_name, mime_type, invoice_date, amount, seller, buyer, "
            "goods, category, uploaded_by, uploaded_at FROM shared_invoice "
            "ORDER BY uploaded_at DESC, id DESC"
        )
        if not isinstance(rows, list):
            raise RuntimeError("Could not read shared invoices")
        return jsonify({"invoices": [_serialize(row) for row in rows]})
    except Exception:
        current_app.logger.exception("Could not list shared invoices")
        return jsonify({"error": "共享发票暂时无法加载，请稍后重试"}), 503


@bp.post("/api/invoices")
@_login_required
def upload_invoice():
    invoice_file = request.files.get("file")
    if not invoice_file or not invoice_file.filename:
        return jsonify({"error": "请选择发票文件"}), 400

    original_name = invoice_file.filename.replace("\\", "/").rsplit("/", 1)[-1].strip()[:255]
    extension = Path(original_name).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        return jsonify({"error": "文件格式不支持，请上传 JPG、PNG、WEBP、BMP、PDF 或 OFD"}), 400

    try:
        invoice_date = date.fromisoformat(request.form.get("date", "").strip())
        amount = Decimal(request.form.get("amount", ""))
    except (ValueError, InvalidOperation):
        return jsonify({"error": "请填写有效的开票日期和金额"}), 400

    seller = request.form.get("seller", "").strip()
    buyer = request.form.get("buyer", "").strip()
    goods = request.form.get("goods", "").strip()
    category = request.form.get("category", "").strip()
    if (
        not seller
        or not category
        or not amount.is_finite()
        or amount <= 0
        or amount > Decimal("999999999.99")
    ):
        return jsonify({"error": "请检查销售方、分类和发票金额"}), 400
    if len(seller) > 120 or len(buyer) > 120 or len(goods) > 160 or len(category) > 80:
        return jsonify({"error": "发票信息超出允许长度"}), 400

    invoice_file.stream.seek(0, 2)
    file_size = invoice_file.stream.tell()
    invoice_file.stream.seek(0)
    if file_size == 0:
        return jsonify({"error": "发票文件内容为空"}), 400
    if file_size > MAX_FILE_SIZE:
        return jsonify({"error": "单个文件不能超过 12 MB"}), 413

    invoice_id = uuid.uuid4().hex
    stored_name = f"{invoice_id}{extension}"
    mime_type = mimetypes.guess_type(original_name)[0] or invoice_file.mimetype or "application/octet-stream"
    upload_folder = Path(current_app.config["INVOICE_UPLOAD_FOLDER"])
    upload_folder.mkdir(parents=True, exist_ok=True)
    saved_path = upload_folder / stored_name

    try:
        invoice_file.save(saved_path)
        _ensure_table()
        result = _query(
            "INSERT INTO shared_invoice "
            "(id, original_name, stored_name, mime_type, invoice_date, amount, seller, buyer, goods, category, uploaded_by) "
            "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
            (
                invoice_id,
                original_name,
                stored_name,
                mime_type,
                invoice_date,
                amount,
                seller,
                buyer,
                goods,
                category,
                session["username"],
            ),
        )
        if result != 1:
            raise RuntimeError("Could not save shared invoice")
        row = {
            "id": invoice_id,
            "original_name": original_name,
            "mime_type": mime_type,
            "invoice_date": invoice_date,
            "amount": amount,
            "seller": seller,
            "buyer": buyer,
            "goods": goods,
            "category": category,
            "uploaded_by": session["username"],
            "uploaded_at": datetime.now(),
        }
        return jsonify({"invoice": _serialize(row)}), 201
    except Exception:
        saved_path.unlink(missing_ok=True)
        current_app.logger.exception("Could not save shared invoice")
        return jsonify({"error": "发票未能保存到共享空间，请稍后重试"}), 503


@bp.get("/api/invoices/<invoice_id>/file")
@_login_required
def invoice_file(invoice_id):
    try:
        _ensure_table()
        rows = _query(
            "SELECT stored_name, original_name, mime_type FROM shared_invoice WHERE id = %s",
            (invoice_id,),
        )
        if not isinstance(rows, list):
            raise RuntimeError("Could not find shared invoice")
    except Exception:
        current_app.logger.exception("Could not load shared invoice file")
        return jsonify({"error": "发票文件暂时无法读取"}), 503
    if not rows:
        return jsonify({"error": "没有找到这张发票"}), 404
    invoice = rows[0]
    return send_from_directory(
        current_app.config["INVOICE_UPLOAD_FOLDER"],
        invoice["stored_name"],
        mimetype=invoice["mime_type"],
        as_attachment=False,
        download_name=invoice["original_name"],
        max_age=0,
    )
