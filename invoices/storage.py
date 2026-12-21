"""Per-user invoice file storage paths.

Each owner gets an isolated directory under ``INVOICE_UPLOAD_FOLDER``:
``user_<owner_user_id>/`` for invoice originals and
``user_<owner_user_id>/attachments/`` for attachments.
"""

from pathlib import Path

from flask import abort, current_app


def _owner_id(owner):
    try:
        owner_id = int(owner)
    except (TypeError, ValueError):
        abort(404, "未找到发票文件")
    if owner_id <= 0:
        abort(404, "未找到发票文件")
    return owner_id


def _stored_file(folder, stored_name):
    if (not isinstance(stored_name, str) or not stored_name
            or Path(stored_name).name != stored_name):
        abort(404, "未找到发票文件")
    directory = Path(folder).resolve()
    target = (directory / stored_name).resolve()
    if target.parent != directory:
        abort(404, "未找到发票文件")
    return target


def user_invoice_folder(owner):
    root = Path(current_app.config["INVOICE_UPLOAD_FOLDER"]).resolve()
    folder = (root / f"user_{_owner_id(owner)}").resolve()
    if folder.parent != root:
        abort(404, "未找到发票文件")
    return folder


def ensure_user_invoice_folder(owner):
    folder = user_invoice_folder(owner)
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def user_attachments_folder(owner):
    return user_invoice_folder(owner) / "attachments"


def ensure_user_attachments_folder(owner):
    folder = user_attachments_folder(owner)
    folder.mkdir(parents=True, exist_ok=True)
    return folder


def user_invoice_path(owner, stored_name):
    return _stored_file(user_invoice_folder(owner), stored_name)


def user_attachment_path(owner, stored_name):
    return _stored_file(user_attachments_folder(owner), stored_name)