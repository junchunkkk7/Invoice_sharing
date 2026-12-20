import io
from datetime import datetime
import sys
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch


PROJECT_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT_ROOT))

from app_loader import load_project_app

create_app = load_project_app().create_app


class FakeInvoiceDatabase:
    def __init__(self):
        self.rows = {}

    def query(self, sql, params=()):
        normalized = " ".join(sql.split())
        if normalized.startswith(
            "SELECT user_id FROM `user` WHERE user_id = %s AND account_status = 'ACTIVE'"
        ):
            return [{"user_id": params[0]}] if params[0] in (1, 2) else []
        if normalized.startswith("CREATE TABLE"):
            return 0
        if normalized.startswith("INSERT INTO shared_invoice"):
            (
                invoice_id,
                original_name,
                stored_name,
                mime_type,
                invoice_date,
                amount,
                seller,
                buyer,
                goods,
                category,
                uploaded_by,
            ) = params
            self.rows[invoice_id] = {
                "id": invoice_id,
                "original_name": original_name,
                "stored_name": stored_name,
                "mime_type": mime_type,
                "invoice_date": invoice_date,
                "amount": amount,
                "seller": seller,
                "buyer": buyer,
                "goods": goods,
                "category": category,
                "uploaded_by": uploaded_by,
                "uploaded_at": datetime(2026, 12, 15, 8, 30),
            }
            return 1
        if "WHERE id = %s" in normalized:
            row = self.rows.get(params[0])
            if not row:
                return []
            return [{key: row[key] for key in ("stored_name", "original_name", "mime_type")}]
        if normalized.startswith("SELECT id, original_name"):
            return sorted(self.rows.values(), key=lambda row: row["uploaded_at"], reverse=True)
        raise AssertionError(f"Unexpected SQL: {normalized}")


class SharedInvoiceApiTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.database = FakeInvoiceDatabase()
        self.app = create_app(
            {
                "TESTING": True,
                "SECRET_KEY": "test-secret",
                "INVOICE_UPLOAD_FOLDER": self.temp_dir.name,
            }
        )
        self.db_patch = patch("app.invoices.routes.con_my_sql", side_effect=self.database.query)
        self.db_patch.start()
        self.addCleanup(self.db_patch.stop)
        self.addCleanup(self.temp_dir.cleanup)

    def logged_in_client(self, username):
        client = self.app.test_client()
        user_id = {"alice": 1, "bob": 2}[username]
        with client.session_transaction() as user_session:
            user_session["user_id"] = user_id
            user_session["username"] = username
        return client

    def test_invoice_uploaded_by_one_user_is_visible_to_another(self):
        uploader = self.logged_in_client("alice")
        response = uploader.post(
            "/api/invoices",
            data={
                "file": (io.BytesIO(b"image bytes"), "发票样例.png"),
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

    def test_shared_invoice_api_requires_login(self):
        response = self.app.test_client().get("/api/invoices")
        self.assertEqual(response.status_code, 401)

    def test_login_creates_a_session_for_shared_invoice_access(self):
        client = self.app.test_client()
        with patch(
            "app.auth.routes.service.authenticate_user",
            return_value={
                "user_id": 1,
                "login_name": "alice",
                "display_name": "Alice",
                "role": "USER",
                "account_status": "ACTIVE",
            },
        ):
            response = client.post(
                "/login",
                data={"username": "alice", "password": "secret"},
            )
        self.assertEqual(response.status_code, 302)
        self.assertTrue(response.headers["Location"].endswith("/index"))
        with client.session_transaction() as user_session:
            self.assertEqual(user_session.get("user_id"), 1)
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
