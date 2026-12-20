from decimal import Decimal
import io
from pathlib import Path
import sys
import tempfile
import unittest
from urllib.parse import unquote
from unittest.mock import patch


sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from app import create_app
from app.invoices.ocr import (
    OCRLine, _extract_date, _extract_details, _extract_parties,
    _title, _with_adjacent_values, recognize_invoice_fields,
)
from app.invoices.routes import _query
from app.tests.invoice_fixture import InvoiceFixture


SAMPLE_DIR = Path(__file__).resolve().parents[1] / "发票示例"


class InvoiceOCRTests(unittest.TestCase):
    def test_split_labels_and_amounts(self):
        lines = [
            OCRLine("发票号码：", .99, 600, 30),
            OCRLine("00001234", .99, 700, 30),
            OCRLine("开票日期", .99, 600, 60),
            OCRLine("2026 年 09 月 08 日", .99, 700, 60),
            OCRLine("购买方名称：", .99, 20, 150),
            OCRLine("测试购买方", .99, 100, 150),
            OCRLine("销售方名称：", .99, 510, 150),
            OCRLine("测试销售方", .99, 620, 150),
            OCRLine("纳税人识别号：123456789012345678", .99, 20, 200),
            OCRLine("纳税人识别号：", .99, 510, 200),
            OCRLine("91 440300734184152B", .99, 650, 202),
            OCRLine("合计 ￥1,273.10 ￥165.50", .99, 60, 600),
            OCRLine("（小写）", .99, 600, 650),
            OCRLine("￥1,438.60", .99, 700, 650),
        ]
        lines = list(_with_adjacent_values(lines, 800))
        self.assertEqual(_extract_date(lines), "2026-09-08")
        self.assertEqual(_extract_parties(lines, 1000), ("测试购买方", "测试销售方"))
        fields = _extract_details(lines, 1000, 800, _title("电子发票(增值税专用发票)"))
        self.assertEqual(fields["invoice_type"], "专票")
        self.assertEqual(fields["invoice_number"], "00001234")
        self.assertEqual(fields["seller_tax_id"], "91440300734184152B")
        self.assertEqual(fields["amount"], "1438.60")
        self.assertEqual(fields["pre_tax_amount"], "1273.10")
        self.assertEqual(fields["tax_amount"], "165.50")
        self.assertEqual(_title("电子发"), "")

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
                "goods": "珠宝首饰*足金饰品",
                "category": "其他",
                "invoice_number": "26952000003835121476",
                "invoice_type": "普票",
                "title": "电子发票（普通发票）",
                "seller_tax_id": "91440300734184152B",
                "pre_tax_amount": "1273.10",
                "tax_amount": "165.50",
                "issuer": "郭贵强",
            },
        }

        for filename, expected_fields in expected.items():
            with self.subTest(filename=filename):
                result = recognize_invoice_fields((SAMPLE_DIR / filename).read_bytes())
                for field, value in expected_fields.items():
                    self.assertEqual(result["fields"][field], value)
                self.assertTrue(result["raw_text"])

    def test_legacy_invoice_preview_uses_original_without_changing_saved_fields(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "legacy.jpg"
            path.write_bytes((SAMPLE_DIR / "发票案例3.jpg").read_bytes())
            app = create_app({"TESTING": True, "INVOICE_UPLOAD_FOLDER": folder})
            client = app.test_client()
            with client.session_transaction() as user:
                user["username"] = "alice"
            row = dict(
                id="a"*32, original_name="发票.jpg", stored_name=path.name,
                invoice_date="2026-09-08", amount=Decimal("1438.60"), file_size_bytes=path.stat().st_size,
                seller="已校对的销售方", buyer="李莎", category="其他", goods="足金饰品",
                mime_type="image/jpeg", issuer="已校对的开票人", items=None, tax_amount=None,
            )
            url = "/api/user/invoices/" + row["id"]
            def select(sql, params):
                return [] if "invoice_attachment" in sql else [row]

            with (
                patch("app.invoices.routes._current_user_id", return_value=1),
                patch("app.invoices.routes._ensure_user_invoice_table"),
                patch("app.invoices.routes._ensure_table"),
                patch("app.invoices.routes._query", side_effect=select) as query,
                patch("app.invoices.routes.recognize_invoice_fields", wraps=recognize_invoice_fields) as read,
            ):
                invoice = client.get(url).json["invoice"]
                self.assertEqual(invoice["seller"], "已校对的销售方")
                self.assertEqual(invoice["issuer"], "已校对的开票人")
                self.assertEqual(invoice["invoice_number"], "26952000003835121476")
                self.assertEqual(invoice["title"], "电子发票（普通发票）")
                self.assertEqual(invoice["invoice_type"], "普票")
                self.assertEqual(invoice["items"][0]["unit"], "克")
                self.assertEqual(invoice["items"][0]["tax_rate"], "13%")
                self.assertEqual(invoice["tax_amount"], "165.50")
                self.assertIn("invoice_number", invoice["ocr_preview_fields"])
                self.assertIsNone(row["tax_amount"])
                self.assertEqual(client.get(url).json["invoice"], invoice)
                read.assert_called_once()
                path.unlink()
                with self.assertLogs(app.logger, level="WARNING"):
                    fallback = client.get(url).json["invoice"]
                self.assertEqual(fallback["seller"], invoice["seller"])
                self.assertEqual(fallback["ocr_preview_fields"], [])
                self.assertTrue(all(call.args[0].startswith("SELECT ") for call in query.call_args_list))

    def test_personal_ocr_save_list_and_download_flow(self):
        with tempfile.TemporaryDirectory() as upload_folder:
            database = InvoiceFixture(self)
            app = create_app(
                {
                    "TESTING": True,
                    "SECRET_KEY": "test-secret",
                    "INVOICE_UPLOAD_FOLDER": upload_folder,
                }
            )

            alice = app.test_client()
            with alice.session_transaction() as user_session:
                user_session["username"] = "alice"

            sample_path = SAMPLE_DIR / "发票案例1.jpg"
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
            self.assertEqual(recognized["invoice_type"], "普票")
            self.assertEqual(recognized["invoice_number"], "26442000004898123161")
            self.assertEqual(recognized["pre_tax_amount"], "278.30")
            self.assertEqual(recognized["tax_amount"], "16.70")
            self.assertEqual(recognized["items"][0]["tax_rate"], "6%")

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
            self.assertTrue((Path(upload_folder) / database.query("SELECT stored_name FROM user_invoice")[0]["stored_name"]).is_file())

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
                user_session["username"] = "bob"
            bob_listing = bob.get("/api/user/invoices")
            self.assertEqual(bob_listing.status_code, 200)
            self.assertEqual(bob_listing.json["invoices"], [])
            self.assertEqual(bob.get(invoice["file_url"]).status_code, 404)

            share_response = alice.post(f"/api/user/invoices/{invoice['id']}/share", json={"scope": "all"})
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
