# 共享发票路由模块：提供接收人搜索、发票共享、共享列表、共享文件下载、归档和保存副本接口。
from datetime import datetime
import uuid

from flask import abort, jsonify, request, send_file, send_from_directory, session

from app.invoices import sharing
from app.invoices.document_ocr import DOCUMENT_EXTENSIONS
from app.invoices.library import clean_text, invoice_fields
from app.invoices.storage import ensure_user_invoice_folder, user_invoice_folder
from app.points import service as points_service

from . import bp
from . import _shared as shared
from .serializers import _serialize


@bp.get("/api/invoices/recipients")
@shared._personal
def find_recipients(owner):
    q = clean_text(request.args.get("q", ""), 50)
    if not q:
        return jsonify(users=[])
    users = shared._query(
        "SELECT id, username FROM login_user WHERE id <> %s AND LOCATE(%s, username) > 0 "
        "ORDER BY (username = %s) DESC, username LIMIT 20", (owner, q, q)
    )
    return jsonify(users=users)


@bp.post("/api/user/invoices/share")
@bp.post("/api/user/invoices/<invoice_id>/share")
@shared._personal
def share_user_invoice(owner, invoice_id=None):
    data = shared._body()
    ids = [invoice_id] if invoice_id else shared._batch_ids(data)
    try:
        sharing.share_personal(owner, ids, data)
    except points_service.PointsError as error:
        return jsonify(error=error.message), error.status_code
    return jsonify(invoice_id=ids[0], ids=ids, is_shared=True, already_shared=False)


@bp.get("/api/invoices")
@shared._personal
def list_invoices(owner):
    rows = shared._query(*sharing.listing(owner, request.args))
    mine = {row["id"]: row for row in rows if row["is_mine"] and row["scope"] == "selected"}
    if mine:
        recipients = shared._query(
            "SELECT r.invoice_id, u.username FROM shared_invoice_recipient r "
            "JOIN shared_invoice s ON s.id = r.invoice_id JOIN login_user u ON u.id = r.user_id "
            "WHERE s.owner_user_id = %s ORDER BY u.username", (owner,)
        )
        for recipient in recipients:
            if recipient["invoice_id"] in mine:
                mine[recipient["invoice_id"]].setdefault("recipients", []).append(recipient["username"])
    return jsonify(invoices=[_serialize(row) for row in rows])


@bp.post("/api/invoices")
@shared._personal
def upload_invoice(owner):
    name, extension, content = shared._upload(DOCUMENT_EXTENSIONS)
    fields = invoice_fields(request.form)
    invoice_id = uuid.uuid4().hex
    row = {
        "id": invoice_id, "original_name": name, "stored_name": invoice_id + extension,
        "mime_type": shared._invoice_mime(name),
        "uploaded_by": session["username"], "uploaded_at": datetime.now(), "is_mine": True,
        **fields,
    }
    data = {"scope": request.form.get("scope"),
            "recipient_ids": [int(i) for i in request.form.getlist("recipient_ids")]}
    path = None
    try:
        with shared.transaction() as cursor:
            scope, recipients = sharing.audience(cursor, owner, data)
            row["scope"] = scope
            sharing.assert_not_duplicate(cursor, row["invoice_number"])
            path = ensure_user_invoice_folder(owner) / row["stored_name"]
            path.write_bytes(content)
            sharing.publish(cursor, owner, row, scope, recipients)
    except Exception:
        if path is not None:
            path.unlink(missing_ok=True)
        raise
    return jsonify(invoice=_serialize(row)), 201


@bp.get("/api/invoices/<invoice_id>/file")
@shared._personal
def invoice_file(owner, invoice_id):
    rows = shared._query("SELECT s.stored_name, s.original_name, s.mime_type, s.owner_user_id, "
                         "s.used_by_user_id "
                         "FROM shared_invoice s "
                         "WHERE s.id = %s AND " + sharing.VISIBLE, (invoice_id, owner, owner))
    if not rows:
        abort(404, "共享已取消或你无权访问这张发票")
    row = rows[0]
    # 原件仅在共享人、已兑换该发票的使用者可见；池内其他用户兑换前不能查看本体图片。
    if not (row["owner_user_id"] == owner or row["used_by_user_id"] == owner):
        abort(403, "兑换该发票后才能查看原件")
    response = send_from_directory(
        user_invoice_folder(row["owner_user_id"]), row["stored_name"], mimetype=row["mime_type"],
        as_attachment=request.args.get("download") == "1" or row["mime_type"] == "application/octet-stream",
        download_name=row["original_name"], max_age=0,
    )
    response.cache_control.no_store = True
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@bp.post("/api/invoices/archive")
@shared._personal
def download_invoices(owner):
    ids = shared._batch_ids(shared._body())
    if len(ids) > 50:
        abort(400, "一次最多下载 50 张发票")
    rows = shared._query(
        "SELECT s.stored_name, s.original_name, s.owner_user_id FROM shared_invoice s WHERE "
        + sharing.VISIBLE +
        " AND (s.owner_user_id = %s OR s.used_by_user_id = %s)"
        " AND s.id IN (" + ",".join(["%s"] * len(ids)) + ") ORDER BY s.uploaded_at DESC, s.id DESC",
        (owner, owner, owner, owner, *ids),
    )
    if len(rows) != len(ids):
        abort(404, "部分发票已取消共享或无法访问，请刷新列表")
    return sharing.archive(rows)


@bp.post("/api/invoices/<invoice_id>/save")
@shared._personal
def save_shared_invoice(owner, invoice_id):
    try:
        return jsonify(invoice_id=sharing.save_copy(owner, invoice_id)), 201
    except points_service.PointsError as error:
        return jsonify(error=error.message), error.status_code


@bp.delete("/api/invoices/<invoice_id>")
@shared._personal
def revoke_invoice(owner, invoice_id):
    with shared.transaction() as cursor:
        cursor.execute("SELECT id FROM shared_invoice WHERE id = %s AND owner_user_id = %s FOR UPDATE",
                       (invoice_id, owner))
        if not cursor.fetchone():
            abort(404, "未找到你共享的这张发票")
        cursor.execute("DELETE FROM shared_invoice WHERE id = %s AND owner_user_id = %s",
                       (invoice_id, owner))
    return jsonify(revoked=True)


@bp.post("/api/invoices/<invoice_id>/resubmit")
@shared._personal
def resubmit_invoice(owner, invoice_id):
    """被驳回的发票由发起人重新提交，回到待审核状态。"""
    with shared.transaction() as cursor:
        cursor.execute("SELECT id, review_status FROM shared_invoice WHERE id = %s AND owner_user_id = %s "
                       "FOR UPDATE", (invoice_id, owner))
        row = cursor.fetchone()
        if not row:
            abort(404, "未找到你共享的这张发票")
        if row["review_status"] != "REJECTED":
            abort(409, "只有被驳回的发票才能重新提交")
        cursor.execute("UPDATE shared_invoice SET review_status = 'PENDING', review_reason = NULL, "
                       "reviewed_by = NULL, reviewed_at = NULL WHERE id = %s", (invoice_id,))
    return jsonify(resubmitted=True)