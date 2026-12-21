# 收票邮箱接口：读取受支持邮箱的收件箱和可导入的发票附件。
import imaplib
import re
import ssl
from email import policy
from email.parser import BytesHeaderParser, BytesParser
from io import BytesIO
from pathlib import Path

from flask import jsonify, request, send_file

from app.invoices.document_ocr import DOCUMENT_EXTENSIONS

from . import bp
from ._shared import MAX_FILE_SIZE, _login_required

IMAP_HOSTS = {"qq.com": "imap.qq.com", "163.com": "imap.163.com"}
EMAIL_PATTERN = re.compile(r"[a-zA-Z0-9_.+-]{1,128}@[a-zA-Z0-9.-]{1,128}")
AUTH_CODE_PATTERN = re.compile(r"[!-~]{1,128}")
RECENT_LIMIT = 30
MAX_MESSAGE_SIZE = 24 * 1024 * 1024
IMAP_ID = re.compile(r"[1-9][0-9]{0,9}")


class MailboxError(Exception):
    def __init__(self, message, status):
        super().__init__(message)
        self.status = status


def _check_response(result):
    status, data = result
    if status != "OK":
        raise MailboxError("邮箱服务器未能读取收件箱，请稍后重试", 502)
    return data


def _recent_messages(client, count):
    if not count:
        return []
    first = max(1, count - RECENT_LIMIT + 1)
    rows = _check_response(client.fetch(
        f"{first}:{count}", "(UID BODY.PEEK[HEADER.FIELDS (SUBJECT FROM DATE)]<0.16384>)"
    ))
    messages = []
    for index, row in enumerate(rows):
        if not isinstance(row, tuple):
            continue
        # imaplib separates a FETCH literal from attributes that follow it.
        tail = rows[index + 1] if index + 1 < len(rows) else None
        attributes = row[0] + (b" " + tail if isinstance(tail, bytes) else b"")
        uid = re.search(rb"\bUID (\d+)\b", attributes)
        if not uid:
            continue
        header = BytesHeaderParser(policy=policy.default).parsebytes(row[1])
        messages.append({
            "uid": uid[1].decode("ascii"),
            "subject": str(header.get("Subject") or "无主题")[:300],
            "sender": str(header.get("From") or "未知发件人")[:300],
            "date": str(header.get("Date") or "")[:120],
        })
    return sorted(messages, key=lambda item: int(item["uid"]), reverse=True)


def _message_attachments(client, uid):
    rows = _check_response(client.uid("FETCH", uid, f"(BODY.PEEK[]<0.{MAX_MESSAGE_SIZE + 1}>)"))
    raw = next((row[1] for row in rows if isinstance(row, tuple)), None)
    if raw is None:
        raise MailboxError("这封邮件已不在收件箱，请重新同步", 404)
    if len(raw) > MAX_MESSAGE_SIZE:
        raise MailboxError("整封邮件超过 24 MB，无法读取附件", 413)

    message = BytesParser(policy=policy.default).parsebytes(raw)
    attachments = []
    for index, part in enumerate(message.walk()):
        if part.is_multipart():
            continue
        filename = (part.get_filename() or "").replace("\\", "/").rsplit("/", 1)[-1].strip()
        filename = "".join(character for character in filename if character.isprintable())
        if Path(filename).suffix.lower() not in DOCUMENT_EXTENSIONS:
            continue
        content = part.get_payload(decode=True)
        if content:
            attachments.append((index, filename, content))
    return attachments


def _read_mailbox(action, data):
    email = data.get("email")
    code = data.get("code")
    if not isinstance(email, str) or not EMAIL_PATTERN.fullmatch(email):
        raise MailboxError("请输入完整的邮箱地址", 400)
    host = IMAP_HOSTS.get(email.rsplit("@", 1)[1].lower())
    if not host:
        raise MailboxError("目前支持 QQ 邮箱和网易 163 邮箱", 400)
    if not isinstance(code, str) or not AUTH_CODE_PATTERN.fullmatch(code):
        raise MailboxError("请输入邮箱提供的客户端授权码", 400)

    uid = data.get("uid")
    version = data.get("uidValidity")
    attachment_id = data.get("attachmentId")
    if action in {"message", "attachment"}:
        if not all(isinstance(value, str) and IMAP_ID.fullmatch(value) for value in (uid, version)):
            raise MailboxError("邮件标识无效，请重新同步", 400)
    if action == "attachment" and (type(attachment_id) is not int or attachment_id < 0):
        raise MailboxError("附件标识无效", 400)

    with imaplib.IMAP4_SSL(host, ssl_context=ssl.create_default_context(), timeout=10) as client:
        try:
            # imaplib 的 LOGIN 会引用密码，邮箱地址已限定为安全的 IMAP atom。
            client.login(email, code)
        except imaplib.IMAP4.abort:
            raise
        except imaplib.IMAP4.error:
            raise MailboxError("邮箱授权失败，请确认已开启 IMAP 并检查客户端授权码", 422) from None

        if host == IMAP_HOSTS["163.com"]:
            _check_response(client.xatom("ID", '("name" "Piaojia" "vendor" "Piaojia")'))
        selected = _check_response(client.select("INBOX", readonly=True))
        if action == "connect":
            return jsonify({"email": email})
        _, validity = client.response("UIDVALIDITY")
        uid_validity = validity[0] if validity else None
        if not uid_validity or not uid_validity.isdigit():
            raise MailboxError("邮箱服务未返回有效的收件箱标识", 502)
        current_version = uid_validity.decode("ascii")
        if action == "sync":
            return jsonify({
                "uidValidity": current_version,
                "messages": _recent_messages(client, int(selected[0])),
            })
        if version != current_version:
            raise MailboxError("收件箱已更新，请重新同步再打开邮件", 409)

        attachments = _message_attachments(client, uid)
        if action == "message":
            return jsonify({"attachments": [
                {"id": index, "name": name, "size": len(content), "canImport": len(content) <= MAX_FILE_SIZE}
                for index, name, content in attachments
            ]})
        for index, name, content in attachments:
            if index == attachment_id:
                if len(content) > MAX_FILE_SIZE:
                    raise MailboxError("附件超过 10 MB", 413)
                return send_file(BytesIO(content), mimetype="application/octet-stream", as_attachment=True, download_name=name)
        raise MailboxError("找不到这份附件，请重新打开邮件", 404)


@bp.post("/api/user/mailbox/<any(connect,sync,message,attachment):action>")
@_login_required
def mailbox(action):
    data = request.get_json(silent=True)
    try:
        if not isinstance(data, dict):
            raise MailboxError("请提交有效的邮箱表单", 400)
        response = _read_mailbox(action, data)
    except MailboxError as error:
        response = jsonify({"error": str(error)})
        response.status_code = error.status
    except (OSError, imaplib.IMAP4.error):
        response = jsonify({"error": "暂时无法连接邮箱服务，请检查网络后重试"})
        response.status_code = 502
    response.cache_control.no_store = True
    return response
