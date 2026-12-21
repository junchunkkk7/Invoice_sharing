# 分类路由模块：提供分类列表、分类新增修改删除以及一键去重接口。
from flask import abort, jsonify, request
from pymysql import IntegrityError

from app.invoices import settings

from . import bp
from . import _shared as shared


@bp.get("/api/user/categories")
@shared._personal
def list_categories(owner):
    shared._ensure_category_table()
    return jsonify(categories=settings.categories(shared._query, owner))


@bp.post("/api/user/categories")
@bp.patch("/api/user/categories/<category_id>")
@bp.delete("/api/user/categories/<category_id>")
@shared._personal
def manage_category(owner, category_id=None):
    shared._ensure_category_table()
    deleting = request.method == "DELETE"
    try:
        category = settings.save_category(
            owner, category_id, None if deleting else shared._body(), deleting
        )
    except IntegrityError as error:
        if error.args[0] != 1062:
            raise
        abort(409, "已有同名分类")
    if deleting:
        return jsonify(deleted=True)
    return jsonify(category=category), 201 if category_id is None else 200


@bp.post("/api/user/invoices/deduplicate")
@shared._personal
def deduplicate_invoices(owner):
    return jsonify(removed=settings.remove_duplicates(owner))