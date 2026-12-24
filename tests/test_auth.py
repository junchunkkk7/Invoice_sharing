import os
from pathlib import Path
import sys
import unittest
from unittest.mock import patch
import uuid


PROJECT_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT_ROOT))

from common.app_loader import load_project_app

create_app = load_project_app().create_app

from app.admin import accounts as admin_accounts
from app.auth import service
from app.auth.service import (
    AccountDisabled,
    AccountPending,
    Forbidden,
    InvalidCredentials,
    UsernameTaken,
)
from app.common.database import get_db_connection
from werkzeug.security import check_password_hash


ACTIVE_USER = {
    "user_id": 7,
    "login_name": "alice",
    "display_name": "张三",
    "account_status": "ACTIVE",
}


class AuthRouteTests(unittest.TestCase):
    def setUp(self):
        self.app = create_app({"TESTING": True, "SECRET_KEY": "test-secret"})
        self.client = self.app.test_client()

    def test_api_register_returns_pending_application(self):
        result = {
            "user_id": 21,
            "application_id": 31,
            "login_name": "alice",
            "display_name": "张三",
            "account_status": "PENDING",
            "application_status": "PENDING",
        }
        with patch.object(
            service, "register_account", return_value=result
        ) as register_account:
            response = self.client.post(
                "/api/auth/register",
                json={
                    "username": "alice",
                    "password": "secret12",
                    "password2": "secret12",
                    "display_name": "张三",
                    "reason": "项目成员",
                },
            )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json["application"], result)
        self.assertIn("等待管理员审批", response.json["message"])
        register_account.assert_called_once_with(
            username="alice",
            password="secret12",
            password2="secret12",
            display_name="张三",
            reason="项目成员",
        )

    def test_api_register_maps_duplicate_and_pending_errors(self):
        with patch.object(service, "register_account", side_effect=UsernameTaken()):
            duplicate = self.client.post(
                "/api/auth/register",
                json={
                    "username": "alice",
                    "password": "secret12",
                    "password2": "secret12",
                },
            )
        self.assertEqual(duplicate.status_code, 409)
        self.assertEqual(duplicate.json["code"], "USERNAME_TAKEN")

        with patch.object(service, "authenticate_user", side_effect=AccountPending()):
            pending = self.client.post(
                "/api/auth/login",
                json={"username": "alice", "password": "secret12"},
            )
        self.assertEqual(pending.status_code, 403)
        self.assertEqual(pending.json["code"], "ACCOUNT_PENDING")

    def test_api_login_sets_session_and_me_logout_clear_it(self):
        with patch.object(service, "authenticate_user", return_value=ACTIVE_USER):
            response = self.client.post(
                "/api/auth/login",
                json={"username": "alice", "password": "secret12"},
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["redirect"], "/index")
        self.assertNotIn("password_hash", response.json["user"])
        with self.client.session_transaction() as user_session:
            self.assertEqual(user_session["user_id"], 7)
            self.assertEqual(user_session["username"], "alice")
            self.assertTrue(user_session.permanent)

        with patch.object(service, "get_user_by_id", return_value=ACTIVE_USER) as get_user:
            me = self.client.get("/api/auth/me")
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json["user"]["login_name"], "alice")
        get_user.assert_called_once_with(7)

        logout = self.client.post("/api/auth/logout")
        self.assertEqual(logout.status_code, 200)
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)

    def test_api_login_failure_does_not_set_session(self):
        with patch.object(
            service, "authenticate_user", side_effect=InvalidCredentials()
        ):
            response = self.client.post(
                "/api/auth/login",
                json={"username": "alice", "password": "wrong-password"},
            )
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json["code"], "INVALID_CREDENTIALS")
        with self.client.session_transaction() as user_session:
            self.assertNotIn("user_id", user_session)

    def test_api_me_rejects_disabled_user_and_clears_session(self):
        disabled = dict(ACTIVE_USER, account_status="DISABLED")
        with self.client.session_transaction() as user_session:
            user_session["user_id"] = 7
            user_session["username"] = "alice"
        with patch.object(service, "get_user_by_id", return_value=disabled):
            response = self.client.get("/api/auth/me")
        self.assertEqual(response.status_code, 403)
        self.assertEqual(response.json["code"], "ACCOUNT_UNAVAILABLE")
        with self.client.session_transaction() as user_session:
            self.assertNotIn("user_id", user_session)

    def test_api_register_rejects_invalid_password(self):
        response = self.client.post(
            "/api/auth/register",
            json={"username": "bob", "password": "short", "password2": "short"},
        )
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json["code"], "PASSWORD_TOO_SHORT")

    def test_api_register_rejects_weak_password(self):
        """纯字母或纯数字的密码即使长度足够也应被拒绝。"""
        for weak in ("password", "12345678"):
            response = self.client.post(
                "/api/auth/register",
                json={"username": "weakuser", "password": weak, "password2": weak},
            )
            self.assertEqual(response.status_code, 400)
            self.assertEqual(response.json["code"], "PASSWORD_TOO_WEAK")

    def test_protected_invoice_api_requires_user_session(self):
        response = self.client.get("/api/user/invoices")
        self.assertEqual(response.status_code, 401)


@unittest.skipUnless(
    os.environ.get("INVOICE_MYSQL_TEST") == "1",
    "设置 INVOICE_MYSQL_TEST=1 后运行真实 MySQL 集成测试",
)
class AuthIntegrationTests(unittest.TestCase):
    def setUp(self):
        suffix = uuid.uuid4().hex[:8]
        self.admin_name = f"admin_{suffix}"
        self.user_name = f"user_{suffix}"
        self.password = "SafePass123!"
        self.created_user_ids = []
        self.created_admin_ids = []
        self.addCleanup(self._cleanup)
        # 管理员账号写入独立 admin_user 表，不再进入 login_user
        admin = admin_accounts.create_admin(
            self.admin_name, self.password, display_name="集成测试管理员"
        )
        self.created_admin_ids.append(admin["id"])

    def _cleanup(self):
        conn = get_db_connection()
        try:
            with conn.cursor() as cursor:
                if self.created_user_ids:
                    ids = self.created_user_ids
                    marks = ", ".join(["%s"] * len(ids))
                    cursor.execute(
                        f"DELETE FROM notification WHERE recipient_user_id IN ({marks}) "
                        f"OR account_application_id IN ("
                        f"SELECT application_id FROM account_application "
                        f"WHERE applicant_user_id IN ({marks}))",
                        ids + ids,
                    )
                    cursor.execute(
                        f"DELETE FROM account_application WHERE applicant_user_id IN ({marks})",
                        ids,
                    )
                    cursor.execute(
                        f"DELETE FROM login_user WHERE id IN ({marks})", ids
                    )
                    # register_account 会写入「账号申请」系统日志，按用户名一并清理
                    cursor.execute(
                        "DELETE FROM admin_audit_log WHERE target LIKE %s",
                        (f"%{self.user_name}%",),
                    )
                if self.created_admin_ids:
                    admin_marks = ", ".join(["%s"] * len(self.created_admin_ids))
                    cursor.execute(
                        f"DELETE FROM admin_user WHERE id IN ({admin_marks})",
                        self.created_admin_ids,
                    )
            conn.commit()
        finally:
            conn.close()

    def test_full_pending_approve_login_and_disable_flow(self):
        result = service.register_account(
            self.user_name,
            self.password,
            self.password,
            display_name="集成测试用户",
            reason="验证注册登录全流程",
        )
        user_id = result["user_id"]
        self.created_user_ids.append(user_id)
        self.assertEqual(result["account_status"], "PENDING")
        self.assertEqual(result["application_status"], "PENDING")

        conn = get_db_connection()
        try:
            with conn.cursor() as cursor:
                cursor.execute(
                    "SELECT password AS password_hash, account_status "
                    "FROM login_user WHERE id = %s",
                    (user_id,),
                )
                stored = cursor.fetchone()
                self.assertEqual(stored["account_status"], "PENDING")
                self.assertNotEqual(stored["password_hash"], self.password)
                self.assertTrue(
                    check_password_hash(stored["password_hash"], self.password)
                )
                # 普通用户的 notification 表不再写管理员审批提醒（管理员在独立表里）
                cursor.execute(
                    "SELECT COUNT(*) AS n FROM account_application "
                    "WHERE applicant_user_id = %s AND status = 'PENDING'",
                    (user_id,),
                )
                self.assertEqual(cursor.fetchone()["n"], 1)
        finally:
            conn.close()

        with self.assertRaises(UsernameTaken):
            service.register_account(
                self.user_name, self.password, self.password
            )
        with self.assertRaises(AccountPending):
            service.authenticate_user(self.user_name, self.password)
        with self.assertRaises(InvalidCredentials):
            service.authenticate_user(self.user_name, "WrongPass999")
        with self.assertRaises(Forbidden):
            service.approve_account(self.user_name, self.user_name)

        approved = service.approve_account(self.user_name, self.admin_name)
        self.assertEqual(approved["account_status"], "ACTIVE")
        self.assertFalse(approved["already_active"])
        repeated = service.approve_account(self.user_name, self.admin_name)
        self.assertTrue(repeated["already_active"])

        user = service.authenticate_user(self.user_name, self.password)
        self.assertEqual(user["user_id"], user_id)
        self.assertNotIn("role", user)
        self.assertNotIn("password_hash", user)
        # 管理员账号只在 admin_user 表，普通用户登录逻辑查不到它
        with self.assertRaises(InvalidCredentials):
            service.authenticate_user(self.admin_name, self.password)
        admin = admin_accounts.authenticate_admin(self.admin_name, self.password)
        self.assertEqual(admin["username"], self.admin_name)

        conn = get_db_connection()
        try:
            with conn.cursor() as cursor:
                cursor.execute(
                    "SELECT status, reviewer_user_id, reviewed_at "
                    "FROM account_application WHERE applicant_user_id = %s",
                    (user_id,),
                )
                application = cursor.fetchone()
                self.assertEqual(application["status"], "APPROVED")
                self.assertEqual(
                    application["reviewer_user_id"], self.created_admin_ids[0]
                )
                self.assertIsNotNone(application["reviewed_at"])
                cursor.execute(
                    "UPDATE login_user SET account_status = 'DISABLED' WHERE id = %s",
                    (user_id,),
                )
            conn.commit()
        finally:
            conn.close()

        with self.assertRaises(AccountDisabled):
            service.authenticate_user(self.user_name, self.password)


if __name__ == "__main__":
    unittest.main()
