"""Set INVOICE_MYSQL_TEST=1 for an isolated test schema on the configured MySQL server."""
from contextlib import contextmanager
from datetime import date
from decimal import Decimal
from io import BytesIO
import json
import os
import subprocess
from threading import Thread
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
import uuid
from werkzeug.serving import make_server
from zipfile import ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from app import create_app
from app.common import database
from app.invoices.library import invoice_fields, list_query, local_checks
from app.invoices.routes import CREATE_USER_INVOICE_TABLE, CREATE_TABLE

BASE = "/api/user/invoices"
ROOT = Path(__file__).resolve().parents[1]


@contextmanager
def isolated_app(legacy_share=False):
    """A unique empty database, a private upload directory and two test accounts."""
    connect = database._connection
    schema = "invoice_test_" + uuid.uuid4().hex

    def test_connection():
        conn = connect()
        conn.select_db(schema)
        return conn

    with connect() as admin, admin.cursor() as cursor:
        cursor.execute(f"CREATE DATABASE `{schema}` CHARACTER SET utf8mb4")
        try:
            with patch.object(database, "_connection", test_connection), tempfile.TemporaryDirectory() as uploads:
                with database.transaction() as db:
                    db.execute("CREATE TABLE login_user (id INT PRIMARY KEY, username VARCHAR(50) UNIQUE, "
                               "password VARCHAR(255)) ENGINE=InnoDB")
                    db.execute("INSERT INTO login_user VALUES (1,'alice','demo'), (2,'bob','demo')")
                    db.execute(CREATE_USER_INVOICE_TABLE)
                    db.execute("INSERT INTO user_invoice (id,owner_user_id,original_name,stored_name,mime_type,"
                               "file_size_bytes,invoice_date,amount,seller,buyer,goods,category,uploaded_at) "
                               "VALUES (%s,1,'legacy.jpg','legacy.jpg','image/jpeg',1,'2026-10-11',100.20,"
                               "'原销售方','旧购方','纸张','办公用品','2025-12-01')", ("a" * 32,))
                    if legacy_share:
                        db.execute(CREATE_TABLE)
                        db.execute("INSERT INTO shared_invoice (id, original_name, stored_name, mime_type, "
                                   "invoice_date, amount, seller, category, uploaded_by) "
                                   "SELECT id, original_name, stored_name, mime_type, invoice_date, amount, "
                                   "seller, category, 'alice' FROM user_invoice")
                (Path(uploads) / "legacy.jpg").write_bytes((ROOT / "发票案例2.jpg").read_bytes())
                app = create_app({"TESTING": True, "SECRET_KEY": "test", "INVOICE_UPLOAD_FOLDER": uploads})
                runner = app.test_cli_runner()
                result = runner.invoke(args=["shared_invoices", "init-library"])
                if result.exit_code:
                    raise RuntimeError(result.output) from result.exception
                yield app
        finally:
            cursor.execute(f"DROP DATABASE `{schema}`")


class LibraryValidationTests(unittest.TestCase):
    def test_loading_old_database_does_not_upgrade_it(self):
        app = create_app({"TESTING": True})
        client = app.test_client()
        with client.session_transaction() as user:
            user["username"] = "alice"
        with patch("app.invoices.routes._query", side_effect=[[{"id": 1}], []]) as query:
            response = client.get(BASE)
            self.assertEqual(response.status_code, 503)
            self.assertIn("尚未初始化", response.json["error"])
            self.assertTrue(all(call.args[0].startswith("SELECT ") for call in query.call_args_list))

    def test_invalid_fields(self):
        for bad in ({"amount": "0"}, {"amount": "NaN"}, {"amount": "0.001"}, {"invoice_type": "其他"},
                    {"seller": ""}, {"note": "长" * 101}, {"date": "2026-02-29"}, {"items": [{}]}):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                invoice_fields(bad, partial=True)

    def test_filter_ranges_and_zero(self):
        for args in ({"sort": "invalid"}, {"min_amount": "9", "max_amount": "1"},
                     {"start_date": "2026-01-02", "end_date": "2026-01-01"}):
            with self.assertRaises(ValueError):
                list_query(1, args)
        sql, params = list_query(1, {"max_amount": "0", "buyer": "购买方"})
        self.assertIn("amount <= %s", sql)
        self.assertEqual(params, (1, "购买方", Decimal("0")))

    def test_local_check_only(self):
        row = dict(invoice_number="12345678", invoice_date=date.today(), amount=Decimal("295.00"),
                   pre_tax_amount=Decimal("278.30"), tax_amount=Decimal("16.70"))
        self.assertEqual(local_checks(row, False), [])
        row["amount"] += 1
        self.assertEqual(len(local_checks(row, True)), 2)


class WorkspaceRouteTests(unittest.TestCase):
    def test_workspace_page_paths(self):
        app = create_app({"TESTING": True})
        client = app.test_client()
        with patch("app.auth.routes.vue_entry", side_effect=lambda path="": f"vue:{path}"):
            for page in ("all", "unlinked", "linked", "reimburse", "projectShare", "personal", "verify", "mail", "trash", "imports", "home"):
                response = client.get(f"/index/{page}")
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.get_data(as_text=True), f"vue:index/{page}")
        for path in ("/index", "/index/all_invoice", "/index/unknown"):
            response = client.get(path)
            self.assertEqual(response.status_code, 302)
            self.assertTrue(response.headers["Location"].endswith("/index/all"))

    def test_favicon_available(self):
        app = create_app({"TESTING": True})
        response = app.test_client().get("/favicon.ico")
        self.assertEqual(response.status_code, 200)
        self.assertIn("icon", response.headers.get("Content-Type", ""))
        self.assertTrue(response.data)
        response.close()


@unittest.skipUnless(os.environ.get("INVOICE_MYSQL_TEST") == "1", "Requires temporary MySQL schema")
class LibraryMySQLTests(unittest.TestCase):
    def setUp(self):
        fixtures = isolated_app()
        self.app = fixtures.__enter__()
        self.addCleanup(fixtures.__exit__, None, None, None)
        self.client = self.app.test_client()
        self.bob = self.app.test_client()
        for client, name in [(self.client, "alice"), (self.bob, "bob")]:
            with client.session_transaction() as user:
                user["username"] = name

    def upload(self, client):
        result = client.post(BASE, data={
            "file": (BytesIO((ROOT / "发票案例1.jpg").read_bytes()), "票据.jpg"),
            "invoice_date": "2026-05-05", "amount": "295", "category": "餐饮费",
            "buyer": "购买方", "seller": "销售方A", "goods": "餐饮服务", "invoice_type": "普票",
            "invoice_number": "26442000004898123161", "pre_tax_amount": "278.30", "tax_amount": "16.70",
            "items": json.dumps([{"name": "餐费", "quantity": "1"}]),
        })
        self.assertEqual(result.status_code, 201, result.data)
        return result.json["invoice"]["id"]

    def test_upgrade_and_list(self):
        repeat = self.app.test_cli_runner().invoke(args=["shared_invoices", "init-library"])
        self.assertEqual(repeat.exit_code, 0, repeat.output)
        first = self.client.get(BASE)
        self.assertEqual(first.status_code, 200, first.data)
        self.assertEqual(first.json["invoices"][0]["invoice_type"], "")
        self.app.extensions.pop("user_invoice_table_ready")
        new = self.upload(self.client)
        self.upload(self.bob)
        for order in ("import_desc", "date_asc", "import_asc", "date_desc"):
            found = self.client.get(BASE, query_string={"sort": order}).json["invoices"]
            self.assertEqual(len(found), 2)
            self.assertEqual(found[0]["id"], new if order in ("import_desc", "date_asc") else "a" * 32)
        args = dict(q="餐饮", min_amount=295, max_amount=295, buyer="购买方", seller="销售方A",
                    category="餐饮费", status="unlinked", invoice_type="普票",
                    start_date="2026-05-05", end_date="2026-05-05")
        result = self.client.get(BASE, query_string=args).json["invoices"]
        self.assertEqual([r["id"] for r in result], [new])
        self.assertEqual(result[0]["items"][0]["name"], "餐费")
        self.assertEqual(self.client.get(BASE + "?invoice_type=专票").json["invoices"], [])
        self.assertEqual(self.client.get(BASE + "?max_amount=0").json["invoices"], [])
        self.assertEqual(self.client.get(BASE + "?sort=bad").status_code, 400)

    def test_category_management_is_private(self):
        path = "/api/user/categories"
        system = self.client.get(path).json["categories"]
        self.assertEqual([row["name"] for row in system if row["system"]],
                         ["差旅费", "餐饮费", "邮寄费", "通讯费", "租赁费", "福利费", "生活费", "材料费", "日杂费", "交通费"])
        self.assertEqual(self.client.post(path, json={"name": "交通费"}).status_code, 409)
        created = self.client.post(path, json={"name": " 办公耗材 ", "rule": "纸张，墨盒"})
        self.assertEqual(created.status_code, 201, created.data)
        category = created.json["category"]
        self.assertEqual(category["name"], "办公耗材")
        self.assertEqual(category["rule"], "纸张，墨盒")
        self.assertEqual(self.client.post(path, json={"name": "办公耗材"}).status_code, 409)
        item = self.upload(self.client)
        self.client.patch(f"{BASE}/{item}", json={"category": category["name"]})
        target = f"{path}/{category['id']}"
        self.assertEqual(self.bob.get(path).json["categories"], system)
        self.assertEqual(self.bob.delete(target).status_code, 404)
        self.assertEqual(self.client.patch(target, json={"name": "办公支出"}).status_code, 200)
        self.assertEqual(self.client.delete(target).status_code, 200)
        self.assertEqual(self.client.get(f"{BASE}/{item}").json["invoice"]["category"], "办公支出")

    def test_deduplicate_keeps_linked_and_other_accounts(self):
        duplicate = self.upload(self.client)
        linked = self.upload(self.client)
        different = self.upload(self.client)
        numberless = self.upload(self.client)
        bob = self.upload(self.bob)
        self.client.patch(f"{BASE}/{different}", json={"amount": "296.00"})
        self.client.patch(f"{BASE}/{numberless}", json={"invoice_number": ""})
        self.assertEqual(self.client.post("/api/user/claims", json={"ids": [linked], "name": "出差"}).status_code, 200)
        url = BASE + "/deduplicate"
        self.assertEqual(self.client.post(url).json, {"removed": 1})
        self.assertEqual(self.client.post(url).json, {"removed": 0})
        context = self.client.get(BASE + "?context=1").json
        self.assertEqual({row["id"] for row in context["trash"]}, {duplicate})
        self.assertTrue({linked, different, numberless} <= {row["id"] for row in context["invoices"]})
        self.assertEqual(self.bob.get(f"{BASE}/{bob}").status_code, 200)
        self.assertEqual(self.client.post(f"{BASE}/{duplicate}/restore").status_code, 200)

    def test_personal_detail_lifecycle(self):
        item = self.upload(self.client)
        url = BASE + "/" + item
        self.assertEqual(self.app.test_client().get(url).status_code, 401)
        self.assertEqual(self.bob.get(url).status_code, 404)
        self.assertEqual(self.bob.patch(url, json={"seller": "x"}).status_code, 404)
        self.assertEqual(self.bob.delete(url).status_code, 404)
        self.assertEqual(self.client.post(url + "/verify").json["issues"], [])
        self.assertEqual(self.client.post(url + "/share", json={"scope": "all"}).status_code, 200)
        edit = self.client.patch(url, json={"note": "差旅", "category": "交通费", "amount": "322.00",
                                            "items": [{"name": "车票"}]})
        self.assertEqual(edit.json["invoice"]["amount"], 322)
        self.assertTrue(self.client.post(url + "/verify").json["issues"])
        attach = self.client.post(url + "/attachments", data={"file": (BytesIO(b"sample"), "行程单.pdf")})
        self.assertEqual(attach.status_code, 201)
        link = attach.json["attachments"][0]["url"]
        self.assertEqual(self.bob.get(link).status_code, 404)
        with self.client.get(link) as resp:
            self.assertEqual(resp.data, b"sample")
        self.assertEqual(self.client.delete(url).status_code, 200)
        for path in (url, url + "/file", link):
            self.assertEqual(self.client.get(path).status_code, 404)
        self.assertEqual(len(self.client.get(BASE + "?context=1").json["trash"]), 1)
        shared = self.bob.get("/api/invoices").json["invoices"][0]
        self.assertEqual(shared["category"], "餐饮费")
        with self.bob.get(shared["file_url"]) as resp:
            self.assertEqual(resp.status_code, 200)
        self.assertEqual(self.client.post(url + "/restore").status_code, 200)
        restored = self.client.get(url).json
        self.assertEqual(restored["invoice"]["note"], "差旅")
        self.assertEqual(restored["invoice"]["items"][0]["name"], "车票")
        self.assertEqual(restored["attachments"][0]["url"], link)

    def test_private_sharing(self):
        with database.transaction() as db:
            db.execute("INSERT INTO login_user VALUES (3,'eve','demo')")
        eve = self.app.test_client()
        with eve.session_transaction() as user:
            user["username"] = "eve"
        item = self.upload(self.client)
        self.client.patch(BASE + "/" + item, json={"note": "仅供个人查看"})
        shared = "/api/invoices"
        path = shared + "/" + item
        post = BASE + "/share"
        data = {"ids": [item], "scope": "selected", "recipient_ids": [2]}
        users = self.client.get(shared + "/recipients?q=bob").json["users"]
        self.assertEqual(users, [{"id": 2, "username": "bob"}])
        for invalid in ({"recipient_ids": []}, {"recipient_ids": [1]}, {"recipient_ids": [999]},
                        {"scope": "all"}, {"scope": "none"}):
            self.assertEqual(self.client.post(post, json={**data, **invalid}).status_code, 400)
        self.assertEqual(self.client.post(post, json={**data, "ids": [item, "b"*32]}).status_code, 404)
        self.assertEqual(self.client.get(shared).json["invoices"], [])
        self.assertEqual(self.client.post(post, json=data).status_code, 200)
        self.assertEqual(self.client.post(post, json=data).status_code, 409)
        self.assertEqual(self.client.get(shared + "?view=mine").json["invoices"][0]["recipients"], ["bob"])
        self.assertEqual(self.client.post(path + "/save").status_code, 409)
        self.assertEqual(self.bob.get(shared + "?view=mine").json["invoices"], [])
        row = self.bob.get(shared + "?view=received&q=alice&min_amount=295&max_amount=295"
                           "&category=餐饮费&start_date=2026-05-05&end_date=2026-05-05").json["invoices"][0]
        self.assertFalse(row["is_mine"])
        self.assertFalse(row["saved"])
        self.assertEqual(row["recipients"], [])
        self.assertEqual(self.bob.get(shared + "?max_amount=294").json["invoices"], [])
        self.assertEqual(self.bob.get(shared + "?min_amount=4&max_amount=3").status_code, 400)
        self.assertEqual(eve.get(shared).json["invoices"], [])
        self.assertEqual(eve.get(path + "/file").status_code, 404)
        self.assertEqual(eve.post(path + "/save").status_code, 404)
        self.assertEqual(self.bob.delete(path).status_code, 404)
        self.assertEqual(self.client.post(BASE + "/" + "a"*32 + "/share", json={"scope": "all"}).status_code, 200)
        ids = {"ids": ["a"*32, item]}
        self.assertEqual(eve.post(shared + "/archive", json=ids).status_code, 404)
        with self.bob.post(shared + "/archive", json=ids) as resp:
            with ZipFile(BytesIO(resp.data)) as bundle:
                self.assertEqual(len(bundle.namelist()), 2)
                self.assertIn((ROOT / "发票案例1.jpg").read_bytes(), [bundle.read(f) for f in bundle.namelist()])
        result = self.bob.post(path + "/save")
        self.assertEqual(result.status_code, 201, result.data)
        saved = result.json["invoice_id"]
        self.assertTrue(self.bob.get(shared + "?view=received").json["invoices"][0]["saved"])
        self.assertEqual(self.bob.post(path + "/save").status_code, 409)
        self.assertEqual(self.bob.delete(BASE + "/" + saved).status_code, 200)
        self.assertIn("回收站", self.bob.post(path + "/save").json["error"])
        self.bob.post(BASE + "/" + saved + "/restore")
        self.assertEqual(self.client.delete(path).status_code, 200)
        self.assertEqual(self.bob.get(path + "/file").status_code, 404)
        self.assertEqual(self.bob.post(path + "/save").status_code, 404)
        self.assertEqual(self.bob.post(shared + "/archive", json=ids).status_code, 404)
        self.assertFalse(self.client.get(BASE).json["invoices"][0]["is_shared"])
        copy = self.bob.get(BASE).json["invoices"][0]
        self.assertEqual(copy["source_shared_by"], "alice")
        self.assertEqual(copy["note"], "")
        self.assertEqual(copy["items"][0]["name"], "餐费")
        with self.bob.get(copy["file_url"]) as resp:
            self.assertEqual(resp.data, (ROOT / "发票案例1.jpg").read_bytes())
        self.assertEqual(self.bob.post("/api/user/claims", json={"ids": [saved], "name": "副本"}).status_code, 200)
        self.assertEqual(self.client.post("/api/user/claims", json={"ids": [item], "name": "原票"}).status_code, 409)
        self.assertEqual(self.client.post(post, json={**data, "recipient_ids": [3]}).status_code, 200)
        self.assertEqual(self.bob.get(path + "/file").status_code, 404)

    def test_duplicate_number_or_file(self):
        item = self.upload(self.client)
        other = self.upload(self.bob)
        self.client.post(BASE + "/" + item + "/share", json={"scope": "all"})
        path = "/api/invoices/" + item + "/save"
        with database.transaction() as db:
            db.execute("UPDATE user_invoice SET file_size_bytes=1 WHERE id=%s", (other,))
        self.assertEqual(self.bob.post(path).status_code, 409)
        with database.transaction() as db:
            db.execute("UPDATE user_invoice SET file_size_bytes=%s, invoice_number='' WHERE id=%s",
                       ((ROOT / "发票案例1.jpg").stat().st_size, other))
        self.assertEqual(self.bob.post(path).status_code, 409)
        self.assertEqual(len(self.bob.get(BASE).json["invoices"]), 1)

    def test_move_and_link(self):
        alice = self.upload(self.client)
        bob = self.upload(self.bob)
        folder = self.client.post("/api/user/folders", json={"name": "行程"}).json["folder"]["id"]
        move = BASE + "/move"
        self.assertEqual(self.bob.post(move, json={"ids": [bob], "folder_id": folder}).status_code, 404)
        self.assertEqual(self.client.post(move, json={"ids": [alice], "folder_id": folder}).status_code, 200)
        self.assertEqual(self.client.get(BASE + "/" + alice).json["invoice"]["folder"], folder)
        self.assertEqual(self.client.delete("/api/user/folders/" + folder).status_code, 200)
        self.assertEqual(self.client.get(BASE + "/" + alice).json["invoice"]["folder"], "")
        claim = "/api/user/claims"
        self.assertEqual(self.client.post(claim, json={"ids": [alice, bob], "name": "报销"}).status_code, 404)
        self.assertEqual(self.client.post(claim, json={"ids": [alice], "name": "报销"}).status_code, 200)
        self.assertEqual(self.client.post(claim, json={"ids": [alice], "name": "重复"}).status_code, 409)
        self.assertEqual(self.client.delete(BASE + "/" + alice).status_code, 409)
        self.assertEqual(self.client.get(BASE + "?status=linked").json["invoices"][0]["claim_name"], "报销")

    @unittest.skipUnless(os.environ.get("INVOICE_BROWSER_TEST") == "1", "Requires Playwright and Chrome")
    def test_library_browser(self):
        self.browser("invoice_browser.cjs")

    @unittest.skipUnless(os.environ.get("INVOICE_BROWSER_TEST") == "1", "Requires Playwright and Chrome")
    def test_sharing_browser(self):
        self.upload(self.client)
        self.browser("sharing_browser.cjs")

    def browser(self, script):
        with make_server("127.0.0.1", 0, self.app) as server:
            thread = Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                subprocess.run(
                    ["node", "tests/" + script, str(server.server_port)],
                    cwd=ROOT, check=True, timeout=210,
                )
            finally:
                server.shutdown()
                thread.join()


@unittest.skipUnless(os.environ.get("INVOICE_MYSQL_TEST") == "1", "Requires temporary MySQL schema")
class SharingMigrationTests(unittest.TestCase):
    def test_legacy_shared_invoice(self):
        with isolated_app(legacy_share=True) as app:
            client = app.test_client()
            with client.session_transaction() as user:
                user["username"] = "alice"
            row = client.get("/api/invoices").json["invoices"][0]
            self.assertTrue(row["is_mine"])
            self.assertEqual(row["scope"], "all")
            self.assertEqual(client.delete("/api/invoices/" + row["id"]).status_code, 200)
