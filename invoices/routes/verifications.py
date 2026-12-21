# 查验路由模块：提供发票本地字段一致性检查以及查验案例的创建和查询接口。
import json
import uuid

from flask import abort, jsonify

from app.invoices.library import compare_with_library, local_checks, verify_fields

from . import bp
from . import _shared as shared
from . import details


@bp.post("/api/user/invoices/<invoice_id>/verify")
@shared._personal
def verify_invoice(owner, invoice_id):
    row, _ = details._detail_fields(shared._invoice(owner, invoice_id), owner)
    duplicate = row["invoice_number"] and shared._query(
        "SELECT id FROM user_invoice WHERE owner_user_id = %s AND invoice_number = %s "
        "AND id <> %s AND deleted_at IS NULL LIMIT 1", (owner, row["invoice_number"], invoice_id)
    )
    return jsonify(mode="local", issues=local_checks(row, duplicate))


@bp.post("/api/user/invoices/verifications")
@shared._personal
def create_verification(owner):
    shared._ensure_verification_table()
    # 1. 校验表单，不合法抛 ValueError，由 _personal 统一转成 400
    fields = verify_fields(shared._body())
    # 2. 每日每票最多 5 次：统计本人今天对该票号的记录条数
    used = shared._query(
        "SELECT COUNT(*) AS total FROM invoice_verification_record "
        "WHERE owner_user_id = %s AND invoice_number = %s AND created_at >= CURDATE()",
        (owner, fields["invoice_number"]),
    )[0]["total"]
    if used >= 5:
        abort(429, "该发票今日查验次数已达 5 次")
    # 3. 取本人未删除票夹里同票号的发票，交给比对逻辑
    rows = shared._query(
        "SELECT invoice_date, amount FROM user_invoice "
        "WHERE owner_user_id = %s AND invoice_number = %s AND deleted_at IS NULL LIMIT 1",
        (owner, fields["invoice_number"]),
    )
    result, issues = compare_with_library(rows, fields)
    # 4. 落库保存本次查验记录
    record_id = uuid.uuid4().hex
    with shared.transaction() as cursor:
        cursor.execute(
            "INSERT INTO invoice_verification_record "
            "(id, owner_user_id, invoice_number, invoice_code, invoice_date, amount, check_code, result, issues) "
            "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)",
            (record_id, owner, fields["invoice_number"], fields["invoice_code"], fields["invoice_date"],
             fields["amount"], fields["check_code"], result, json.dumps(issues, ensure_ascii=False)),
        )
    # 5. mode=local 表示仅与本人票夹比对，不代表官方查验结论
    return jsonify(mode="local", id=record_id, result=result, issues=issues), 201


@bp.get("/api/user/invoices/verifications")
@shared._personal
def list_verifications(owner):
    shared._ensure_verification_table()
    rows = shared._query(
        "SELECT * FROM invoice_verification_record WHERE owner_user_id = %s "
        "ORDER BY created_at DESC, id DESC LIMIT 20", (owner,),
    )
    return jsonify(records=[{
        "id": row["id"],
        "invoice_number": row["invoice_number"],
        "invoice_code": row["invoice_code"],
        "invoice_date": row["invoice_date"].isoformat(),
        "amount": float(row["amount"]) if row["amount"] is not None else None,
        "result": row["result"],
        "issues": json.loads(row["issues"]) if isinstance(row["issues"], str) else row["issues"],
        "created_at": row["created_at"].isoformat(sep=" ", timespec="seconds"),
    } for row in rows])