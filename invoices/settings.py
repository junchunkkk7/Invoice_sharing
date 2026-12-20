import uuid

from flask import abort

from app.common.database import transaction
from app.invoices.library import clean_text


SYSTEM_CATEGORIES = ("差旅费", "餐饮费", "邮寄费", "通讯费", "租赁费", "福利费", "生活费", "材料费", "日杂费", "交通费")


def categories(query, owner):
    system = [{"id": None, "name": name, "rule": "", "system": True} for name in SYSTEM_CATEGORIES]
    custom = query("SELECT id, name, rule FROM invoice_category WHERE owner_user_id = %s ORDER BY name, id", (owner,))
    return system + [{**row, "system": False} for row in custom]


def save_category(owner, category_id, data, deleting):
    with transaction() as db:
        previous = None
        if category_id is not None:
            db.execute("SELECT name FROM invoice_category WHERE id = %s AND owner_user_id = %s FOR UPDATE",
                       (category_id, owner))
            previous = db.fetchone()
            if previous is None:
                abort(404, "未找到可编辑的分类")
        if deleting:
            db.execute("DELETE FROM invoice_category WHERE id = %s AND owner_user_id = %s", (category_id, owner))
            return None

        name = clean_text(data.get("name", ""), 80)
        rule = clean_text(data.get("rule", ""), 200)
        if not name:
            raise ValueError("请输入分类名称")
        if name in (*SYSTEM_CATEGORIES, "其他"):
            abort(409, "该分类名称已被保留")
        if previous is None:
            category_id = uuid.uuid4().hex
            db.execute("INSERT INTO invoice_category (id, owner_user_id, name, rule) VALUES (%s, %s, %s, %s)",
                       (category_id, owner, name, rule))
        else:
            db.execute("UPDATE invoice_category SET name = %s, rule = %s WHERE id = %s AND owner_user_id = %s",
                       (name, rule, category_id, owner))
            if previous["name"] != name:
                db.execute("UPDATE user_invoice SET category = %s WHERE owner_user_id = %s AND category = %s",
                           (name, owner, previous["name"]))
    return {"id": category_id, "name": name, "rule": rule, "system": False}


def remove_duplicates(owner):
    with transaction() as db:
        db.execute("""SELECT id, invoice_number, invoice_date, amount, seller, claim_id
                      FROM user_invoice
                      WHERE owner_user_id = %s AND deleted_at IS NULL AND invoice_number <> ''
                      ORDER BY claim_id IS NULL, uploaded_at, id FOR UPDATE""", (owner,))
        seen = set()
        duplicates = []
        for row in db.fetchall():
            key = (row["invoice_number"].strip(), row["invoice_date"], row["amount"], row["seller"].strip())
            if key[0] and key in seen and row["claim_id"] is None:
                duplicates.append(row["id"])
            seen.add(key)
        removed = 0
        for start in range(0, len(duplicates), 500):
            ids = duplicates[start:start + 500]
            placeholders = ", ".join(["%s"] * len(ids))
            removed += db.execute(
                "UPDATE user_invoice SET deleted_at = NOW() WHERE owner_user_id = %s "
                f"AND deleted_at IS NULL AND claim_id IS NULL AND id IN ({placeholders})", (owner, *ids),
            )
        return removed
