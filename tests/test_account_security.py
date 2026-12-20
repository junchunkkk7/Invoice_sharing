"""账号安全改动的单元测试：不依赖真实 MySQL，用内存 SQLite 模拟数据库表。"""

import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from werkzeug.security import check_password_hash

# 让测试可以直接导入 E:\app 下的 app 包（与现有测试保持一致）
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from app import create_app


class AuthFixture:
    """用内存 SQLite 模拟 login_user 和 login_attempt 两张表。"""

    def __init__(self, test):
        # 每个测试单独一个内存数据库，互不影响
        self.db = sqlite3.connect(":memory:")
        test.addCleanup(self.db.close)
        # 查询结果也返回字典，和 PyMySQL 的 DictCursor 保持一致
        self.db.row_factory = lambda cur, row: dict(zip([col[0] for col in cur.description], row))
        self.db.executescript("""
            CREATE TABLE login_user(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE,
                password TEXT
            );
            CREATE TABLE login_attempt(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT,
                ip TEXT,
                success INTEGER,
                attempted_at TEXT
            );
        """)
        # 把认证模块里的 con_my_sql 换成内存数据库查询
        stub = patch("app.auth.routes.con_my_sql", self.query)
        stub.start()
        test.addCleanup(stub.stop)

    def query(self, sql, params=()):
        # SQLite 的占位符是 ?，把代码里的 %s 转换一下
        with self.db:
            cursor = self.db.execute(sql.replace("%s", "?"), tuple(params))
            return cursor.fetchall() if cursor.description else cursor.rowcount

    def add_user(self, username, password):
        self.query("INSERT INTO login_user (username, password) VALUES (%s, %s)", (username, password))

    def password_of(self, username):
        return self.query("SELECT password FROM login_user WHERE username = %s", (username,))[0]["password"]


class AccountSecurityTests(unittest.TestCase):
    def setUp(self):
        self.fixture = AuthFixture(self)
        self.temp_dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp_dir.cleanup)
        self.app = create_app(
            {
                "TESTING": True,
                "SECRET_KEY": "test-secret",
                "INVOICE_UPLOAD_FOLDER": self.temp_dir.name,
                "CSRF_TRUSTED_ORIGINS": ["localhost:5173"],
            }
        )

    def register(self, username="carol", password="Password1", password2=None):
        return self.app.test_client().post(
            "/register",
            data={"username": username, "password": password, "password2": password if password2 is None else password2},
        )

    def login(self, username="carol", password="Password1", headers=None):
        return self.app.test_client().post(
            "/login",
            data={"username": username, "password": password},
            headers=headers or {},
        )

    def test_register_stores_hash_and_login_succeeds(self):
        response = self.register()
        self.assertEqual(response.status_code, 200)
        self.assertIn("注册成功", response.get_data(as_text=True))

        stored = self.fixture.password_of("carol")
        self.assertTrue(stored.startswith("scrypt:"))
        self.assertNotEqual(stored, "Password1")
        self.assertTrue(check_password_hash(stored, "Password1"))

        client = self.app.test_client()
        response = client.post("/login", data={"username": "carol", "password": "Password1"})
        self.assertEqual(response.status_code, 302)
        self.assertTrue(response.headers["Location"].endswith("/index"))
        with client.session_transaction() as user_session:
            self.assertEqual(user_session["username"], "carol")
            self.assertIsNotNone(user_session["user_id"])

        wrong = self.login(password="WrongPassword1")
        self.assertEqual(wrong.status_code, 400)
        self.assertIn("用户名或密码错误", wrong.get_data(as_text=True))

    def test_legacy_plaintext_password_is_upgraded_on_login(self):
        self.fixture.add_user("olduser", "123456")
        response = self.login("olduser", "123456")
        self.assertEqual(response.status_code, 302)

        stored = self.fixture.password_of("olduser")
        self.assertTrue(stored.startswith("scrypt:"))
        self.assertTrue(check_password_hash(stored, "123456"))

    def test_register_rejects_invalid_input(self):
        self.assertEqual(self.register(password="short").status_code, 400)
        self.assertEqual(self.register(password="Password1", password2="Password2").status_code, 400)
        self.assertEqual(self.register(username="   ").status_code, 400)
        self.assertEqual(self.register(username="a" * 46).status_code, 400)

    def test_unknown_user_and_wrong_password_share_message(self):
        self.fixture.add_user("alice", "123456")
        wrong = self.login("alice", "bad-password")
        missing = self.login("nobody", "bad-password")
        self.assertEqual(wrong.status_code, 400)
        self.assertEqual(missing.status_code, 400)
        self.assertEqual(wrong.get_data(as_text=True), missing.get_data(as_text=True))

    def test_login_locks_after_five_failures(self):
        self.fixture.add_user("alice", "123456")
        for _ in range(5):
            self.assertEqual(self.login("alice", "bad-password").status_code, 400)
        locked = self.login("alice", "123456")
        self.assertEqual(locked.status_code, 429)
        self.assertIn("尝试次数过多", locked.get_data(as_text=True))

    def test_successful_login_resets_failure_counter(self):
        self.fixture.add_user("alice", "123456")
        for _ in range(4):
            self.assertEqual(self.login("alice", "bad-password").status_code, 400)
        self.assertEqual(self.login("alice", "123456").status_code, 302)
        self.assertEqual(self.login("alice", "bad-password").status_code, 400)

    def test_logout_clears_session(self):
        self.fixture.add_user("alice", "123456")
        client = self.app.test_client()
        client.post("/login", data={"username": "alice", "password": "123456"})
        with client.session_transaction() as user_session:
            self.assertEqual(user_session.get("username"), "alice")
        response = client.post("/logout")
        self.assertEqual(response.status_code, 302)
        with client.session_transaction() as user_session:
            self.assertNotIn("username", user_session)

    def test_change_password_requires_old_password_and_relogin(self):
        self.fixture.add_user("alice", "123456")
        client = self.app.test_client()
        client.post("/login", data={"username": "alice", "password": "123456"})

        wrong_old = client.post(
            "/change-password",
            data={"old_password": "wrong", "new_password": "NewPassword1", "new_password2": "NewPassword1"},
        )
        self.assertEqual(wrong_old.status_code, 400)
        too_short = client.post(
            "/change-password",
            data={"old_password": "123456", "new_password": "short", "new_password2": "short"},
        )
        self.assertEqual(too_short.status_code, 400)

        changed = client.post(
            "/change-password",
            data={"old_password": "123456", "new_password": "NewPassword1", "new_password2": "NewPassword1"},
        )
        self.assertEqual(changed.status_code, 302)
        with client.session_transaction() as user_session:
            self.assertNotIn("username", user_session)

        self.assertEqual(self.login("alice", "123456").status_code, 400)
        self.assertEqual(self.login("alice", "NewPassword1").status_code, 302)

    def test_me_returns_current_user(self):
        self.fixture.add_user("alice", "123456")
        self.assertEqual(self.app.test_client().get("/api/auth/me").status_code, 401)

        client = self.app.test_client()
        client.post("/login", data={"username": "alice", "password": "123456"})
        response = client.get("/api/auth/me")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["username"], "alice")

    def test_cross_origin_write_is_rejected(self):
        self.fixture.add_user("alice", "123456")
        evil = self.login("alice", "123456", headers={"Origin": "http://evil.example"})
        self.assertEqual(evil.status_code, 403)
        evil_referer = self.login("alice", "123456", headers={"Referer": "http://evil.example/x"})
        self.assertEqual(evil_referer.status_code, 403)
        # 同源和开发服务器白名单可以正常提交
        same_origin = self.login("alice", "123456", headers={"Origin": "http://localhost"})
        self.assertEqual(same_origin.status_code, 302)
        dev_server = self.login("alice", "123456", headers={"Origin": "http://localhost:5173"})
        self.assertEqual(dev_server.status_code, 302)

    def test_cli_reset_password(self):
        self.fixture.add_user("alice", "123456")
        runner = self.app.test_cli_runner()
        result = runner.invoke(args=["auth", "reset-password", "alice"], input="NewPassword1\nNewPassword1\n")
        self.assertEqual(result.exit_code, 0, result.output)
        self.assertIn("密码已重置", result.output)
        self.assertTrue(check_password_hash(self.fixture.password_of("alice"), "NewPassword1"))

        missing = runner.invoke(args=["auth", "reset-password", "nobody"], input="NewPassword1\nNewPassword1\n")
        self.assertNotEqual(missing.exit_code, 0)
        self.assertIn("用户不存在", missing.output)


if __name__ == "__main__":
    unittest.main()