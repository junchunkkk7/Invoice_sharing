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

        # 新共享默认待审核，未通过前不进入共享池
        self.assertEqual(viewer.get("/api/invoices").json["invoices"], [])
        with self.database.transaction():
            self.database.execute(
                "UPDATE shared_invoice SET review_status = 'APPROVED' WHERE id = %s", (invoice_id,)
            )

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

        # 兑换前其他用户看不到原件；共享人本人可以看到
        viewer_file = viewer.get(invoice["file_url"])
        self.assertEqual(viewer_file.status_code, 403)
        viewer_file.close()
        owner_file = uploader.get(invoice["file_url"])
        self.assertEqual(owner_file.status_code, 200)
        self.assertEqual(owner_file.data, b"image bytes")
        owner_file.close()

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


class SharedInvoiceRedemptionTests(unittest.TestCase):
    """共享发票兑换结算：发布不扣分、审核后进池、使用扣分并按 30/70 分成。"""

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

    def insert_personal_invoice(self, invoice_id, user_id=1, number="12345678", amount="42.09"):
        with self.database.transaction():
            self.database.execute(
                "INSERT INTO user_invoice (id, owner_user_id, original_name, stored_name, mime_type, "
                "file_size_bytes, invoice_date, amount, seller, buyer, goods, category, invoice_number, "
                "invoice_type, title, seller_tax_id, issuer, pre_tax_amount, tax_amount, note, items, deleted_at) "
                "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
                (invoice_id, user_id, "样例发票.png", invoice_id + ".png", "image/png", 1,
                 "2026-12-21", amount, "销售方", "购买方", "服务", "其他", number, "普票",
                 "销售方", "", "", "42.09", "0.00", "", "[]", None),
            )

    def upload_shared_invoice(self, uploader, number="99998888", amount="42.09"):
        response = uploader.post(
            "/api/invoices",
            data={
                "file": (io.BytesIO(b"image bytes"), "发票样例.png"),
                "scope": "all",
                "date": "2026-12-21",
                "amount": amount,
                "seller": "享道出行（上海）科技股份有限公司",
                "buyer": "张三",
                "goods": "交通运输服务",
                "category": "交通费",
                "invoice_number": number,
            },
            content_type="multipart/form-data",
        )
        self.assertEqual(response.status_code, 201)
        return response.json["invoice"]["id"]

    def approve_invoice(self, invoice_id):
        with self.database.transaction():
            self.database.execute(
                "UPDATE shared_invoice SET review_status = 'APPROVED' WHERE id = %s", (invoice_id,)
            )

    def balance_of(self, user_id):
        rows = self.database.query("SELECT balance FROM point_account WHERE user_id = %s", (user_id,))
        return float(rows[0]["balance"])

    def test_share_does_not_deduct_points_and_starts_pending(self):
        alice = self.logged_in_client("alice")
        invoice_id = "a" * 32
        self.insert_personal_invoice(invoice_id, user_id=1, number="11111111", amount="42.09")

        shared = alice.post(f"/api/user/invoices/{invoice_id}/share", json={"scope": "all"})
        self.assertEqual(shared.status_code, 200)
        # 发布共享不消耗积分
        self.assertEqual(self.balance_of(1), 100000.0)
        rows = self.database.query("SELECT review_status FROM shared_invoice WHERE id = %s", (invoice_id,))
        self.assertEqual(rows[0]["review_status"], "PENDING")

    def test_duplicate_invoice_number_is_blocked(self):
        alice = self.logged_in_client("alice")
        bob = self.logged_in_client("bob")
        first = "a" * 32
        second = "b" * 32
        self.insert_personal_invoice(first, user_id=1, number="12345678")
        self.insert_personal_invoice(second, user_id=2, number="12345678")

        self.assertEqual(alice.post(f"/api/user/invoices/{first}/share", json={"scope": "all"}).status_code, 200)
        response = bob.post(f"/api/user/invoices/{second}/share", json={"scope": "all"})
        self.assertEqual(response.status_code, 409)
        self.assertIn("不能重复共享", response.json["error"])

    def test_redemption_settles_points_and_marks_used(self):
        alice = self.logged_in_client("alice")
        bob = self.logged_in_client("bob")
        invoice_id = self.upload_shared_invoice(alice, number="99998888", amount="42.09")
        self.approve_invoice(invoice_id)

        saved = bob.post(f"/api/invoices/{invoice_id}/save")
        self.assertEqual(saved.status_code, 201)

        # 使用者扣 42.09；发起人得 70%=29.46；平台得 30%=12.63
        self.assertEqual(self.balance_of(2), round(100000 - 42.09, 2))
        self.assertEqual(self.balance_of(1), round(100000 + 29.46, 2))
        platform = self.database.query(
            "SELECT delta FROM point_ledger WHERE user_id = 0 AND type = 'PLATFORM'", ()
        )
        self.assertEqual(float(platform[0]["delta"]), 12.63)

        rows = self.database.query(
            "SELECT review_status, used_by_user_id FROM shared_invoice WHERE id = %s", (invoice_id,)
        )
        self.assertEqual(rows[0]["review_status"], "USED")
        self.assertEqual(rows[0]["used_by_user_id"], 2)

        # 已被使用，其他人无法再次兑换
        second = bob.post(f"/api/invoices/{invoice_id}/save")
        self.assertEqual(second.status_code, 409)

    def test_redemption_blocked_when_insufficient_points(self):
        alice = self.logged_in_client("alice")
        bob = self.logged_in_client("bob")
        invoice_id = self.upload_shared_invoice(alice, number="99997777", amount="42.09")
        self.approve_invoice(invoice_id)
        self.database.query("UPDATE point_account SET balance = 10 WHERE user_id = 2")

        saved = bob.post(f"/api/invoices/{invoice_id}/save")
        self.assertEqual(saved.status_code, 409)
        self.assertIn("积分不足", saved.json["error"])

    def test_cannot_use_own_shared_invoice(self):
        alice = self.logged_in_client("alice")
        invoice_id = self.upload_shared_invoice(alice, number="99996666", amount="42.09")
        self.approve_invoice(invoice_id)

        saved = alice.post(f"/api/invoices/{invoice_id}/save")
        self.assertEqual(saved.status_code, 409)
        self.assertIn("自己", saved.json["error"])

    def test_original_file_gated_before_redemption(self):
        alice = self.logged_in_client("alice")
        bob = self.logged_in_client("bob")
        invoice_id = self.upload_shared_invoice(alice, number="99995555", amount="42.09")
        self.approve_invoice(invoice_id)

        # 兑换前看不到原件
        with bob.get(f"/api/invoices/{invoice_id}/file") as before:
            self.assertEqual(before.status_code, 403)
        # 共享人自己可以看到
        with alice.get(f"/api/invoices/{invoice_id}/file") as owner:
            self.assertEqual(owner.status_code, 200)


if __name__ == "__main__":
    unittest.main()
