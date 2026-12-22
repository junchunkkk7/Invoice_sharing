# 序列化模块：把数据库中的共享发票和个人发票记录转换成接口返回的 JSON 结构。
from datetime import datetime

from flask import url_for

from app.invoices.library import extra_fields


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
        "invoice_number": row.get("invoice_number", ""),
        "scope": row["scope"],
        "is_mine": bool(row["is_mine"]),
        "saved": bool(row.get("saved")),
        "review_status": row.get("review_status"),
        "used_by_user_id": row.get("used_by_user_id"),
        "recipients": row.get("recipients", []),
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
        "mime_type": row["mime_type"],
        "file_size_bytes": int(row["file_size_bytes"]),
        "uploaded_at": uploaded_at.isoformat(sep=" ", timespec="seconds")
        if isinstance(uploaded_at, datetime)
        else str(uploaded_at or ""),
        "deleted_at": row["deleted_at"].isoformat(sep=" ", timespec="seconds")
        if isinstance(row.get("deleted_at"), datetime) else (str(row["deleted_at"]) if row.get("deleted_at") else None),
        **extra_fields(row),
        "source_shared_by": row.get("source_shared_by"),
        "is_shared": bool(row.get("is_shared", False)),
    }