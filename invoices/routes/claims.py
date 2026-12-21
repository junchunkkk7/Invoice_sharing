# 报销单路由模块：负责报销单创建、查询、重命名、删除、追加或移除发票，以及统计表导出和 PDF 打印单生成。
from datetime import datetime
from io import BytesIO
import uuid

from flask import abort, jsonify, request, send_file
from pymysql import IntegrityError

from app.invoices import batch
from app.invoices.library import clean_text
from app.invoices.storage import user_invoice_folder

from . import bp
from . import _shared as shared
from .serializers import _serialize_user_invoice

CLAIM_INVOICE_SQL = (
    "SELECT user_invoice.*, shared_invoice.id IS NOT NULL AS is_shared, "
    "invoice_claim.name AS claim_name, invoice_claim.created_at AS claimed_at, "
    "user_invoice.claimed_at AS linked_at "
    "FROM user_invoice LEFT JOIN shared_invoice ON shared_invoice.id = user_invoice.id "
    "JOIN invoice_claim ON invoice_claim.id = user_invoice.claim_id "
    "AND invoice_claim.owner_user_id = user_invoice.owner_user_id "
    "WHERE user_invoice.owner_user_id = %s AND user_invoice.deleted_at IS NULL "
    "AND user_invoice.claim_id = %s "
    "ORDER BY user_invoice.claimed_at ASC, user_invoice.claim_seq ASC, user_invoice.id ASC"
)


def _claim_summary(row):
    created = row.get("created_at")
    updated = row.get("updated_at")
    return {
        "id": row["id"],
        "name": row["name"],
        "created_at": created.isoformat(sep=" ", timespec="seconds")
        if isinstance(created, datetime) else str(created or ""),
        "updated_at": updated.isoformat(sep=" ", timespec="seconds")
        if isinstance(updated, datetime) else str(updated or ""),
    }


def _claim_with_rows(owner, claim_id, order="asc"):
    """取出当前用户的报销单及其发票，按加入报销单的先后排序。"""
    claims = shared._query(
        "SELECT id, name, created_at, updated_at FROM invoice_claim "
        "WHERE id = %s AND owner_user_id = %s", (claim_id, owner))
    if not claims:
        abort(404, "未找到报销单")
    rows = shared._query(CLAIM_INVOICE_SQL, (owner, claim_id))
    if order == "desc":
        rows.reverse()
    return claims[0], rows


def _claim_file_order(data):
    order = data.get("order", "asc") if isinstance(data, dict) else "asc"
    if order not in ("asc", "desc"):
        abort(400, "无效的排序方式")
    return order


@bp.post("/api/user/claims")
@shared._personal
def create_user_claim(owner):
    data = shared._body()
    ids = shared._batch_ids(data, keep_order=True)
    where = ("owner_user_id = %s AND deleted_at IS NULL AND id IN ("
             + ", ".join(["%s"] * len(ids)) + ")")
    with shared.transaction() as cursor:
        cursor.execute("SELECT id, claim_id FROM user_invoice WHERE " + where + " FOR UPDATE", (owner, *ids))
        rows = cursor.fetchall()
        if len(rows) != len(ids):
            abort(404, "未找到所选发票")
        if any(row["claim_id"] for row in rows):
            abort(409, "已关联的发票不能重复报销或移动")
        name = clean_text(data.get("name", ""), 100)
        if not name:
            abort(400, "请填写报销单名称")
        target = uuid.uuid4().hex
        cursor.execute("INSERT INTO invoice_claim (id, owner_user_id, name) VALUES (%s, %s, %s)",
                       (target, owner, name))
        try:
            # 按勾选顺序写入序号，供报销单详情“添加倒序/添加正序”使用
            for seq, invoice_id in enumerate(ids):
                cursor.execute(
                    "UPDATE user_invoice SET claim_id = %s, claimed_at = CURRENT_TIMESTAMP, claim_seq = %s "
                    "WHERE id = %s AND owner_user_id = %s AND claim_id IS NULL AND deleted_at IS NULL",
                    (target, seq, invoice_id, owner))
        except IntegrityError as error:
            if error.args[0] == 1062 and "uq_claimed_origin" in str(error):
                abort(409, "所选发票或同一来源的共享副本已关联报销单，不能重复报销")
            raise
    return jsonify(updated=len(ids))


@bp.get("/api/user/claims/<claim_id>")
@shared._personal
def get_user_claim(owner, claim_id):
    claim, rows = _claim_with_rows(owner, claim_id)
    return jsonify(claim={**_claim_summary(claim), "invoices": [_serialize_user_invoice(row) for row in rows]})


@bp.patch("/api/user/claims/<claim_id>")
@shared._personal
def rename_user_claim(owner, claim_id):
    name = clean_text(shared._body().get("name", ""), 100)
    if not name:
        abort(400, "请填写报销单名称")
    with shared.transaction() as cursor:
        cursor.execute("SELECT id FROM invoice_claim WHERE id = %s AND owner_user_id = %s FOR UPDATE",
                       (claim_id, owner))
        if not cursor.fetchone():
            abort(404, "未找到报销单")
        cursor.execute("UPDATE invoice_claim SET name = %s WHERE id = %s AND owner_user_id = %s",
                       (name, claim_id, owner))
    return jsonify(claim={"id": claim_id, "name": name})


@bp.delete("/api/user/claims/<claim_id>")
@shared._personal
def delete_user_claim(owner, claim_id):
    with shared.transaction() as cursor:
        cursor.execute("SELECT id, name FROM invoice_claim WHERE id = %s AND owner_user_id = %s FOR UPDATE",
                       (claim_id, owner))
        claim = cursor.fetchone()
        if not claim:
            abort(404, "未找到报销单")
        cursor.execute(
            "UPDATE user_invoice SET claim_id = NULL, claimed_at = NULL, claim_seq = 0 "
            "WHERE owner_user_id = %s AND claim_id = %s AND deleted_at IS NULL", (owner, claim_id))
        unlinked = cursor.rowcount
        cursor.execute("DELETE FROM invoice_claim WHERE id = %s AND owner_user_id = %s", (claim_id, owner))
    return jsonify(deleted=True, id=claim_id, name=claim["name"], unlinked=unlinked)


@bp.post("/api/user/claims/<claim_id>/invoices")
@shared._personal
def append_user_claim_invoices(owner, claim_id):
    ids = shared._batch_ids(shared._body())
    placeholders = ", ".join(["%s"] * len(ids))
    with shared.transaction() as cursor:
        cursor.execute("SELECT id FROM invoice_claim WHERE id = %s AND owner_user_id = %s FOR UPDATE",
                       (claim_id, owner))
        if not cursor.fetchone():
            abort(404, "未找到报销单")
        cursor.execute(
            "SELECT id, claim_id, deleted_at FROM user_invoice WHERE owner_user_id = %s "
            f"AND id IN ({placeholders}) FOR UPDATE", (owner, *ids))
        rows = cursor.fetchall()
        if len(rows) != len(ids):
            abort(404, "未找到所选发票")
        if any(row["claim_id"] or row["deleted_at"] for row in rows):
            abort(409, "已关联报销单或已删除的发票不能追加")
        cursor.execute(
            "SELECT COALESCE(MAX(claim_seq), -1) + 1 AS next_seq FROM user_invoice "
            "WHERE owner_user_id = %s AND claim_id = %s", (owner, claim_id))
        next_seq = int(cursor.fetchone()["next_seq"] or 0)
        try:
            for offset, invoice_id in enumerate(ids):
                cursor.execute(
                    "UPDATE user_invoice SET claim_id = %s, claimed_at = CURRENT_TIMESTAMP, claim_seq = %s "
                    "WHERE id = %s AND owner_user_id = %s AND claim_id IS NULL AND deleted_at IS NULL",
                    (claim_id, next_seq + offset, invoice_id, owner))
                if cursor.rowcount != 1:
                    abort(409, "发票状态已更改，请刷新列表")
        except IntegrityError as error:
            if error.args[0] == 1062 and "uq_claimed_origin" in str(error):
                abort(409, "所选发票或同一来源的共享副本已关联报销单，不能重复报销")
            raise
        cursor.execute("UPDATE invoice_claim SET updated_at = CURRENT_TIMESTAMP "
                       "WHERE id = %s AND owner_user_id = %s", (claim_id, owner))
    return jsonify(added=len(ids))


@bp.delete("/api/user/claims/<claim_id>/invoices/<invoice_id>")
@shared._personal
def remove_user_claim_invoice(owner, claim_id, invoice_id):
    with shared.transaction() as cursor:
        cursor.execute("SELECT id FROM invoice_claim WHERE id = %s AND owner_user_id = %s FOR UPDATE",
                       (claim_id, owner))
        if not cursor.fetchone():
            abort(404, "未找到报销单")
        cursor.execute(
            "SELECT id FROM user_invoice WHERE id = %s AND owner_user_id = %s AND claim_id = %s "
            "AND deleted_at IS NULL FOR UPDATE", (invoice_id, owner, claim_id))
        if not cursor.fetchone():
            abort(404, "报销单中没有这张发票")
        cursor.execute(
            "UPDATE user_invoice SET claim_id = NULL, claimed_at = NULL, claim_seq = 0 "
            "WHERE id = %s AND owner_user_id = %s AND claim_id = %s", (invoice_id, owner, claim_id))
        cursor.execute("UPDATE invoice_claim SET updated_at = CURRENT_TIMESTAMP "
                       "WHERE id = %s AND owner_user_id = %s", (claim_id, owner))
    return jsonify(removed=invoice_id)


@bp.post("/api/user/claims/<claim_id>/export")
@shared._personal
def export_user_claim(owner, claim_id):
    claim, rows = _claim_with_rows(owner, claim_id, _claim_file_order(request.get_json(silent=True) or {}))
    if not rows:
        abort(400, "报销单中没有可统计的发票")
    content = batch.export_claim_stats(claim, rows)
    return send_file(
        BytesIO(content),
        mimetype="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        as_attachment=True,
        download_name=f"{batch.safe_filename(claim['name'])}_报销项目统计表_{datetime.now():%Y%m%d_%H%M}.xlsx",
    )


@bp.post("/api/user/claims/<claim_id>/merge")
@shared._personal
def merge_user_claim(owner, claim_id):
    claim, rows = _claim_with_rows(owner, claim_id, _claim_file_order(request.get_json(silent=True) or {}))
    if not rows:
        abort(400, "报销单中没有可打印的发票")
    try:
        content = batch.merge_claim_print(claim, rows, user_invoice_folder(owner))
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
        download_name=f"{batch.safe_filename(claim['name'])}_发票打印单_{datetime.now():%Y%m%d_%H%M}.pdf",
    )