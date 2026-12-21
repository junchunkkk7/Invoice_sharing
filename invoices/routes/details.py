# 发票详情辅助模块：处理附件列表、旧票 OCR 预览补全以及回收站发票的彻底删除。
from functools import lru_cache

from flask import abort, current_app, url_for

from app.invoices.document_ocr import DOCUMENT_EXTENSIONS
from app.invoices.library import invoice_fields
from app.invoices.storage import user_attachments_folder, user_invoice_folder

from . import _shared as shared
from . import recognition
from .serializers import _serialize_user_invoice


def _attachments(invoice_id):
    rows = shared._query(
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
    if not 0 < size <= shared.MAX_FILE_SIZE:
        raise ValueError("原图大小不支持识别")
    with path.open("rb") as stream:
        content = stream.read(shared.MAX_FILE_SIZE + 1)
    if len(content) > shared.MAX_FILE_SIZE:
        raise ValueError("原件大小不支持识别")
    return recognition._recognize_file(content, path.suffix.lower())["fields"]


def _detail_fields(row, owner):
    """Fill only missing fields on the response copy, never on the database row."""
    keys = ("buyer", "goods", "category", "invoice_number", "invoice_type", "title",
            "seller_tax_id", "issuer", "pre_tax_amount", "tax_amount", "items")
    missing = [key for key in keys if row.get(key) in (None, "")]
    # Older clients sent just the six basic fields, with an empty item list.
    if row.get("items") in ("[]", []) and {"invoice_number", "title", "invoice_type"} <= set(missing):
        missing.append("items")
    if not missing:
        return row, []
    root = user_invoice_folder(owner)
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
    row, preview = _detail_fields(shared._invoice(owner, invoice_id), owner)
    return {**_serialize_user_invoice(row), "ocr_preview_fields": preview}


def _purge_deleted_invoices(owner, ids=None):
    """删除回收站中的发票记录及其独占文件，返回删除条数。

    shared_invoice 快照与个人票夹共用物理原件：只要还有共享记录引用同一
    stored_name，就保留原件，只删除个人记录。附件只属于该个人发票，一并清理。
    """
    with shared.transaction() as cursor:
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

    root = user_invoice_folder(owner)
    for stored_name in stored_names:
        if stored_name in shared_names:
            continue
        target = (root / stored_name).resolve()
        if target.parent == root:
            target.unlink(missing_ok=True)
    attachment_root = user_attachments_folder(owner).resolve()
    for stored_name in attachment_names:
        target = (attachment_root / stored_name).resolve()
        if target.parent == attachment_root:
            target.unlink(missing_ok=True)
    return len(rows)