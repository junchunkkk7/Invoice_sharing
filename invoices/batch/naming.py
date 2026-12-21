# 批量命名模块：提供发票批量重命名模板、文件名清洗和单条命名计算。
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path
import re
RENAME_TEMPLATES = {
    "date_seller_amount": "日期_销售方_金额",
    "seller_date_amount": "销售方_日期_金额",
    "number_seller": "发票号码_销售方",
    "category_date_amount": "分类_日期_金额",
}
_ILLEGAL_FILENAME_CHARS = re.compile(r'[\\/:*?"<>|\x00-\x1f]')
_IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}


def _date_text(row):
    value = row.get("invoice_date")
    if isinstance(value, (date, datetime)):
        return value.strftime("%Y-%m-%d")
    return str(value or "")


def _amount_text(row):
    try:
        return f"{Decimal(str(row.get('amount'))):.2f}"
    except (InvalidOperation, ValueError):
        return "0.00"


def _safe_part(value):
    text = _ILLEGAL_FILENAME_CHARS.sub("_", str(value or "")).strip(" .")
    return text or "未命名"


def renamed_names(rows, template):
    """Build new original_name values for the selected rows, keeping file extensions."""
    if template not in RENAME_TEMPLATES:
        raise ValueError("请选择有效的重命名格式")
    used = {}
    result = []
    for row in rows:
        date_text = _date_text(row)
        seller = row.get("seller") or "未知销售方"
        amount = _amount_text(row)
        category = row.get("category") or "其他"
        number = (row.get("invoice_number") or "").strip()
        if template == "date_seller_amount":
            parts = [date_text, seller, amount]
        elif template == "seller_date_amount":
            parts = [seller, date_text, amount]
        elif template == "number_seller":
            parts = [number, seller] if number else [date_text, seller, amount]
        else:
            parts = [category, date_text, amount]
        base = "_".join(_safe_part(part) for part in parts)[:120].strip(" ._") or "发票"
        suffix = Path(str(row.get("original_name") or "")).suffix
        if not suffix:
            suffix = Path(str(row.get("stored_name") or "")).suffix
        suffix = _ILLEGAL_FILENAME_CHARS.sub("", suffix)[:10]
        key = (base + suffix).lower()
        used[key] = used.get(key, 0) + 1
        name = f"{base}{suffix}" if used[key] == 1 else f"{base}_{used[key]}{suffix}"
        result.append({"id": row["id"], "name": name})
    return result

def safe_filename(value, limit=60):
    """Turn a claim name into a safe file name stem for downloads."""
    text = _safe_part(value)[:limit].strip(" ._")
    return text or "报销单"
