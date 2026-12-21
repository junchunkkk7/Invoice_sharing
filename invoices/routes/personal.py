# 个人发票路由模块：负责个人发票的保存、列表、详情、修改、删除、回收站恢复与清空，以及附件管理。
import uuid

from flask import abort, jsonify, request, send_from_directory

from app.invoices.document_ocr import DOCUMENT_EXTENSIONS, IMAGE_EXTENSIONS
from app.invoices.library import invoice_fields, list_query
from app.invoices.storage import (
    ensure_user_attachments_folder,
    ensure_user_invoice_folder,
    user_attachments_folder,
)

from . import bp
from . import _shared as shared
from . import details
from .serializers import _serialize_user_invoice


@bp.post("/api/user/invoices")
@shared._personal
def save_user_invoice(owner):
    name, extension, content = shared._upload(DOCUMENT_EXTENSIONS)
    fields = invoice_fields(request.form)
    invoice_id = uuid.uuid4().hex
    row = {
        "id": invoice_id, "owner_user_id": owner, "original_name": name,
        "stored_name": invoice_id + extension, "mime_type": shared._invoice_mime(name),
        "file_size_bytes": len(content), **fields,
    }
    path = ensure_user_invoice_folder(owner) / row["stored_name"]
    try:
        path.write_bytes(content)
        # All column names come from the fixed invoice_fields allowlist.
        result = shared._query(
            f"INSERT INTO user_invoice ({', '.join(row)}) VALUES ({', '.join(['%s'] * len(row))})",
            tuple(row.values()),
        )
        if result != 1:
            raise RuntimeError("Could not save personal invoice")
    except Exception:
        path.unlink(missing_ok=True)
        raise
    return jsonify(invoice=_serialize_user_invoice(shared._invoice(owner, invoice_id))), 201


@bp.get("/api/user/invoices")
@shared._personal
def list_user_invoices(owner):
    rows = shared._query(*list_query(owner, request.args))
    payload = {"invoices": [_serialize_user_invoice(row) for row in rows]}
    if request.args.get("context") == "1":
        payload["folders"] = shared._query(
            "SELECT id, name, icon FROM invoice_folder WHERE owner_user_id = %s ORDER BY name", (owner,)
        )
        deleted = shared._query(*list_query(owner, {}, deleted=True))
        payload["trash"] = [_serialize_user_invoice(row) for row in deleted]
    return jsonify(payload)


@bp.get("/api/user/invoices/<invoice_id>")
@shared._personal
def invoice_detail(owner, invoice_id):
    invoice = details._detail_payload(owner, invoice_id)
    return jsonify(invoice=invoice, attachments=details._attachments(invoice_id))


@bp.patch("/api/user/invoices/<invoice_id>")
@shared._personal
def update_invoice(owner, invoice_id):
    fields = invoice_fields(shared._body(), partial=True)
    shared._invoice(owner, invoice_id)
    # Personal changes stay private. A shared invoice is a snapshot at sharing time.
    shared._query("UPDATE user_invoice SET " + ", ".join(f"{key} = %s" for key in fields)
                  + " WHERE id = %s AND owner_user_id = %s AND deleted_at IS NULL",
                  (*fields.values(), invoice_id, owner))
    return jsonify(invoice=details._detail_payload(owner, invoice_id))


@bp.delete("/api/user/invoices/<invoice_id>")
@shared._personal
def delete_invoice(owner, invoice_id):
    if shared._invoice(owner, invoice_id)["claim_id"]:
        abort(409, "发票已关联报销单，无法删除")
    if not shared._query("UPDATE user_invoice SET deleted_at = NOW() WHERE id = %s AND owner_user_id = %s "
                         "AND deleted_at IS NULL AND claim_id IS NULL", (invoice_id, owner)):
        abort(409, "发票状态已更改，请刷新列表")
    return jsonify(deleted=True)


@bp.post("/api/user/invoices/<invoice_id>/restore")
@shared._personal
def restore_invoice(owner, invoice_id):
    if not shared._query("UPDATE user_invoice SET deleted_at = NULL WHERE id = %s AND owner_user_id = %s "
                         "AND deleted_at IS NOT NULL", (invoice_id, owner)):
        abort(404, "回收站中没有这张发票")
    return jsonify(restored=True)


@bp.post("/api/user/invoices/restore")
@shared._personal
def batch_restore_invoices(owner):
    ids = shared._batch_ids(shared._body())
    if len(ids) > 200:
        abort(400, "一次最多恢复 200 张发票")
    placeholders = ", ".join(["%s"] * len(ids))
    with shared.transaction() as cursor:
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


@bp.post("/api/user/invoices/purge")
@shared._personal
def purge_user_invoices(owner):
    ids = shared._batch_ids(shared._body())
    if len(ids) > 200:
        abort(400, "一次最多彻底删除 200 张发票")
    purged = details._purge_deleted_invoices(owner, ids)
    return jsonify(purged=purged, ids=ids)


@bp.post("/api/user/invoices/trash/empty")
@shared._personal
def empty_trash(owner):
    purged = details._purge_deleted_invoices(owner)
    return jsonify(purged=purged)


@bp.post("/api/user/invoices/<invoice_id>/attachments")
@shared._personal
def add_attachment(owner, invoice_id):
    shared._invoice(owner, invoice_id)
    name, ext, content = shared._upload(IMAGE_EXTENSIONS | {".pdf"})
    attachment_id = uuid.uuid4().hex
    folder = ensure_user_attachments_folder(owner)
    path = folder / (attachment_id + ext)
    try:
        path.write_bytes(content)
        if not shared._query(
            "INSERT INTO invoice_attachment (id, invoice_id, original_name, stored_name) "
            "SELECT %s, id, %s, %s FROM user_invoice WHERE id = %s AND owner_user_id = %s AND deleted_at IS NULL",
            (attachment_id, name, path.name, invoice_id, owner),
        ):
            abort(404, "未找到个人发票")
    except Exception:
        path.unlink(missing_ok=True)
        raise
    return jsonify(attachments=details._attachments(invoice_id)), 201


@bp.get("/api/user/invoices/<invoice_id>/attachments/<attachment_id>")
@shared._personal
def attachment_file(owner, invoice_id, attachment_id):
    shared._invoice(owner, invoice_id)
    rows = shared._query("SELECT stored_name, original_name FROM invoice_attachment WHERE id = %s AND invoice_id = %s",
                         (attachment_id, invoice_id))
    if not rows:
        abort(404, "未找到附件")
    return send_from_directory(
        user_attachments_folder(owner), rows[0]["stored_name"],
        download_name=rows[0]["original_name"], as_attachment=True, max_age=0,
    )