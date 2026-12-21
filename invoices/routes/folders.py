# 文件夹路由模块：提供个人文件夹的新建、重命名和删除接口。
import uuid

from flask import abort, jsonify, request

from app.invoices.library import clean_text

from . import bp
from . import _shared as shared


@bp.route("/api/user/folders", methods=["POST"])
@bp.route("/api/user/folders/<folder_id>", methods=["PATCH", "DELETE"])
@shared._personal
def manage_folder(owner, folder_id=None):
    if folder_id and not shared._query("SELECT id FROM invoice_folder WHERE id = %s AND owner_user_id = %s",
                                       (folder_id, owner)):
        abort(404, "文件夹不存在")
    if request.method == "DELETE":
        shared._query("DELETE FROM invoice_folder WHERE id = %s AND owner_user_id = %s", (folder_id, owner))
        return jsonify(deleted=True)
    data = shared._body()
    name = clean_text(data.get("name", ""), 60)
    icon = clean_text(data.get("icon", "folder"), 32)
    if not name:
        abort(400, "请输入文件夹名称")
    if shared._query("SELECT id FROM invoice_folder WHERE owner_user_id = %s AND name = %s AND id <> %s",
                     (owner, name, folder_id or "")):
        abort(409, "已有同名文件夹")
    if folder_id:
        shared._query("UPDATE invoice_folder SET name = %s, icon = %s WHERE id = %s AND owner_user_id = %s",
                      (name, icon, folder_id, owner))
    else:
        folder_id = uuid.uuid4().hex
        shared._query("INSERT INTO invoice_folder (id, owner_user_id, name, icon) VALUES (%s, %s, %s, %s)",
                      (folder_id, owner, name, icon))
    return jsonify(folder={"id": folder_id, "name": name, "icon": icon})