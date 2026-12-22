"""积分接口与共享扣分的 SQLite 测试，不依赖真实 MySQL 服务。"""
from contextlib import contextmanager
from decimal import Decimal
from pathlib import Path
import sqlite3
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from app import create_app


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
        self.cursor = self.db.execute(sql, tuple(str(v) if isinstance(v, Decimal) else v for v in params))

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
        self.assertEqual(balance.json["balance"], 200.0)
        self.assertEqual(balance.json["rate"], 10)
        self.assertEqual(balance.json["money"], 20.0)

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


if __name__ == "__main__":
    unittest.main()
