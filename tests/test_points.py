"""积分接口与共享扣分的 SQLite 测试，不依赖真实 MySQL 服务。"""
from contextlib import contextmanager
from pathlib import Path
import sqlite3
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from app import create_app
from app.tests.invoice_fixture import InvoiceFixture


class PointsFixture:
    """只包含积分相关表的 SQLite 内存库，用于积分接口单测。"""

    def __init__(self, test):
        self.db = sqlite3.connect(":memory:")
        test.addCleanup(self.db.close)
        self.db.row_factory = lambda cur, row: dict(zip([c[0] for c in cur.description], row))
        self.db.executescript("""
            CREATE TABLE login_user(id INTEGER PRIMARY KEY, username TEXT);
            INSERT INTO login_user VALUES (1,'alice'), (2,'bob');
            CREATE TABLE point_account(user_id INTEGER PRIMARY KEY, balance INTEGER NOT NULL DEFAULT 0);
            CREATE TABLE point_ledger(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id, delta, balance_after,
              type, ref_id, note, created_at DEFAULT CURRENT_TIMESTAMP);
        """)
        for target, value in [
            ("app.points.service.transaction", self.transaction),
        ]:
            stub = patch(target, value)
            stub.start()
            test.addCleanup(stub.stop)

    @contextmanager
    def transaction(self):
        with self.db:
            yield self

    def execute(self, sql, params=()):
        sql = sql.replace("%s", "?").replace(" FOR UPDATE", "")
        self.cursor = self.db.execute(sql, tuple(params))

    def fetchall(self):
        return self.cursor.fetchall()

    def fetchone(self):
        return self.cursor.fetchone()

    def query(self, sql, params=()):
        with self.transaction():
            self.execute(sql, params)
            return self.fetchall() if self.cursor.description else self.cursor.rowcount


class PointsApiTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.database = PointsFixture(self)
        self.app = create_app({"TESTING": True, "SECRET_KEY": "test", "INVOICE_UPLOAD_FOLDER": self.temp_dir.name})
        self.addCleanup(self.temp_dir.cleanup)

    def logged_in_client(self, user_id, username):
        client = self.app.test_client()
        with client.session_transaction() as user_session:
            user_session["user_id"] = user_id
            user_session["username"] = username
        return client

    def test_points_require_login(self):
        self.assertEqual(self.app.test_client().get("/api/user/points").status_code, 401)

    def test_recharge_and_balance_and_records(self):
        alice = self.logged_in_client(1, "alice")
        response = alice.post("/api/user/points/recharge", json={"points": 200})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["balance"], 200)
        self.assertEqual(response.json["money"], 20.0)

        balance = alice.get("/api/user/points")
        self.assertEqual(balance.status_code, 200)
        self.assertEqual(balance.json["balance"], 200)
        self.assertEqual(balance.json["rate"], 10)
        self.assertEqual(balance.json["share_cost"], 10)

        records = alice.get("/api/user/points/records")
        self.assertEqual(records.status_code, 200)
        self.assertEqual(records.json["total"], 1)
        self.assertEqual(records.json["records"][0]["type"], "RECHARGE")
        self.assertEqual(records.json["records"][0]["delta"], 200)

    def test_recharge_validation(self):
        alice = self.logged_in_client(1, "alice")
        for points in (15, 5, 200000, 0, -10):
            response = alice.post("/api/user/points/recharge", json={"points": points})
            self.assertEqual(response.status_code, 400, f"points={points} 应被拒绝")
        self.assertEqual(alice.get("/api/user/points").json["balance"], 0)

    def test_redeem_and_insufficient(self):
        alice = self.logged_in_client(1, "alice")
        alice.post("/api/user/points/recharge", json={"points": 200})
        redeemed = alice.post("/api/user/points/redeem", json={"points": 100})
        self.assertEqual(redeemed.status_code, 200)
        self.assertEqual(redeemed.json["balance"], 100)
        self.assertEqual(redeemed.json["money"], 10.0)

        # 50 不是 100 的整数倍
        self.assertEqual(alice.post("/api/user/points/redeem", json={"points": 50}).status_code, 400)
        # 余额不足
        insufficient = alice.post("/api/user/points/redeem", json={"points": 200})
        self.assertEqual(insufficient.status_code, 409)
        self.assertIn("积分不足", insufficient.json["error"])

    def test_username_only_session_falls_back_to_login_user(self):
        client = self.app.test_client()
        with client.session_transaction() as user_session:
            user_session["username"] = "alice"
        self.assertEqual(client.get("/api/user/points").status_code, 200)


class SharePointsTests(unittest.TestCase):
    """共享发票扣分与取消共享退分，复用发票测试的 SQLite fixture。"""

    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.database = InvoiceFixture(self)
        self.app = create_app({"TESTING": True, "SECRET_KEY": "test", "INVOICE_UPLOAD_FOLDER": self.temp_dir.name})
        self.addCleanup(self.temp_dir.cleanup)

    def client(self, username):
        client = self.app.test_client()
        with client.session_transaction() as user_session:
            user_session["username"] = username
        return client

    def insert_personal_invoice(self, invoice_id, user_id=1):
        with self.database.transaction():
            self.database.execute(
                "INSERT INTO user_invoice (id, owner_user_id, original_name, stored_name, mime_type, "
                "file_size_bytes, invoice_date, amount, seller, buyer, goods, category, invoice_number, "
                "invoice_type, title, seller_tax_id, issuer, pre_tax_amount, tax_amount, note, items, deleted_at) "
                "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
                (invoice_id, user_id, "样例发票.png", invoice_id + ".png", "image/png", 1,
                 "2026-12-21", 100.0, "销售方", "购买方", "服务", "其他", "12345678", "普票",
                 "销售方", "", "", "100.00", "0.00", "", "[]", None),
            )

    def test_share_deducts_and_revoke_refunds(self):
        alice = self.client("alice")
        invoice_id = "a" * 32
        self.insert_personal_invoice(invoice_id)

        shared = alice.post(f"/api/user/invoices/{invoice_id}/share", json={"scope": "all"})
        self.assertEqual(shared.status_code, 200)
        self.assertEqual(self.database.query("SELECT balance FROM point_account WHERE user_id = 1")[0]["balance"],
                         100000 - 10)

        revoked = alice.delete(f"/api/invoices/{invoice_id}")
        self.assertEqual(revoked.status_code, 200)
        self.assertEqual(self.database.query("SELECT balance FROM point_account WHERE user_id = 1")[0]["balance"],
                         100000)

    def test_share_blocked_when_insufficient_points(self):
        self.database.query("UPDATE point_account SET balance = 5 WHERE user_id = 1")
        alice = self.client("alice")
        invoice_id = "b" * 32
        self.insert_personal_invoice(invoice_id)

        response = alice.post(f"/api/user/invoices/{invoice_id}/share", json={"scope": "all"})
        self.assertEqual(response.status_code, 409)
        self.assertIn("积分不足", response.json["error"])
        # 共享失败不产生共享记录
        self.assertEqual(self.database.query("SELECT COUNT(*) AS n FROM shared_invoice")[0]["n"], 0)


if __name__ == "__main__":
    unittest.main()
