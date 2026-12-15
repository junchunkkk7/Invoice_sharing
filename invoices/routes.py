from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from functools import wraps
import mimetypes
from pathlib import Path
import uuid

from flask import Blueprint, current_app, jsonify, request, send_from_directory, session, url_for

from app.common.database import con_my_sql


bp = Blueprint("shared_invoices", __name__)
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".pdf", ".ofd"}
MAX_FILE_SIZE = 12 * 1024 * 1024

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


def _query(sql, params=()):
    result = con_my_sql(sql, params)
    if isinstance(result, tuple) and result and isinstance(result[0], type):
        raise RuntimeError("Database operation failed") from result[1]
    return result


def _ensure_table():
    if current_app.extensions.get("shared_invoice_table_ready"):
        return
    _query(CREATE_TABLE)
    current_app.extensions["shared_invoice_table_ready"] = True


def _login_required(handler):
    @wraps(handler)
    def wrapped(*args, **kwargs):
        if not session.get("username"):
            return jsonify({"error": "请先登录后查看共享发票"}), 401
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
