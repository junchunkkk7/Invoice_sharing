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
from app.auth.service import InvalidCredentials, InvalidState, ValidationError
from app.common.database import get_db_connection


ADMIN_USER = {
    "id": 31,
    "admin_id": 31,
    "username": "admin",
    "login_name": "admin",
    "display_name": "管理员",
    "account_status": "ACTIVE",
}

NORMAL_USER = {
    "user_id": 7,
    "login_name": "alice",
    "display_name": "张三",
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
        # 管理端路径只读写 admin_session Cookie，测试也要用管理端路径打开对应会话
        with self.client.session_transaction("/admin") as admin_session:
            admin_session.clear()
            admin_session["principal_type"] = "admin"
            admin_session["admin_id"] = admin_id
            admin_session["admin_username"] = "admin"

    def _login_as_user(self, user_id=7):
        # 默认路径属于普通用户侧，读写的是 session Cookie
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

    def test_grant_points_route_passes_payload(self):
        self._login_as_admin()
        with patch.object(admin_routes.accounts, "get_admin_by_id", return_value=ADMIN_USER):
            with patch.object(admin_service, "grant_points", return_value="已向 张三 赠送 50 积分") as grant:
                with patch.object(admin_service, "get_admin_snapshot", return_value=EMPTY_SNAPSHOT):
                    response = self.client.post(
                        "/api/admin/users/7/points/grant",
                        json={"amount": 50, "note": "活动奖励"},
                    )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["message"], "已向 张三 赠送 50 积分")
        self.assertEqual(response.json["data"], EMPTY_SNAPSHOT)
        self.assertEqual(grant.call_args.args[0]["id"], ADMIN_USER["id"])
        self.assertEqual(grant.call_args.args[1], 7)
        self.assertEqual(grant.call_args.args[2], 50)
        self.assertEqual(grant.call_args.args[3], "活动奖励")

    def test_revoke_grant_route_maps_invalid_state(self):
        self._login_as_admin()
        with patch.object(admin_routes.accounts, "get_admin_by_id", return_value=ADMIN_USER):
            with patch.object(
                admin_service,
                "revoke_grant",
                side_effect=InvalidState("这次赠送已经撤销过了。"),
            ):
                response = self.client.post("/api/admin/points/grants/9/revoke", json={})
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.json["code"], "INVALID_STATE")
        self.assertEqual(response.json["error"], "这次赠送已经撤销过了。")

    def test_grant_and_revoke_require_admin_login(self):
        self._login_as_user()
        self.assertEqual(
            self.client.post("/api/admin/users/7/points/grant", json={"amount": 10, "note": "测试"}).status_code,
            401,
        )
        self.assertEqual(self.client.post("/api/admin/points/grants/1/revoke", json={}).status_code, 401)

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
        set_cookie = " ".join(response.headers.getlist("Set-Cookie"))
        self.assertIn("admin_session=", set_cookie)
        with self.client.session_transaction("/admin") as admin_session:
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
        with self.client.session_transaction("/admin") as admin_session:
            self.assertNotIn("admin_id", admin_session)

    def test_admin_login_keeps_user_session_in_separate_cookie(self):
        # 同一浏览器先登录普通用户，再登录管理员：两份 Cookie 各自保存，普通用户登录态不被清掉
        self._login_as_user()
        with patch.object(admin_accounts, "authenticate_admin", return_value=ADMIN_USER):
            response = self.client.post(
                "/api/admin/login",
                json={"username": "admin", "password": "secret12"},
            )
        self.assertEqual(response.status_code, 200)
        set_cookie = " ".join(response.headers.getlist("Set-Cookie"))
        self.assertIn("admin_session=", set_cookie)
        with self.client.session_transaction("/admin") as admin_session:
            self.assertIn("admin_id", admin_session)
            self.assertNotIn("user_id", admin_session)
        with self.client.session_transaction() as user_session:
            self.assertEqual(user_session["user_id"], 7)
            self.assertEqual(user_session["username"], "alice")

    def test_user_login_keeps_admin_session_in_separate_cookie(self):
        # 反向场景：先登录管理员，再在普通用户登录接口登录，管理员登录态仍然保留
        self._login_as_admin()
        with patch.object(auth_service, "authenticate_user", return_value=NORMAL_USER):
            response = self.client.post(
                "/api/auth/login",
                json={"username": "alice", "password": "secret12"},
            )
        self.assertEqual(response.status_code, 200)
        set_cookie = " ".join(response.headers.getlist("Set-Cookie"))
        self.assertIn("session=", set_cookie)
        self.assertNotIn("admin_session=", set_cookie)
        with self.client.session_transaction() as user_session:
            self.assertEqual(user_session["user_id"], 7)
            self.assertNotIn("admin_id", user_session)
        with self.client.session_transaction("/admin") as admin_session:
            self.assertEqual(admin_session["admin_id"], ADMIN_USER["id"])

    def test_both_identities_work_in_same_browser(self):
        # 同一个测试客户端（模拟同一浏览器）同时保持两种身份时，两边接口和页面都各自正常
        self._login_as_user()
        with patch.object(admin_accounts, "authenticate_admin", return_value=ADMIN_USER):
            self.assertEqual(
                self.client.post(
                    "/api/admin/login",
                    json={"username": "admin", "password": "secret12"},
                ).status_code,
                200,
            )
        with patch.object(auth_service, "get_user_by_id", return_value=NORMAL_USER):
            user_me = self.client.get("/api/auth/me")
        self.assertEqual(user_me.status_code, 200)
        self.assertEqual(user_me.json["username"], "alice")
        with patch.object(admin_routes.accounts, "get_admin_by_id", return_value=ADMIN_USER):
            admin_me = self.client.get("/api/admin/me")
        self.assertEqual(admin_me.status_code, 200)
        self.assertEqual(admin_me.json["admin"]["username"], "admin")
        # 刷新用户工作台不会再被重定向到管理后台
        with self.client.get("/index/all") as workspace:
            self.assertEqual(workspace.status_code, 200)
            self.assertFalse(workspace.headers.get("Location"))
        # 刷新管理后台也不再被送到登录页
        with self.client.get("/admin") as admin_page:
            self.assertIn(admin_page.status_code, (200, 302))
            if admin_page.status_code == 302:
                self.assertNotIn("/admin/login", admin_page.headers["Location"])

    def test_logout_only_clears_own_session(self):
        self._login_as_admin()
        self._login_as_user()
        # 管理员退出只清 admin_session，普通用户仍保持登录
        self.assertEqual(self.client.post("/api/admin/logout").status_code, 200)
        with self.client.session_transaction("/admin") as admin_session:
            self.assertNotIn("admin_id", admin_session)
        with self.client.session_transaction() as user_session:
            self.assertEqual(user_session["user_id"], 7)
        # 重新写入管理员会话后，普通用户退出也不影响管理员
        self._login_as_admin()
        self.assertEqual(self.client.post("/api/auth/logout").status_code, 200)
        with self.client.session_transaction() as user_session:
            self.assertNotIn("user_id", user_session)
        with self.client.session_transaction("/admin") as admin_session:
            self.assertEqual(admin_session["admin_id"], ADMIN_USER["id"])

    def test_admin_page_guards_are_separated(self):
        # 未登录访问管理界面 -> 管理员登录页
        response = self.client.get("/admin")
        self.assertEqual(response.status_code, 302)
        self.assertTrue(response.headers["Location"].endswith("/admin/login"))

        # 普通用户会话访问管理界面 -> 仍被送到管理员登录页，工作台正常
        self._login_as_user()
        response = self.client.get("/admin")
        self.assertEqual(response.status_code, 302)
        self.assertTrue(response.headers["Location"].endswith("/admin/login"))
        with self.client.get("/index/all") as response:
            self.assertEqual(response.status_code, 200)

        # 全新浏览器只登录管理员：管理后台正常，/index/* 与 / 不再因为管理员身份被重定向
        admin_client = self.app.test_client()
        with admin_client.session_transaction("/admin") as admin_session:
            admin_session["principal_type"] = "admin"
            admin_session["admin_id"] = ADMIN_USER["id"]
            admin_session["admin_username"] = "admin"
        with admin_client.get("/admin") as response:
            self.assertIn(response.status_code, (200, 302))
            if response.status_code == 302:
                self.assertNotIn("/admin/login", response.headers["Location"])
        response = admin_client.get("/admin/login")
        self.assertEqual(response.status_code, 302)
        self.assertTrue(response.headers["Location"].endswith("/admin"))
        for path in ("/index/all", "/"):
            with admin_client.get(path) as response:
                self.assertEqual(response.status_code, 200)
                self.assertFalse(response.headers.get("Location"))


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
                    cursor.execute(f"DELETE FROM point_ledger WHERE user_id IN ({marks})", ids)
                    cursor.execute(f"DELETE FROM point_account WHERE user_id IN ({marks})", ids)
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

    def test_admin_grant_points_adjust_revoke_and_notify(self):
        result = auth_service.register_account(
            self.user_name,
            self.password,
            self.password,
            display_name="赠送测试用户",
            reason="验证管理员赠送积分",
            email=f"{self.user_name}@example.com",
        )
        user_id = result["user_id"]
        self.created_user_ids.append(user_id)

        client = self.app.test_client()
        login = client.post(
            "/api/admin/login",
            json={"username": self.admin_name, "password": self.password},
        )
        self.assertEqual(login.status_code, 200)
        self.assertEqual(
            client.post(f"/api/admin/applications/{result['application_id']}/approve", json={}).status_code,
            200,
        )

        # 参数校验：备注必填；积分必须是整数、不能为 0、不能超过单次上限
        empty_note = client.post(
            f"/api/admin/users/{user_id}/points/grant", json={"amount": 10, "note": "   "}
        )
        self.assertEqual(empty_note.status_code, 400)
        self.assertEqual(empty_note.json["code"], "NOTE_REQUIRED")
        for bad in (0, 5.5, "10", True, 100001, None):
            response = client.post(
                f"/api/admin/users/{user_id}/points/grant", json={"amount": bad, "note": "测试"}
            )
            self.assertEqual(response.status_code, 400, f"amount={bad!r} 应被拒绝")

        # 减少积分不能把余额扣成负数
        too_much = client.post(
            f"/api/admin/users/{user_id}/points/grant", json={"amount": -10, "note": "扣减"}
        )
        self.assertEqual(too_much.status_code, 409)
        self.assertIn("余额不足", too_much.json["error"])

        # 增加 50 积分：余额、流水、审计日志
        granted = client.post(
            f"/api/admin/users/{user_id}/points/grant", json={"amount": 50, "note": "活动奖励"}
        )
        self.assertEqual(granted.status_code, 200)
        self.assertIn("赠送 50 积分", granted.json["message"])
        ledger = granted.json["data"]["ledger"]
        grant_row = next(
            row for row in ledger
            if row["type"] == "ADMIN_GRANT" and row["username"] == self.user_name and row["delta"] == 50.0
        )
        self.assertEqual(grant_row["balanceAfter"], 50.0)
        self.assertEqual(grant_row["note"], "活动奖励")
        self.assertFalse(grant_row["revoked"])
        self.assertTrue(
            any(
                log["action"] == "积分管理"
                and self.user_name in log["target"]
                and "赠送 50 积分（备注：活动奖励）" in log["detail"]
                for log in granted.json["data"]["logs"]
            )
        )

        # 减少 20 积分
        reduced = client.post(
            f"/api/admin/users/{user_id}/points/grant", json={"amount": -20, "note": "误发扣回"}
        )
        self.assertEqual(reduced.status_code, 200)
        self.assertIn("扣减 20 积分", reduced.json["message"])
        reduce_row = next(
            row for row in reduced.json["data"]["ledger"]
            if row["type"] == "ADMIN_GRANT" and row["username"] == self.user_name and row["delta"] == -20.0
        )
        self.assertEqual(reduce_row["balanceAfter"], 30.0)

        # 余额只有 30 时撤销 +50：余额不足，拒绝撤销
        blocked = client.post(f"/api/admin/points/grants/{grant_row['id']}/revoke", json={})
        self.assertEqual(blocked.status_code, 409)
        self.assertIn("余额不足", blocked.json["error"])

        # 先撤销 -20（返还 20，余额回到 50），该行标记为已撤销
        undo_reduce = client.post(f"/api/admin/points/grants/{reduce_row['id']}/revoke", json={})
        self.assertEqual(undo_reduce.status_code, 200)
        revoke_credit = next(
            row for row in undo_reduce.json["data"]["ledger"]
            if row["type"] == "ADMIN_GRANT_REVOKE" and row["delta"] == 20.0
        )
        self.assertEqual(revoke_credit["balanceAfter"], 50.0)
        self.assertIn("撤销赠送：误发扣回", revoke_credit["note"])
        reduce_after = next(
            row for row in undo_reduce.json["data"]["ledger"] if row["id"] == reduce_row["id"]
        )
        self.assertTrue(reduce_after["revoked"])
        self.assertEqual(
            client.post(f"/api/admin/points/grants/{reduce_row['id']}/revoke", json={}).status_code, 409
        )

        # 再撤销 +50（扣回 50，余额回到 0）
        undo_grant = client.post(f"/api/admin/points/grants/{grant_row['id']}/revoke", json={})
        self.assertEqual(undo_grant.status_code, 200)
        grant_after = next(
            row for row in undo_grant.json["data"]["ledger"] if row["id"] == grant_row["id"]
        )
        self.assertTrue(grant_after["revoked"])
        revoke_debit = next(
            row for row in undo_grant.json["data"]["ledger"]
            if row["type"] == "ADMIN_GRANT_REVOKE" and row["delta"] == -50.0
        )
        self.assertEqual(revoke_debit["balanceAfter"], 0.0)

        # 同一笔赠送不能重复撤销；非 ADMIN_GRANT 流水不能撤销；不存在的流水返回 404
        again = client.post(f"/api/admin/points/grants/{grant_row['id']}/revoke", json={})
        self.assertEqual(again.status_code, 409)
        self.assertIn("已经撤销过", again.json["error"])
        not_grant = client.post(f"/api/admin/points/grants/{revoke_credit['id']}/revoke", json={})
        self.assertEqual(not_grant.status_code, 409)
        self.assertIn("只能撤销管理员赠送", not_grant.json["error"])
        self.assertEqual(
            client.post("/api/admin/points/grants/999999999/revoke", json={}).status_code, 404
        )

        # 最终余额与通知条数（2 次赠送 + 2 次撤销，共 4 条站内通知）
        conn = get_db_connection()
        try:
            with conn.cursor() as cursor:
                cursor.execute(
                    "SELECT balance FROM point_account WHERE user_id = %s", (user_id,)
                )
                self.assertEqual(float(cursor.fetchone()["balance"]), 0.0)
                cursor.execute(
                    "SELECT COUNT(*) AS n FROM notification "
                    "WHERE recipient_user_id = %s AND message_type = 'POINT_RESULT'",
                    (user_id,),
                )
                self.assertEqual(int(cursor.fetchone()["n"]), 4)
        finally:
            conn.close()

        # 停用的用户不能赠送积分
        self.assertEqual(
            client.post(f"/api/admin/users/{user_id}/status", json={"status": "DISABLED"}).status_code,
            200,
        )
        disabled = client.post(
            f"/api/admin/users/{user_id}/points/grant", json={"amount": 10, "note": "停用后赠送"}
        )
        self.assertEqual(disabled.status_code, 409)
        self.assertIn("已停用", disabled.json["error"])


if __name__ == "__main__":
    unittest.main()
