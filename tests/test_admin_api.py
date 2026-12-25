"""管理后台接口测试：校验管理员独立账号体系、权限隔离与审批流程，并提供可选的 MySQL 集成用例。"""

import os
import sys
import unittest
import uuid
from pathlib import Path
from unittest.mock import patch


PROJECT_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT_ROOT))

from common.app_loader import load_project_app

create_app = load_project_app().create_app

from app.admin import accounts as admin_accounts
from app.admin import routes as admin_routes
from app.admin import service as admin_service
from app.auth import service as auth_service
from app.auth.service import InvalidCredentials, ValidationError
from app.common.database import get_db_connection


ADMIN_USER = {
    "id": 31,
    "admin_id": 31,
    "username": "admin",
    "login_name": "admin",
    "display_name": "管理员",
    "account_status": "ACTIVE",
}

EMPTY_SNAPSHOT = {
    "applications": [],
    "users": [],
    "invoices": [],
    "recharges": [],
    "ledger": [],
    "logs": [],
}


class AdminRouteTests(unittest.TestCase):
    def setUp(self):
        self.app = create_app({"TESTING": True, "SECRET_KEY": "test-secret"})
        self.client = self.app.test_client()

    def _login_as_admin(self, admin_id=ADMIN_USER["id"]):
        with self.client.session_transaction() as admin_session:
            admin_session.clear()
            admin_session["principal_type"] = "admin"
            admin_session["admin_id"] = admin_id
            admin_session["admin_username"] = "admin"

    def _login_as_user(self, user_id=7):
        with self.client.session_transaction() as user_session:
            user_session.clear()
            user_session["user_id"] = user_id
            user_session["username"] = "alice"

    def test_overview_requires_admin_login(self):
        response = self.client.get("/api/admin/overview")
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json["code"], "UNAUTHORIZED")

    def test_overview_rejects_normal_user_session(self):
        # 普通用户会话只有 user_id，没有 admin_id，不能进入任何管理接口
        self._login_as_user()
        response = self.client.get("/api/admin/overview")
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json["code"], "UNAUTHORIZED")

    def test_overview_returns_snapshot_for_admin(self):
        self._login_as_admin()
        with patch.object(admin_routes.accounts, "get_admin_by_id", return_value=ADMIN_USER):
            with patch.object(admin_service, "get_admin_snapshot", return_value=EMPTY_SNAPSHOT):
                response = self.client.get("/api/admin/overview")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["data"], EMPTY_SNAPSHOT)

    def test_approve_application_calls_service_with_admin_id(self):
        self._login_as_admin()
        with patch.object(admin_routes.accounts, "get_admin_by_id", return_value=ADMIN_USER):
            with patch.object(admin_service, "approve_application", return_value="已通过账号申请") as approve:
                with patch.object(admin_service, "get_admin_snapshot", return_value=EMPTY_SNAPSHOT):
                    response = self.client.post("/api/admin/applications/11/approve", json={})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["message"], "已通过账号申请")
        self.assertEqual(response.json["data"], EMPTY_SNAPSHOT)
        self.assertEqual(approve.call_args.args[0]["id"], ADMIN_USER["id"])
        self.assertEqual(approve.call_args.args[1], 11)

    def test_reject_application_returns_validation_error(self):
        self._login_as_admin()
        with patch.object(admin_routes.accounts, "get_admin_by_id", return_value=ADMIN_USER):
            with patch.object(
                admin_service,
                "reject_application",
                side_effect=ValidationError("请填写原因后再确认。", "REASON_REQUIRED"),
            ):
                response = self.client.post("/api/admin/applications/11/reject", json={"reason": ""})
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json["code"], "REASON_REQUIRED")

    def test_admin_login_uses_admin_table_session_and_me(self):
        with patch.object(admin_accounts, "authenticate_admin", return_value=ADMIN_USER) as authenticate:
            response = self.client.post(
                "/api/admin/login",
                json={"username": "admin", "password": "secret12"},
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["redirect"], "/admin")
        self.assertEqual(response.json["admin"]["username"], "admin")
        authenticate.assert_called_once_with("admin", "secret12")
        with self.client.session_transaction() as admin_session:
            self.assertEqual(admin_session["admin_id"], ADMIN_USER["id"])
            self.assertEqual(admin_session["admin_username"], "admin")
            # 管理员会话绝不写普通用户的 user_id / username
            self.assertNotIn("user_id", admin_session)
            self.assertNotIn("username", admin_session)
            self.assertTrue(admin_session.permanent)

        # 管理员会话不能读取普通用户接口
        self.assertEqual(self.client.get("/api/auth/me").status_code, 401)

        with patch.object(admin_routes.accounts, "get_admin_by_id", return_value=ADMIN_USER):
            me = self.client.get("/api/admin/me")
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json["admin"]["username"], "admin")

        logout = self.client.post("/api/admin/logout")
        self.assertEqual(logout.status_code, 200)
        self.assertEqual(self.client.get("/api/admin/me").status_code, 401)

    def test_admin_login_failure_does_not_set_session(self):
        with patch.object(
            admin_accounts,
            "authenticate_admin",
            side_effect=InvalidCredentials("管理员用户名或密码错误。"),
        ):
            response = self.client.post(
                "/api/admin/login",
                json={"username": "张三", "password": "secret12"},
            )
        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json["code"], "INVALID_CREDENTIALS")
        with self.client.session_transaction() as admin_session:
            self.assertNotIn("admin_id", admin_session)

    def test_admin_login_replaces_normal_user_session(self):
        # 普通用户会话调用管理员登录接口时，成功后只保留管理员身份
        self._login_as_user()
        with patch.object(admin_accounts, "authenticate_admin", return_value=ADMIN_USER):
            response = self.client.post(
                "/api/admin/login",
                json={"username": "admin", "password": "secret12"},
            )
        self.assertEqual(response.status_code, 200)
        with self.client.session_transaction() as admin_session:
            self.assertIn("admin_id", admin_session)
            self.assertNotIn("user_id", admin_session)

    def test_admin_page_guards_are_separated(self):
        # 未登录访问管理界面 -> 管理员登录页
        response = self.client.get("/admin")
        self.assertEqual(response.status_code, 302)
        self.assertTrue(response.headers["Location"].endswith("/admin/login"))

        # 普通用户会话访问管理界面 -> 仍被送到管理员登录页
        self._login_as_user()
        response = self.client.get("/admin")
        self.assertEqual(response.status_code, 302)
        self.assertTrue(response.headers["Location"].endswith("/admin/login"))

        # 管理员会话访问普通用户工作台 -> 被送回管理后台
        self._login_as_admin()
        response = self.client.get("/index/all")
        self.assertEqual(response.status_code, 302)
        self.assertTrue(response.headers["Location"].endswith("/admin"))
        response = self.client.get("/")
        self.assertEqual(response.status_code, 302)
        self.assertTrue(response.headers["Location"].endswith("/admin"))

        # 管理员会话访问管理界面 -> 正常返回管理后台页面
        response = self.client.get("/admin")
        self.assertIn(response.status_code, (200, 302))
        if response.status_code == 302:
            self.assertNotIn("/admin/login", response.headers["Location"])
        response = self.client.get("/admin/login")
        self.assertEqual(response.status_code, 302)
        self.assertTrue(response.headers["Location"].endswith("/admin"))


@unittest.skipUnless(
    os.environ.get("INVOICE_MYSQL_TEST") == "1",
    "设置 INVOICE_MYSQL_TEST=1 后运行真实 MySQL 集成测试",
)
class AdminIntegrationTests(unittest.TestCase):
    def setUp(self):
        suffix = uuid.uuid4().hex[:8]
        self.admin_name = f"admin_{suffix}"
        self.user_name = f"user_{suffix}"
        self.password = "SafePass123!"
        self.created_user_ids = []
        self.created_admin_ids = []
        admin = admin_accounts.create_admin(
            self.admin_name, self.password, display_name="管理后台集成管理员"
        )
        self.created_admin_ids.append(admin["id"])
        self.app = create_app({"TESTING": True, "SECRET_KEY": "test-secret"})
        self.addCleanup(self._cleanup)

    def _cleanup(self):
        conn = get_db_connection()
        try:
            with conn.cursor() as cursor:
                if self.created_user_ids:
                    ids = self.created_user_ids
                    marks = ", ".join(["%s"] * len(ids))
                    cursor.execute(
                        f"SELECT application_id FROM account_application "
                        f"WHERE applicant_user_id IN ({marks})",
                        ids,
                    )
                    app_ids = [row["application_id"] for row in cursor.fetchall()]
                    if app_ids:
                        app_marks = ", ".join(["%s"] * len(app_ids))
                        cursor.execute(
                            f"DELETE FROM notification WHERE account_application_id IN ({app_marks})",
                            app_ids,
                        )
                    cursor.execute(
                        f"DELETE FROM notification WHERE recipient_user_id IN ({marks})", ids
                    )
                    cursor.execute(
                        f"DELETE FROM account_application WHERE applicant_user_id IN ({marks})",
                        ids,
                    )
                    cursor.execute(f"DELETE FROM admin_audit_log WHERE target LIKE %s", (f"%{self.user_name}%",))
                    cursor.execute(f"DELETE FROM login_user WHERE id IN ({marks})", ids)
                if self.created_admin_ids:
                    admin_marks = ", ".join(["%s"] * len(self.created_admin_ids))
                    cursor.execute(
                        f"DELETE FROM admin_audit_log WHERE operator_user_id IN ({admin_marks})",
                        self.created_admin_ids,
                    )
                    cursor.execute(
                        f"DELETE FROM admin_user WHERE id IN ({admin_marks})",
                        self.created_admin_ids,
                    )
            conn.commit()
        finally:
            conn.close()

    def test_register_then_approve_through_admin_api(self):
        result = auth_service.register_account(
            self.user_name,
            self.password,
            self.password,
            display_name="集成测试申请人",
            reason="验证管理后台账号审批",
            email=f"{self.user_name}@example.com",
        )
        self.created_user_ids.append(result["user_id"])

        client = self.app.test_client()
        # 管理员账号只能通过 /api/admin/login 登录，不能走普通用户登录接口
        wrong_portal = client.post(
            "/api/auth/login",
            json={"username": self.admin_name, "password": self.password},
        )
        self.assertEqual(wrong_portal.status_code, 401)

        login = client.post(
            "/api/admin/login",
            json={"username": self.admin_name, "password": self.password},
        )
        self.assertEqual(login.status_code, 200)
        self.assertEqual(login.json["redirect"], "/admin")
        self.assertEqual(client.get("/api/auth/me").status_code, 401)

        overview = client.get("/api/admin/overview")
        self.assertEqual(overview.status_code, 200)
        pending = [item for item in overview.json["data"]["applications"] if item["id"] == result["application_id"]]
        self.assertEqual(len(pending), 1)
        self.assertEqual(pending[0]["status"], "PENDING")
        self.assertEqual(pending[0]["name"], "集成测试申请人")
        self.assertTrue(any(log["action"] == "账号申请" for log in overview.json["data"]["logs"]))

        approved = client.post(f"/api/admin/applications/{result['application_id']}/approve", json={})
        self.assertEqual(approved.status_code, 200)
        updated = [item for item in approved.json["data"]["applications"] if item["id"] == result["application_id"]][0]
        self.assertEqual(updated["status"], "APPROVED")
        self.assertEqual(updated["reviewedBy"], "管理后台集成管理员")
        self.assertTrue(any(log["action"] == "账号审批" for log in approved.json["data"]["logs"]))

        user = auth_service.authenticate_user(self.user_name, self.password)
        self.assertEqual(user["account_status"], "ACTIVE")

        # 普通用户不能通过管理员登录接口登录，也不能访问管理接口
        user_client = self.app.test_client()
        user_login = user_client.post(
            "/api/auth/login",
            json={"username": self.user_name, "password": self.password},
        )
        self.assertEqual(user_login.status_code, 200)
        self.assertEqual(user_client.post(
            "/api/admin/login",
            json={"username": self.user_name, "password": self.password},
        ).status_code, 401)
        self.assertEqual(user_client.get("/api/admin/overview").status_code, 401)


if __name__ == "__main__":
    unittest.main()
