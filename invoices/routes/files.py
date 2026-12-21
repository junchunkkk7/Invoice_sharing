# 文件下载路由模块：提供个人发票原件的鉴权下载和 PDF 内嵌预览入口。
from pathlib import Path

from flask import current_app, jsonify, request, send_from_directory

from app.invoices.storage import user_invoice_folder

from . import bp
from . import _shared as shared


@bp.get("/api/user/invoices/<invoice_id>/file")
@shared._login_required
def user_invoice_file(invoice_id):
    try:
        owner_user_id = shared._current_user_id()
        shared._ensure_user_invoice_table()
        rows = shared._query(
            "SELECT stored_name, original_name, mime_type FROM user_invoice "
            "WHERE id = %s AND owner_user_id = %s AND deleted_at IS NULL",
            (invoice_id, owner_user_id),
        )
        if not isinstance(rows, list):
            raise RuntimeError("Could not find personal invoice file")
    except Exception:
        current_app.logger.exception("Could not load personal invoice file")
        return jsonify({"error": "发票文件暂时无法读取"}), 503
    if not rows:
        return jsonify({"error": "没有找到这张个人发票"}), 404

    invoice = rows[0]
    return send_from_directory(
        user_invoice_folder(owner_user_id),
        invoice["stored_name"],
        mimetype=invoice["mime_type"],
        as_attachment=(request.args.get("preview") != "1"
                       or Path(invoice["stored_name"]).suffix.lower() in shared.DOWNLOAD_ONLY_EXTENSIONS),
        download_name=invoice["original_name"],
        max_age=0,
    )