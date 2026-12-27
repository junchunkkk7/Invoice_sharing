# 收票邮箱绑定：按用户保存邮箱地址与加密授权码，隔离不同账号和绑定版本。
import os
import secrets
from pathlib import Path
from tempfile import NamedTemporaryFile

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from flask import current_app
from pymysql import IntegrityError

from app.common.database import transaction


class BindingChanged(Exception):
    """另一个窗口已经更换或解除绑定。"""


class MailboxKeyError(Exception):
    """无法安全读取或写入邮箱凭据。"""


def _cipher(*, create=False):
    path = Path(current_app.instance_path) / "mailbox.key"
    try:
        if create and not path.exists():
            # 先写完临时文件再发布，多个进程同时首次绑定时只采用一把密钥。
            with NamedTemporaryFile(dir=path.parent, prefix=".mailbox-key-", delete=False) as tmp:
                tmp.write(AESGCM.generate_key(bit_length=256))
            try:
                os.link(tmp.name, path)
            except FileExistsError:
                pass
            finally:
                os.unlink(tmp.name)
        key = path.read_bytes()
        if len(key) != 32:
            raise MailboxKeyError
        return AESGCM(key)
    except OSError as error:
        raise MailboxKeyError from error


def _associated_data(owner, binding_id, email):
    return f"{owner}:{binding_id}:{email}".encode("ascii")


def load_binding(owner, *, include_code=False, expected_id=None):
    with transaction() as db:
        db.execute("SELECT binding_id, email, encrypted_code FROM user_mailbox WHERE owner_user_id=%s", (owner,))
        row = db.fetchone()
    if not row:
        return None
    binding_id = row["binding_id"]
    if expected_id is not None and binding_id != expected_id:
        raise BindingChanged
    binding = {"bindingId": binding_id, "email": row["email"]}
    if include_code:
        encrypted = row["encrypted_code"]
        aad = _associated_data(owner, binding_id, row["email"])
        try:
            binding["code"] = _cipher().decrypt(encrypted[:12], encrypted[12:], aad).decode("ascii")
        except (InvalidTag, ValueError) as error:
            raise MailboxKeyError from error
    return binding


def save_binding(owner, email, code, previous_id):
    binding_id = secrets.token_hex(16)
    nonce = secrets.token_bytes(12)
    aad = _associated_data(owner, binding_id, email)
    encrypted = nonce + _cipher(create=True).encrypt(nonce, code.encode("ascii"), aad)
    with transaction() as db:
        if previous_id is None:
            try:
                db.execute(
                    "INSERT INTO user_mailbox (owner_user_id, binding_id, email, encrypted_code) "
                    "VALUES (%s, %s, %s, %s)", (owner, binding_id, email, encrypted),
                )
            except IntegrityError as error:
                if error.args[0] == 1062:
                    raise BindingChanged from error
                raise
        else:
            db.execute(
                "UPDATE user_mailbox SET binding_id=%s, email=%s, encrypted_code=%s "
                "WHERE owner_user_id=%s AND binding_id=%s", (binding_id, email, encrypted, owner, previous_id),
            )
            if not db.rowcount:
                raise BindingChanged
    return {"email": email, "bindingId": binding_id}


def delete_binding(owner, binding_id):
    with transaction() as db:
        db.execute("DELETE FROM user_mailbox WHERE owner_user_id=%s AND binding_id=%s", (owner, binding_id))
        if not db.rowcount:
            db.execute("SELECT 1 FROM user_mailbox WHERE owner_user_id=%s", (owner,))
            if db.fetchone():
                raise BindingChanged
