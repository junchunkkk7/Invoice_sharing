from datetime import datetime
from decimal import Decimal
import io
from pathlib import Path
import sys
import tempfile
import unittest
from urllib.parse import unquote
from unittest.mock import patch


PROJECT_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT_ROOT))

from app_loader import load_project_app

create_app = load_project_app().create_app
from app.invoices.ocr import recognize_invoice_fields
from app.invoices.routes import _query


class FakeUserInvoiceDatabase:
    def __init__(self):
        self.users = {"alice": 1, "bob": 2}
        self.rows = {}
        self.shared = {}

    def query(self, sql, params=()):
        normalized = " ".join(sql.split())
        if normalized.startswith("CREATE TABLE"):
            return 0
        if normalized.startswith(
            "SELECT user_id FROM `user` WHERE user_id = %s AND account_status = 'ACTIVE'"
        ):
            user_id = params[0]
            return [{"user_id": user_id}] if user_id in self.users.values() else []
        if normalized.startswith("INSERT INTO user_invoice"):
            (
                invoice_id,
                owner_user_id,
                original_name,
                stored_name,
                mime_type,
                file_size_bytes,
                invoice_date,
                amount,
                seller,
                buyer,
                goods,
                category,
            ) = params
            self.rows[invoice_id] = {
                "id": invoice_id,
                "owner_user_id": owner_user_id,
                "original_name": original_name,
                "stored_name": stored_name,
                "mime_type": mime_type,
                "file_size_bytes": file_size_bytes,
                "invoice_date": invoice_date,
                "amount": Decimal(amount),
                "seller": seller,
                "buyer": buyer,
                "goods": goods,
                "category": category,
                "uploaded_at": datetime(2026, 12, 16, 10, 30),
            }
            return 1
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
            source = self.rows[invoice_id]
            self.shared[invoice_id] = {
                "id": invoice_id,
                "original_name": original_name,
                "stored_name": stored_name,
                "mime_type": mime_type,
                "invoice_date": invoice_date,
                "amount": Decimal(amount),
                "seller": seller,
                "buyer": buyer,
                "goods": goods,
                "category": category,
                "uploaded_by": uploaded_by,
                "uploaded_at": source["uploaded_at"],
            }
            return 1
        if normalized.startswith("SELECT id FROM shared_invoice WHERE id = %s"):
            invoice = self.shared.get(params[0])
            return [{"id": invoice["id"]}] if invoice else []
        if normalized.startswith("SELECT id, original_name, stored_name, mime_type, invoice_date") and "FROM user_invoice" in normalized:
            row = self.rows.get(params[0])
            if not row or row["owner_user_id"] != params[1]:
                return []
            return [row.copy()]
        if "WHERE id = %s AND owner_user_id = %s" in normalized:
            row = self.rows.get(params[0])
            if not row or row["owner_user_id"] != params[1]:
                return []
            return [
                {
                    key: row[key]
                    for key in ("stored_name", "original_name", "mime_type")
                }
            ]
        if normalized.startswith("SELECT user_invoice.id,"):
            return sorted(
                [
                    {
                        **{key: value for key, value in row.items() if key != "owner_user_id"},
                        "is_shared": row["id"] in self.shared,
                    }
                    for row in self.rows.values()
                    if row["owner_user_id"] == params[0]
                ],
                key=lambda row: (row["uploaded_at"], row["id"]),
                reverse=True,
            )
        if normalized.startswith("SELECT id, original_name, mime_type, invoice_date") and "FROM shared_invoice" in normalized:
            return sorted(
                [row.copy() for row in self.shared.values()],
                key=lambda row: (row["uploaded_at"], row["id"]),
                reverse=True,
            )
        if normalized.startswith("SELECT stored_name, original_name, mime_type FROM shared_invoice"):
            row = self.shared.get(params[0])
            return [
                {key: row[key] for key in ("stored_name", "original_name", "mime_type")}
            ] if row else []
        raise AssertionError(f"Unexpected SQL: {normalized}")


class InvoiceOCRTests(unittest.TestCase):
    def test_database_query_normalizes_empty_and_nonempty_tuple_results(self):
        with patch("app.invoices.routes.con_my_sql", return_value=()):
            self.assertEqual(_query("SELECT id FROM any_table"), [])
        with patch(
            "app.invoices.routes.con_my_sql",
            return_value=({"id": 1}, {"id": 2}),
        ):
            self.assertEqual(_query("SELECT id FROM any_table"), [{"id": 1}, {"id": 2}])

    def test_sample_images_extract_expected_invoice_fields(self):
        expected = {
            "发票案例1.jpg": {
                "invoice_date": "2026-05-05",
                "amount": "295.00",
                "seller": "广州粤色满园餐饮管理有限公司",
                "buyer": "郑立萍（个人）",
            },
            "发票案例2.jpg": {
                "invoice_date": "2025-03-06",
                "amount": "5000.00",
                "seller": "长沙煜盛二手车服务有限公司",
                "buyer": "夏婷婷（个人）",
            },
            "发票案例3.jpg": {
                "invoice_date": "2026-09-08",
                "amount": "1438.60",
                "seller": "周大福珠宝金行（深圳）有限公司",
                "buyer": "李莎",
            },
        }

        for filename, expected_fields in expected.items():
            with self.subTest(filename=filename):
                result = recognize_invoice_fields((PROJECT_ROOT / filename).read_bytes())
                for field, value in expected_fields.items():
                    self.assertEqual(result["fields"][field], value)
                self.assertTrue(result["raw_text"])

    def test_personal_ocr_save_list_and_download_flow(self):
        with tempfile.TemporaryDirectory() as upload_folder:
            database = FakeUserInvoiceDatabase()
            app = create_app(
                {
                    "TESTING": True,
                    "SECRET_KEY": "test-secret",
                    "INVOICE_UPLOAD_FOLDER": upload_folder,
                }
            )
            db_patch = patch(
                "app.invoices.routes.con_my_sql", side_effect=database.query
            )
            db_patch.start()
            self.addCleanup(db_patch.stop)

            alice = app.test_client()
            with alice.session_transaction() as user_session:
                user_session["user_id"] = 1
                user_session["username"] = "alice"

            sample_path = PROJECT_ROOT / "发票案例1.jpg"
            response = alice.post(
                "/api/invoices/recognize",
                data={
                    "file": (
                        io.BytesIO(sample_path.read_bytes()),
                        sample_path.name,
                    )
                },
                content_type="multipart/form-data",
            )
            self.assertEqual(response.status_code, 200)
            recognized = response.json["fields"]
            self.assertEqual(recognized["amount"], "295.00")

            response = alice.post(
                "/api/user/invoices",
                data={
                    "file": (
                        io.BytesIO(sample_path.read_bytes()),
                        sample_path.name,
                    ),
                    "invoice_date": recognized["invoice_date"],
                    "amount": recognized["amount"],
                    "seller": recognized["seller"],
                    "buyer": recognized["buyer"],
                    "goods": recognized["goods"],
                    "category": recognized["category"],
                },
                content_type="multipart/form-data",
            )
            self.assertEqual(response.status_code, 201)
            invoice = response.json["invoice"]
            self.assertEqual(invoice["name"], sample_path.name)
            self.assertTrue((Path(upload_folder) / next(iter(database.rows.values()))["stored_name"]).is_file())

            listing = alice.get("/api/user/invoices")
            self.assertEqual(listing.status_code, 200)
            self.assertEqual(len(listing.json["invoices"]), 1)

            download = alice.get(invoice["file_url"])
            try:
                self.assertEqual(download.status_code, 200)
                self.assertEqual(download.data, sample_path.read_bytes())
                disposition = download.headers["Content-Disposition"]
                encoded_name = disposition.partition("filename*=UTF-8''")[2]
                self.assertEqual(unquote(encoded_name), sample_path.name)
            finally:
                download.close()

            bob = app.test_client()
            with bob.session_transaction() as user_session:
                user_session["user_id"] = 2
                user_session["username"] = "bob"
            bob_listing = bob.get("/api/user/invoices")
            self.assertEqual(bob_listing.status_code, 200)
            self.assertEqual(bob_listing.json["invoices"], [])
            self.assertEqual(bob.get(invoice["file_url"]).status_code, 404)

            share_response = alice.post(f"/api/user/invoices/{invoice['id']}/share")
            self.assertEqual(share_response.status_code, 200)
            self.assertTrue(share_response.json["is_shared"])
            self.assertEqual(alice.get("/api/user/invoices").json["invoices"][0]["is_shared"], True)

            shared_listing = bob.get("/api/invoices")
            self.assertEqual(shared_listing.status_code, 200)
            self.assertEqual(len(shared_listing.json["invoices"]), 1)
            shared_file = bob.get(shared_listing.json["invoices"][0]["file_url"])
            try:
                self.assertEqual(shared_file.status_code, 200)
                self.assertEqual(shared_file.data, sample_path.read_bytes())
            finally:
                shared_file.close()

    def test_ocr_requires_login(self):
        with tempfile.TemporaryDirectory() as upload_folder:
            app = create_app(
                {
                    "TESTING": True,
                    "SECRET_KEY": "test-secret",
                    "INVOICE_UPLOAD_FOLDER": upload_folder,
                }
            )
            response = app.test_client().post(
                "/api/invoices/recognize",
                data={"file": (io.BytesIO(b"image"), "invoice.jpg")},
                content_type="multipart/form-data",
            )
            self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()
