"""Invoice snapshots and the common visibility rule for all shared-file operations."""

import json
import re
from datetime import datetime
from tempfile import SpooledTemporaryFile
import uuid
from zipfile import ZipFile

from flask import abort, send_file, session

from app.common.database import transaction
from app.invoices.library import extra_fields, invoice_date, invoice_fields, money
from app.invoices.storage import ensure_user_invoice_folder, user_invoice_folder
from app.points import service as points_service


VISIBLE = """(s.owner_user_id = %s OR s.scope = 'all' OR
    (s.scope = 'selected' AND EXISTS (
        SELECT 1 FROM shared_invoice_recipient r WHERE r.invoice_id = s.id AND r.user_id = %s
    )))"""
BASIC = ("original_name", "stored_name", "mime_type", "invoice_date", "amount",
         "seller", "buyer", "goods", "category", "invoice_number")
DETAILS = ("invoice_type", "title", "seller_tax_id", "issuer", "pre_tax_amount", "tax_amount", "items")


def listing(owner, args):
    conditions = [VISIBLE, "(s.owner_user_id = %s OR s.review_status = 'APPROVED')"]
    params = [owner, owner, owner, owner, owner]
    view = args.get("view", "all")
    if view == "mine":
        conditions.append("s.owner_user_id = %s")
        params.append(owner)
    elif view == "received":
        conditions.append("s.scope = 'selected' AND s.owner_user_id <> %s")
        params.append(owner)
    elif view != "all":
        abort(400, "无效的共享列表")
    if args.get("q", "").strip():
        conditions.append("LOCATE(%s, CONCAT_WS(' ', s.seller, s.buyer, s.original_name, s.goods, "
                          "s.invoice_number, s.uploaded_by, s.category)) > 0")
        params.append(args["q"].strip())
    for field in ("category", "uploaded_by"):
        if args.get(field):
            conditions.append(f"s.{field} = %s")
            params.append(args[field])
    for column, lower, upper, parser in (
        ("amount", "min_amount", "max_amount", money),
        ("invoice_date", "start_date", "end_date", invoice_date),
    ):
        low = parser(args[lower]) if args.get(lower) else None
        high = parser(args[upper]) if args.get(upper) else None
        if low is not None and high is not None and low > high:
            abort(400, "金额或开票日期的范围有误")
        for operator, value in ((">=", low), ("<=", high)):
            if value is not None:
                conditions.append(f"s.{column} {operator} %s")
                params.append(value)
    sql = """SELECT s.id, s.original_name, s.mime_type, s.invoice_date, s.amount, s.seller,
        s.buyer, s.goods, s.category, s.invoice_number, s.uploaded_by, s.uploaded_at, s.scope,
        s.review_status, s.used_by_user_id, s.used_at,
        s.owner_user_id = %s AS is_mine,
        EXISTS (SELECT 1 FROM user_invoice u WHERE u.owner_user_id = %s AND u.deleted_at IS NULL
                AND u.source_share_id = COALESCE(s.origin_id, s.id)) AS saved
        FROM shared_invoice s WHERE """ + " AND ".join(conditions) + " ORDER BY s.uploaded_at DESC, s.id DESC"
    return sql, tuple(params)


def audience(cursor, owner, data):
    scope = data.get("scope")
    recipients = data.get("recipient_ids", [])
    if scope not in ("selected", "all") or not isinstance(recipients, list):
        abort(400, "请明确选择共享范围")
    if scope == "all":
        if recipients:
            abort(400, "全员共享无需指定接收人")
        return scope, []
    if (not 1 <= len(recipients) <= 50 or
            any(type(i) is not int or i <= 0 or i == owner for i in recipients)):
        abort(400, "请选择 1 至 50 位其他用户")
    ids = sorted(set(recipients))
    cursor.execute("SELECT id FROM login_user WHERE id IN (" + ",".join(["%s"] * len(ids)) +
                   ") FOR SHARE", tuple(ids))
    if len(cursor.fetchall()) != len(ids):
        abort(400, "接收人不存在，请重新选择")
    return scope, ids


def publish(cursor, owner, row, scope, recipients):
    # Only invoice data is copied. Never publish a note, attachment, folder or claim.
    fields = extra_fields(row)
    snapshot = {
        "id": row["id"], **{key: row[key] for key in BASIC}, "uploaded_by": session["username"],
        "owner_user_id": owner, "scope": scope, "origin_id": row.get("source_share_id"),
        "review_status": "PENDING",
        "details": json.dumps({key: fields[key] for key in DETAILS}, ensure_ascii=False),
    }
    cursor.execute(f"INSERT INTO shared_invoice ({', '.join(snapshot)}) "
                   f"VALUES ({', '.join(['%s'] * len(snapshot))})", tuple(snapshot.values()))
    if recipients:
        cursor.executemany("INSERT INTO shared_invoice_recipient (invoice_id, user_id) VALUES (%s, %s)",
                           [(row["id"], user_id) for user_id in recipients])


def assert_not_duplicate(cursor, invoice_number, exclude_id=None):
    """按发票号去重：同一票号只允许一张进入共享池（待审核/已通过/已使用）。

    空票号无法去重，直接放行；REJECTED 与 REMOVED 的记录已不在池中，不参与去重。
    """
    if not invoice_number:
        return
    sql = ("SELECT id FROM shared_invoice WHERE invoice_number = %s "
           "AND review_status IN ('PENDING','APPROVED','USED')")
    params = [invoice_number]
    if exclude_id:
        sql += " AND id <> %s"
        params.append(exclude_id)
    sql += " LIMIT 1"
    cursor.execute(sql, tuple(params))
    if cursor.fetchone():
        abort(409, f"发票号 {invoice_number} 已在共享池中，不能重复共享")


def share_personal(owner, ids, data):
    if len(ids) > 50:
        abort(400, "一次最多共享 50 张发票")
    placeholders = ",".join(["%s"] * len(ids))
    with transaction() as cursor:
        scope, recipients = audience(cursor, owner, data)
        cursor.execute("SELECT * FROM user_invoice WHERE owner_user_id = %s AND deleted_at IS NULL "
                       f"AND id IN ({placeholders}) ORDER BY id FOR UPDATE", (owner, *ids))
        rows = cursor.fetchall()
        if len(rows) != len(ids):
            abort(404, "所选发票不存在或不属于当前账户")
        cursor.execute(f"SELECT id FROM shared_invoice WHERE id IN ({placeholders}) FOR UPDATE", tuple(ids))
        if cursor.fetchall():
            abort(409, "所选发票中已有共享记录，请刷新后重选，或先取消原共享")
        # 发布共享不消耗积分，进入待审核；同一票号只允许一张进池。
        for row in rows:
            assert_not_duplicate(cursor, row["invoice_number"])
            publish(cursor, owner, row, scope, recipients)


def file_path(row):
    root = user_invoice_folder(row["owner_user_id"])
    path = (root / row["stored_name"]).resolve()
    if path.parent != root or not path.is_file():
        abort(404, "找不到发票原件，请联系共享人")
    return path


def save_copy(owner, invoice_id):
    target = None
    try:
        with transaction() as cursor:
            # Serialize imports into one library, including distinct shares of the same file.
            cursor.execute("SELECT id FROM login_user WHERE id = %s FOR UPDATE", (owner,))
            cursor.fetchone()
            cursor.execute("SELECT s.* FROM shared_invoice s WHERE s.id = %s AND " + VISIBLE + " FOR UPDATE",
                           (invoice_id, owner, owner))
            row = cursor.fetchone()
            if not row:
                abort(404, "共享已取消或你无权访问这张发票")
            if row["owner_user_id"] == owner:
                abort(409, "不能使用自己共享的发票")
            if row.get("review_status") != "APPROVED":
                abort(409, "该发票已不在可兑换的共享池中")
            # 使用共享发票：扣使用者金额积分，平台 30%、发起人 70%，只能使用一次。
            points_service.settle_shared_redemption(
                cursor, owner, row["owner_user_id"], row["amount"], invoice_id,
                row["invoice_number"] or invoice_id,
            )
            cursor.execute(
                "UPDATE shared_invoice SET review_status = 'USED', used_by_user_id = %s, "
                "used_at = %s WHERE id = %s",
                (owner, datetime.now(), invoice_id),
            )
            origin = row["origin_id"] or row["id"]
            path = file_path(row)
            content = path.read_bytes()
            owner_folder = user_invoice_folder(owner)
            number = row["invoice_number"]
            cursor.execute(
                "SELECT stored_name, deleted_at, (id = %s OR source_share_id = %s OR "
                "(%s <> '' AND invoice_number = %s)) AS same_invoice FROM user_invoice "
                "WHERE owner_user_id = %s AND (id = %s OR source_share_id = %s OR "
                "(%s <> '' AND invoice_number = %s) OR file_size_bytes = %s) "
                "ORDER BY deleted_at IS NOT NULL FOR UPDATE",
                (origin, origin, number, number, owner, origin, origin, number, number, len(content)),
            )
            for item in cursor.fetchall():
                if not item["same_invoice"]:
                    other = (owner_folder / item["stored_name"]).resolve()
                    if (other.parent != owner_folder or not other.is_file()
                            or other.read_bytes() != content):
                        continue
                if item["deleted_at"]:
                    abort(409, "相同发票已在回收站，请直接恢复")
                abort(409, "我的票夹中已有相同来源、票号或原件的发票")
            copy_id = uuid.uuid4().hex
            fields = invoice_fields(json.loads(row["details"] or "{}"), partial=True) if row["details"] else {}
            copy = {
                **{key: row[key] for key in BASIC}, **fields, "id": copy_id, "owner_user_id": owner,
                "file_size_bytes": len(content), "stored_name": copy_id + path.suffix,
                "source_share_id": origin, "source_shared_by": row["uploaded_by"],
            }
            target = ensure_user_invoice_folder(owner) / copy["stored_name"]
            target.write_bytes(content)
            cursor.execute(f"INSERT INTO user_invoice ({', '.join(copy)}) "
                           f"VALUES ({', '.join(['%s'] * len(copy))})", tuple(copy.values()))
    except Exception:
        if target:
            target.unlink(missing_ok=True)
        raise
    return copy_id


def archive(rows):
    buffer = SpooledTemporaryFile(max_size=8 * 1024 * 1024)
    try:
        total = 0
        with ZipFile(buffer, "w") as bundle:
            for index, row in enumerate(rows, 1):
                path = file_path(row)
                total += path.stat().st_size
                if total > 100 * 1024 * 1024:
                    abort(413, "原件总大小超过 100 MB，请分批下载")
                name = re.sub(r'[\\/:*?"<>|\x00-\x1f]', "_", row["original_name"]).strip(" .")
                bundle.write(path, f"{index:02d}_{name or path.name}")
        buffer.seek(0)
        return send_file(buffer, mimetype="application/zip", as_attachment=True, download_name="共享发票.zip")
    except Exception:
        buffer.close()
        raise
