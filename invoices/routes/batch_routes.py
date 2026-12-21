# 批量操作路由模块：提供导出 Excel、合并 PDF、批量重命名、修改分类、删除和移动文件夹接口。
from datetime import datetime
from io import BytesIO

from flask import abort, jsonify, request, send_file

from app.invoices import batch
from app.invoices.library import clean_text
from app.invoices.storage import user_invoice_folder

from . import bp
from . import _shared as shared


@bp.post("/api/user/invoices/export")
@shared._personal
def export_user_invoices(owner):
    rows = shared._selected_rows(owner, shared._body())
    content = batch.export_excel(rows)
    return send_file(
        BytesIO(content),
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        as_attachment=True,
        download_name=f"发票导出_{datetime.now():%Y%m%d_%H%M}.xlsx",
    )


@bp.post("/api/user/invoices/merge")
@shared._personal
def merge_user_invoices(owner):
    rows = shared._selected_rows(owner, shared._body(), limit=50)
    try:
        content = batch.merge_invoices(rows, user_invoice_folder(owner))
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
@shared._personal
def rename_user_invoices(owner):
    data = shared._body()
    rows = shared._selected_rows(owner, data)
    try:
        renamed = batch.renamed_names(rows, data.get("template"))
    except ValueError as error:
        abort(400, str(error))
    with shared.transaction() as cursor:
        for item in renamed:
            cursor.execute(
                "UPDATE user_invoice SET original_name = %s WHERE id = %s "
                "AND owner_user_id = %s AND deleted_at IS NULL",
                (item["name"], item["id"], owner),
            )
    return jsonify(updated=len(renamed), renamed=renamed)


@bp.post("/api/user/invoices/category")
@shared._personal
def batch_update_category(owner):
    data = shared._body()
    rows = shared._selected_rows(owner, data)
    category = clean_text(data.get("category", ""), 80)
    if not category:
        abort(400, "请选择分类")
    placeholders = ", ".join(["%s"] * len(rows))
    with shared.transaction() as cursor:
        cursor.execute(
            "UPDATE user_invoice SET category = %s WHERE owner_user_id = %s AND deleted_at IS NULL "
            f"AND id IN ({placeholders})", (category, owner, *(row["id"] for row in rows)),
        )
    return jsonify(updated=len(rows))


@bp.post("/api/user/invoices/delete")
@shared._personal
def batch_delete_invoices(owner):
    rows = shared._selected_rows(owner, shared._body())
    if any(row.get("claim_id") for row in rows):
        abort(409, "已关联报销单的发票不能删除，请先解除关联")
    placeholders = ", ".join(["%s"] * len(rows))
    with shared.transaction() as cursor:
        cursor.execute(
            "UPDATE user_invoice SET deleted_at = NOW() WHERE owner_user_id = %s AND deleted_at IS NULL "
            f"AND claim_id IS NULL AND id IN ({placeholders})",
            (owner, *(row["id"] for row in rows)),
        )
        if cursor.rowcount != len(rows):
            abort(409, "发票状态已更改，请刷新列表")
    return jsonify(deleted=len(rows))


@bp.post("/api/user/invoices/move")
@shared._personal
def move_invoices(owner):
    data = shared._body()
    ids = shared._batch_ids(data)
    where = ("owner_user_id = %s AND deleted_at IS NULL AND id IN ("
             + ", ".join(["%s"] * len(ids)) + ")")
    with shared.transaction() as cursor:
        cursor.execute("SELECT id, claim_id FROM user_invoice WHERE " + where + " FOR UPDATE", (owner, *ids))
        rows = cursor.fetchall()
        if len(rows) != len(ids):
            abort(404, "未找到所选发票")
        if any(row["claim_id"] for row in rows):
            abort(409, "已关联的发票不能重复报销或移动")
        target = clean_text(data.get("folder_id"), 32) or None
        if target:
            cursor.execute("SELECT id FROM invoice_folder WHERE id = %s AND owner_user_id = %s FOR UPDATE",
                           (target, owner))
            if not cursor.fetchone():
                abort(404, "文件夹不存在")
        cursor.execute("UPDATE user_invoice SET folder_id = %s WHERE " + where, (target, owner, *ids))
    return jsonify(updated=len(ids))