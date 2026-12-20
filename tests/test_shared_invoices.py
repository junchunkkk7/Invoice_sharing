import io
import sys
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch


sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from app import create_app
from app.tests.invoice_fixture import InvoiceFixture


class SharedInvoiceApiTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.database = InvoiceFixture(self)
        self.app = create_app(
            {
                "TESTING": True,
                "SECRET_KEY": "test-secret",
                "INVOICE_UPLOAD_FOLDER": self.temp_dir.name,
            }
        )
        self.addCleanup(self.temp_dir.cleanup)

    def logged_in_client(self, username):
        client = self.app.test_client()
        with client.session_transaction() as user_session:
            user_session["username"] = username
        return client

    def test_invoice_uploaded_by_one_user_is_visible_to_another(self):
        uploader = self.logged_in_client("alice")
        response = uploader.post(
            "/api/invoices",
            data={
                "file": (io.BytesIO(b"image bytes"), "发票样例.png"),
                "scope": "all",
                "date": "2026-05-05",
                "amount": "295.00",
                "seller": "郑立萍（个人）",
                "buyer": "广州粤色满园餐饮管理有限公司",
                "goods": "餐饮服务*餐费",
                "category": "餐饮费",
            },
            content_type="multipart/form-data",
        )

        self.assertEqual(response.status_code, 201)
        invoice_id = response.json["invoice"]["id"]
        viewer = self.logged_in_client("bob")
        listing = viewer.get("/api/invoices")

        self.assertEqual(listing.status_code, 200)
        self.assertEqual(len(listing.json["invoices"]), 1)
        invoice = listing.json["invoices"][0]
        self.assertEqual(invoice["id"], invoice_id)
        self.assertEqual(invoice["date"], "2026-05-05")
        self.assertEqual(invoice["amount"], 295.0)
        self.assertEqual(invoice["seller"], "郑立萍（个人）")
        self.assertEqual(invoice["buyer"], "广州粤色满园餐饮管理有限公司")
        self.assertEqual(invoice["goods"], "餐饮服务*餐费")
        self.assertEqual(invoice["category"], "餐饮费")

        file_response = viewer.get(invoice["file_url"])
        self.assertEqual(file_response.status_code, 200)
        self.assertEqual(file_response.data, b"image bytes")
        file_response.close()

    def test_scope_must_be_explicit(self):
        uploader = self.logged_in_client("alice")
        for scope in (None, "selected"):
            data = {"file": (io.BytesIO(b"sample"), "receipt.jpg"), "date": "2026-05-05",
                    "seller": "卖方", "category": "其他", "amount": "1.00"}
            if scope:
                data["scope"] = scope
            self.assertEqual(uploader.post("/api/invoices", data=data).status_code, 400)
        self.assertFalse(list(Path(self.temp_dir.name).iterdir()))

    def test_shared_invoice_api_requires_login(self):
        response = self.app.test_client().get("/api/invoices")
        self.assertEqual(response.status_code, 401)

    def test_login_creates_a_session_for_shared_invoice_access(self):
        client = self.app.test_client()
        with patch(
            "app.auth.routes.con_my_sql",
            return_value=[{"username": "alice", "password": "secret"}],
        ):
            response = client.post(
                "/login",
                data={"username": "alice", "password": "secret"},
            )
        self.assertEqual(response.status_code, 302)
        with client.session_transaction() as user_session:
            self.assertEqual(user_session.get("username"), "alice")

    def test_upload_rejects_unsupported_extension(self):
        uploader = self.logged_in_client("alice")
        response = uploader.post(
            "/api/invoices",
            data={"file": (io.BytesIO(b"text"), "invoice.txt")},
            content_type="multipart/form-data",
        )
        self.assertEqual(response.status_code, 400)


if __name__ == "__main__":
    unittest.main()
