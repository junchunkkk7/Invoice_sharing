"""A small in-memory store for HTTP tests that don't require a MySQL server."""

from contextlib import contextmanager
from decimal import Decimal
import sqlite3
from unittest.mock import patch


class InvoiceFixture:
    def __init__(self, test):
        self.db = sqlite3.connect(":memory:")
        test.addCleanup(self.db.close)
        self.db.row_factory = lambda cur, row: dict(zip([col[0] for col in cur.description], row))
        self.db.executescript("""
            CREATE TABLE login_user(id INTEGER PRIMARY KEY, username TEXT);
            INSERT INTO login_user VALUES (1,'alice'), (2,'bob');
            CREATE TABLE user_invoice(id TEXT PRIMARY KEY, owner_user_id, original_name, stored_name,
              mime_type, file_size_bytes, invoice_date, amount, seller, buyer, goods, category,
              invoice_number, invoice_type, title, seller_tax_id, issuer, pre_tax_amount, tax_amount,
              note, items, uploaded_at DEFAULT CURRENT_TIMESTAMP, folder_id, claim_id, claimed_at, claim_seq, deleted_at,
              source_share_id, source_shared_by);
            CREATE TABLE invoice_claim(id, owner_user_id, name, created_at, updated_at);
            CREATE TABLE shared_invoice(id TEXT PRIMARY KEY, owner_user_id, original_name, stored_name,
              mime_type, invoice_date, amount, seller, buyer, goods, category, invoice_number,
              uploaded_at DEFAULT CURRENT_TIMESTAMP, uploaded_by, scope, origin_id, details,
              review_status DEFAULT 'PENDING', review_reason, reviewed_by, reviewed_at,
              used_by_user_id, used_at);
            CREATE TABLE shared_invoice_recipient(invoice_id, user_id);
            CREATE TABLE point_account(user_id INTEGER PRIMARY KEY, balance INTEGER NOT NULL DEFAULT 0);
            CREATE TABLE point_ledger(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id, delta, balance_after,
              type, ref_id, note, created_at DEFAULT CURRENT_TIMESTAMP);
            INSERT INTO point_account VALUES (1, 100000), (2, 100000);
        """)
        for target, value in [
            ("app.invoices.routes._shared.con_my_sql", self.query),
            ("app.invoices.routes._shared.transaction", self.transaction),
            ("app.invoices.sharing.transaction", self.transaction),
        ]:
            stub = patch(target, value)
            stub.start()
            test.addCleanup(stub.stop)

    @contextmanager
    def transaction(self):
        with self.db:
            yield self

    def execute(self, sql, params=()):
        sql = sql.replace("%s", "?").replace(" FOR UPDATE", "").replace(" FOR SHARE", "")
        self.cursor = self.db.execute(sql, tuple(str(v) if isinstance(v, Decimal) else v for v in params))

    def executemany(self, sql, rows):
        self.db.executemany(sql.replace("%s", "?"), rows)

    def fetchall(self):
        return self.cursor.fetchall()

    def fetchone(self):
        return self.cursor.fetchone()

    def query(self, sql, params=()):
        if "information_schema.COLUMNS" in sql:
            return [{"COLUMN_NAME": "present"}]
        with self.transaction():
            self.execute(sql, params)
            return self.fetchall() if self.cursor.description else self.cursor.rowcount
