# 收票邮箱测试：用模拟 IMAP 服务验证只读同步及附件读取边界。
import imaplib
import unittest
from email.message import EmailMessage
from unittest.mock import call, patch

from common.app_loader import load_project_app

create_app = load_project_app().create_app


class MailboxTests(unittest.TestCase):
    def setUp(self):
        self.app = create_app({"TESTING": True})
        self.client = self.app.test_client()
        with self.client.session_transaction() as session:
            session["username"] = "alice"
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
        self.assertEqual(response.json, {"email": "alice@163.com"})
        self.assertTrue(response.cache_control.no_store)
        self.assertEqual(self.connection.call_args.args, ("imap.163.com",))
        self.assertTrue(self.connection.call_args.kwargs["ssl_context"].check_hostname)
        self.imap.assert_has_calls([
            call.login("alice@163.com", "client-code"),
            call.xatom("ID", '("name" "Piaojia" "vendor" "Piaojia")'),
            call.select("INBOX", readonly=True),
        ])

    def test_authorization_error_does_not_echo_code(self):
        self.imap.login.side_effect = imaplib.IMAP4.error("server text contains client-code")
        response = self.post("connect", email="123@qq.com")
        self.assertEqual(response.status_code, 422)
        self.assertNotIn(b"client-code", response.data)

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
