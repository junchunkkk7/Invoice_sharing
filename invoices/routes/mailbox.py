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
CODE_SPACING = re.compile(r"[ \t\u00a0\u200b\u202f\u3000\ufeff]")
NETEASE_CLIENT_ID = '("name" "Piaojia" "version" "1.0" "vendor" "Piaojia")'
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


def _login_error(error, host):
    # 只匹配服务器的错误标识，响应中不回显可能包含账号或授权码的原文。
    reason = str(error).upper()
    if "TOO MANY" in reason or "LOGIN.FREQ" in reason or "RATE LIMIT" in reason:
        return MailboxError("邮箱服务暂时限制了登录次数，请稍后再试", 429)
    if "[UNAVAILABLE]" in reason or "LOGIN COMMAND ERROR: BAD" in reason:
        return MailboxError("邮箱服务器暂时无法处理登录请求，请稍后重试", 502)
    if "[EXPIRED]" in reason:
        return MailboxError("邮箱登录凭据已过期，请在邮箱网页版生成新的客户端授权码", 422)
    if "UNSAFE LOGIN" in reason or "ACCOUNT LOCKED" in reason or "LOGIN.IPDENY" in reason:
        return MailboxError("邮箱服务拦截了本次登录，请在邮箱网页版查看安全提醒并完成验证", 422)
    if "LOGIN.PERMDENY" in reason or "IMAP DISABLED" in reason or "IMAP NOT ENABLED" in reason:
        return MailboxError("此账号未获准使用 IMAP，请在邮箱网页版检查 IMAP 服务是否已开启", 422)
    if host == IMAP_HOSTS["163.com"]:
        return MailboxError(
            "网易拒绝了登录。请在「设置 → 账号与邮箱中心」核对主账号，"
            "再用该账号在「POP3/SMTP/IMAP」中新增授权密码。", 422
        )
    return MailboxError("QQ 邮箱拒绝了登录，请确认已开启 IMAP 并使用该邮箱生成的客户端授权码", 422)


def _open_inbox(client, host, email, code) -> int:
    try:
        client.login(email, code)
    except imaplib.IMAP4.abort:
        raise
    except imaplib.IMAP4.error as error:
        raise _login_error(error, host) from None

    # 网易要求在认证后、打开收件箱前声明客户端身份。
    if host == IMAP_HOSTS["163.com"]:
        status, _ = client.xatom("ID", NETEASE_CLIENT_ID)
        if status != "OK":
            raise MailboxError("已登录，但网易未接受票夹的客户端标识，请稍后重试", 502)
    status, data = client.select("INBOX", readonly=True)
    if status != "OK":
        if "UNSAFE LOGIN" in str(data).upper():
            raise MailboxError("邮箱已验证账号，但拦截了客户端收信。请在网页版查看安全提醒。", 422)
        raise MailboxError("登录成功，但无法打开收件箱，请检查 IMAP 访问权限", 502)
    count = data[0] if data else None
    if not count or not count.isdigit():
        raise MailboxError("邮箱服务器未返回有效的邮件数量，请重新连接", 502)
    return int(count)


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
    if isinstance(email, str):
        email = email.strip()
    if not isinstance(email, str) or not EMAIL_PATTERN.fullmatch(email):
        raise MailboxError("请输入完整的邮箱地址", 400)
    host = IMAP_HOSTS.get(email.rsplit("@", 1)[1].lower())
    if not host:
        raise MailboxError("目前支持 QQ 邮箱和网易 163 邮箱", 400)
    if isinstance(code, str):
        code = CODE_SPACING.sub("", code)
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
        message_count = _open_inbox(client, host, email, code)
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
                "messages": _recent_messages(client, message_count),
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
