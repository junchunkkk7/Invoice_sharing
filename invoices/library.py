"""Personal invoice fields, validation and list queries."""

from datetime import date
from decimal import Decimal, InvalidOperation
import json
import re


TEXT_LIMITS = {
    "seller": 120, "buyer": 120, "goods": 160, "category": 80,
    "invoice_number": 32, "invoice_type": 8, "title": 120,
    "seller_tax_id": 32, "issuer": 60, "note": 100,
}
ITEM_LIMITS = {
    "name": 160, "spec": 80, "unit": 20, "quantity": 32, "unit_price": 32,
    "amount": 32, "tax_rate": 20, "tax_amount": 32,
}
SORTS = {
    "import_desc": "uploaded_at DESC, id DESC",
    "import_asc": "uploaded_at ASC, id ASC",
    "date_desc": "invoice_date DESC, uploaded_at DESC, id DESC",
    "date_asc": "invoice_date ASC, uploaded_at ASC, id ASC",
}


def clean_text(value, limit):
    if not isinstance(value, str) or len(value.strip()) > limit:
        raise ValueError(f"请使用不超过 {limit} 字的文本")
    return value.strip()


def money(value, required=False):
    if not required and value in (None, ""):
        return None
    try:
        amount = Decimal(str(value))
        if (amount.is_finite() and 0 <= amount <= Decimal("999999999.99")
                and (not required or amount > 0) and amount == amount.quantize(Decimal("0.01"))):
            return amount
    except InvalidOperation:
        pass
    raise ValueError("请填写有效金额，保留最多两位小数，价税合计须大于零")


def invoice_date(value):
    try:
        parsed = date.fromisoformat(value)
        if parsed.year >= 1000:
            return parsed
    except (TypeError, ValueError):
        pass
    raise ValueError("请填写有效的开票日期")


def clean_items(value):
    if isinstance(value, str):
        value = json.loads(value)
    if not isinstance(value, list) or len(value) > 200:
        raise ValueError("项目明细应为最多 200 行的列表")
    rows = []
    for item in value:
        if not isinstance(item, dict):
            raise ValueError("请检查项目明细")
        row = {k: clean_text(item.get(k, ""), n) for k, n in ITEM_LIMITS.items()}
        if not row["name"]:
            raise ValueError("请填写项目名称")
        rows.append(row)
    return json.dumps(rows, ensure_ascii=False)


def invoice_fields(data, partial=False):
    result = {}
    for key, limit in TEXT_LIMITS.items():
        if not partial or key in data:
            result[key] = clean_text(data.get(key, ""), limit)
    if result.get("seller") == "":
        raise ValueError("请填写销售方")
    if result.get("category") == "":
        result["category"] = "其他"
    if result.get("invoice_type", "") not in ("", "普票", "专票"):
        raise ValueError("发票类型应为普票或专票")
    if not partial or "invoice_date" in data or "date" in data:
        result["invoice_date"] = invoice_date(data.get("invoice_date", data.get("date")))
    for key in ("amount", "pre_tax_amount", "tax_amount"):
        if not partial or key in data:
            result[key] = money(data.get(key), required=key == "amount")
    if not partial or "items" in data:
        result["items"] = clean_items(data.get("items", []))
    if not result:
        raise ValueError("没有可保存的发票字段")
    return result


def extra_fields(row):
    items = row.get("items") or []
    return {
        **{key: row.get(key, "") for key in TEXT_LIMITS},
        **{key: str(row[key]) if row.get(key) is not None else ""
           for key in ("pre_tax_amount", "tax_amount")},
        "items": json.loads(items) if isinstance(items, str) else items,
        "folder": row.get("folder_id") or "",
        "status": "linked" if row.get("claim_id") else "unlinked",
        "claimId": row.get("claim_id"),
        "claim_name": row.get("claim_name"),
        "claimed_at": str(row.get("claimed_at") or ""),
    }


def list_query(owner, args, *, deleted=False, invoice_id=None):
    conditions = ["user_invoice.owner_user_id = %s",
                  "user_invoice.deleted_at IS " + ("NOT NULL" if deleted else "NULL")]
    params = [owner]
    if invoice_id:
        conditions.append("user_invoice.id = %s")
        params.append(invoice_id)
    for key in ("seller", "buyer", "category", "invoice_type", "folder_id"):
        if args.get(key):
            conditions.append(f"user_invoice.{key} = %s")
            params.append(args[key])
    if args.get("status"):
        if args["status"] not in ("linked", "unlinked"):
            raise ValueError("无效的报销单状态")
        conditions.append("user_invoice.claim_id IS " + ("NULL" if args["status"] == "unlinked" else "NOT NULL"))
    if args.get("q", "").strip():
        conditions.append("LOCATE(%s, CONCAT_WS(' ', user_invoice.buyer, user_invoice.seller, "
                          "user_invoice.goods, user_invoice.category, user_invoice.original_name)) > 0")
        params.append(args["q"].strip())
    for column, lower, upper, parser in (
        ("amount", "min_amount", "max_amount", money),
        ("invoice_date", "start_date", "end_date", invoice_date),
    ):
        start = parser(args[lower]) if args.get(lower) else None
        end = parser(args[upper]) if args.get(upper) else None
        if start is not None and end is not None and start > end:
            raise ValueError("金额或开票日期的范围有误")
        for operator, value in ((">=", start), ("<=", end)):
            if value is not None:
                conditions.append(f"user_invoice.{column} {operator} %s")
                params.append(value)
    order = SORTS.get(args.get("sort", "import_desc"))
    if not order:
        raise ValueError("无效的排序方式")
    order_by = ", ".join("user_invoice." + field for field in order.split(", "))
    sql = (
        "SELECT user_invoice.*, shared_invoice.id IS NOT NULL AS is_shared, "
        "invoice_claim.name AS claim_name, invoice_claim.created_at AS claimed_at "
        "FROM user_invoice LEFT JOIN shared_invoice ON shared_invoice.id = user_invoice.id "
        "LEFT JOIN invoice_claim ON invoice_claim.id = user_invoice.claim_id "
        "AND invoice_claim.owner_user_id = user_invoice.owner_user_id "
        "WHERE " + " AND ".join(conditions) + " ORDER BY " + order_by
    )
    return sql, tuple(params)


def local_checks(row, duplicate):
    problems = []
    if not re.fullmatch(r"\d{8}|\d{20}", row["invoice_number"]):
        problems.append("请核对发票号码是否为 8 位或 20 位数字")
    if row["invoice_date"] > date.today():
        problems.append("开票日期晚于今天")
    if row["pre_tax_amount"] is None or row["tax_amount"] is None:
        problems.append("缺少税前金额或税额，无法核对价税合计")
    elif row["pre_tax_amount"] + row["tax_amount"] != row["amount"]:
        problems.append("税前金额与税额之和不等于价税合计")
    if duplicate:
        problems.append("个人发票库中存在相同票号，请核对是否重复导入")
    return problems
