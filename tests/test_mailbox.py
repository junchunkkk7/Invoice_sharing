# 收票邮箱测试：用模拟 IMAP 服务验证只读同步及附件读取边界。
import imaplib
import socket
import unittest
from email.message import EmailMessage
from unittest.mock import Mock, call, patch

from common.app_loader import load_project_app

create_app = load_project_app().create_app


class MailboxTests(unittest.TestCase):
    def setUp(self):
        self.app = create_app({"TESTING": True})
        self.client = self.app.test_client()
        with self.client.session_transaction() as session:
            session["username"] = "alice"
            session["user_id"] = 1
        save = patch("app.invoices.routes.mailbox.save_binding",
                     side_effect=lambda owner, email, code, previous: {"email": email, "bindingId": "a" * 32})
        self.save_binding = save.start()
        self.addCleanup(save.stop)
        self.credentials = {"email": "alice@163.com", "code": "client-code"}
        connection = patch("app.invoices.routes.mailbox.imaplib.IMAP4_SSL")
        self.connection = connection.start()
        self.addCleanup(connection.stop)
        self.imap = self.connection.return_value.__enter__.return_value
        self.imap.select.return_value = ("OK", [b"31"])
        self.imap.response.return_value = ("UIDVALIDITY", [b"88"])
        self.imap.xatom.return_value = ("OK", [None])

    def post(self, action, **values):
        return self.client.post(f"/api/user/mailbox/{action}", json={**self.credentials, **values})

    def test_connection_checks_session_and_provider(self):
        anonymous = self.app.test_client()
        self.assertEqual(anonymous.post("/api/user/mailbox/connect", json=self.credentials).status_code, 401)
        self.assertEqual(self.post("connect", email="alice@example.com").status_code, 400)
        self.connection.assert_not_called()
        response = self.post("connect")
        self.assertEqual(response.json, {"email": "alice@163.com", "bindingId": "a" * 32})
        self.save_binding.assert_called_once_with(1, "alice@163.com", "client-code", None)
        self.assertTrue(response.cache_control.no_store)
        self.assertEqual(self.connection.call_args.args, ("imap.163.com",))
        self.assertTrue(self.connection.call_args.kwargs["ssl_context"].check_hostname)
        self.imap.assert_has_calls([
            call.login("alice@163.com", "client-code"),
            call.xatom("ID", '("name" "Piaojia" "version" "1.0" "vendor" "Piaojia")'),
            call.select("INBOX", readonly=True),
        ])

    def test_authorization_error_does_not_echo_code(self):
        self.imap.login.side_effect = imaplib.IMAP4.error("server text contains client-code")
        response = self.post("connect", email="123@qq.com")
        self.assertEqual(response.status_code, 422)
        self.assertNotIn(b"client-code", response.data)
        self.save_binding.assert_not_called()

    def test_pasted_authorization_code_preserves_case_and_drops_spaces(self):
        response = self.post("connect", email=" alice@163.com ", code=" AbC1 2345\u00a0Def6\u200b7890 ")
        self.assertEqual(response.status_code, 200)
        self.imap.login.assert_called_once_with("alice@163.com", "AbC12345Def67890")
        self.assertNotIn(b"AbC1", response.data)

    def test_invalid_code_does_not_contact_imap(self):
        for code in (" \u200b ", "bad\r\ncode", None, "A" * 129):
            self.assertEqual(self.post("connect", code=code).status_code, 400)
        self.connection.assert_not_called()

    def test_login_failures_give_safe_guidance_without_retrying(self):
        cases = [
            (b"[AUTHENTICATIONFAILED] LOGIN failed", 422, "主账号"),
            (b"[EXPIRED] Login refused", 422, "已过期"),
            (b"ERR.LOGIN.PERMDENY", 422, "IMAP"),
            (b"Too many attempts", 429, "次数"),
            (b"[UNAVAILABLE] Try later", 502, "稍后重试"),
            (b"Unsafe Login", 422, "安全提醒"),
        ]
        for reason, status, hint in cases:
            with self.subTest(reason=reason):
                self.imap.login.reset_mock()
                self.imap.login.side_effect = imaplib.IMAP4.error(reason + b" client-code")
                response = self.post("connect")
                self.assertEqual(response.status_code, status)
                self.assertIn(hint, response.json["error"])
                self.assertNotIn(b"client-code", response.data)
                self.imap.login.assert_called_once()
                self.imap.select.assert_not_called()

    def test_netease_rejection_mentions_imap_service_and_authorization_code(self):
        self.imap.login.side_effect = imaplib.IMAP4.error(b"LOGIN Login error or password error")
        response = self.post("connect")
        self.assertEqual(response.status_code, 422)
        message = response.json["error"]
        self.assertIn("主账号", message)
        self.assertIn("IMAP/SMTP", message)
        self.assertIn("16 位", message)

    def test_netease_production_client_prefers_ipv4(self):
        from app.invoices.routes import mailbox as mailbox_routes
        addresses = [
            (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("117.135.214.13", 993)),
            (socket.AF_INET, socket.SOCK_STREAM, 6, "", ("117.135.214.18", 993)),
        ]
        first, second = Mock(), Mock()
        first.connect.side_effect = OSError("blocked")
        client = object.__new__(mailbox_routes._IPv4IMAP4_SSL)
        client.host, client.port, client.ssl_context = "imap.163.com", 993, Mock()
        with patch.object(mailbox_routes.socket, "getaddrinfo", return_value=addresses) as getaddrinfo, \
                patch.object(mailbox_routes.socket, "socket", side_effect=[first, second]):
            wrapped = client._create_socket(10)
        getaddrinfo.assert_called_once_with("imap.163.com", 993, socket.AF_INET, socket.SOCK_STREAM)
        self.assertTrue(first.close.called)
        second.connect.assert_called_once_with(("117.135.214.18", 993))
        second.settimeout.assert_called_once_with(10)
        client.ssl_context.wrap_socket.assert_called_once_with(second, server_hostname="imap.163.com")
        self.assertIs(wrapped, client.ssl_context.wrap_socket.return_value)

    def test_netease_route_uses_ipv4_client_when_not_mocked(self):
        from app.invoices.routes import mailbox as mailbox_routes
        with patch.object(mailbox_routes.imaplib, "IMAP4_SSL", mailbox_routes._DEFAULT_IMAP4_SSL), \
                patch.object(mailbox_routes, "_IPv4IMAP4_SSL") as ipv4_client:
            client_class = mailbox_routes._imap_client_class("imap.163.com")
            qq_class = mailbox_routes._imap_client_class("imap.qq.com")
        self.assertIs(client_class, ipv4_client)
        self.assertIs(qq_class, mailbox_routes._DEFAULT_IMAP4_SSL)

    def test_netease_identification_and_inbox_denial_are_separate(self):
        self.imap.xatom.return_value = ("NO", [b"Not accepted"])
        response = self.post("connect")
        self.assertIn("客户端标识", response.json["error"])
        self.imap.select.assert_not_called()
        self.imap.xatom.return_value = ("OK", [None])
        self.imap.select.return_value = ("NO", [b"EXAMINE Unsafe Login"])
        response = self.post("connect")
        self.assertIn("拦截了客户端收信", response.json["error"])

    def test_qq_skips_netease_identification(self):
        response = self.post("connect", email="123@qq.com")
        self.assertEqual(response.status_code, 200)
        self.imap.xatom.assert_not_called()
        self.imap.select.assert_called_once_with("INBOX", readonly=True)

    def test_sync_limits_recent_headers_and_uses_uid(self):
        self.imap.fetch.return_value = ("OK", [
            (b"2 (UID 42 BODY[HEADER.FIELDS (SUBJECT FROM DATE)]<0> {25}", b"Subject: Previous\r\n\r\n"), b")",
            (b"31 (BODY[HEADER.FIELDS (SUBJECT FROM DATE)]<0> {25}", b"Subject: Invoice\r\n\r\n"), b" UID 99)",
        ])
        response = self.post("sync")
        self.assertEqual(response.json["uidValidity"], "88")
        self.assertEqual([(item["uid"], item["subject"]) for item in response.json["messages"]],
                         [("99", "Invoice"), ("42", "Previous")])
        sequence, fields = self.imap.fetch.call_args.args
        self.assertEqual(sequence, "2:31")
        self.assertIn("BODY.PEEK[HEADER.FIELDS", fields)

    def test_attachment_import_and_changed_inbox(self):
        message = EmailMessage()
        message.set_content("发票见附件")
        message.add_attachment(b"%PDF-example", maintype="application", subtype="pdf", filename="电子发票.pdf")
        message.add_attachment(b"ignore", maintype="application", subtype="zip", filename="archive.zip")
        self.imap.uid.return_value = ("OK", [(b"8 (BODY[]<0> {10}", message.as_bytes()), b")"])
        self.assertEqual(self.post("message", uid="99", uidValidity="87").status_code, 409)
        self.imap.uid.assert_not_called()

        response = self.post("message", uid="99", uidValidity="88")
        self.assertEqual(response.json["attachments"], [
            {"id": 2, "name": "电子发票.pdf", "size": 12, "canImport": True},
        ])
        response = self.post("attachment", uid="99", uidValidity="88", attachmentId=2)
        self.assertEqual(response.data, b"%PDF-example")
        self.assertTrue(response.cache_control.no_store)
        self.assertTrue(response.headers["Content-Disposition"].startswith("attachment;"))
        self.assertEqual(self.imap.uid.call_args.args[:2], ("FETCH", "99"))
        self.assertIn("BODY.PEEK[]<0.", self.imap.uid.call_args.args[2])

    def test_oversize_message_fetch_is_rejected(self):
        self.imap.uid.return_value = ("OK", [(b"8 (BODY[]<0> {4}", b"data"), b")"])
        with patch("app.invoices.routes.mailbox.MAX_MESSAGE_SIZE", 3):
            response = self.post("message", uid="99", uidValidity="88")
        self.assertEqual(response.status_code, 413)
