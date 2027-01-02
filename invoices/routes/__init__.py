# 路由包入口模块：创建共享发票 Blueprint、注册数据库初始化命令，并汇总导入各业务路由子模块。
from pathlib import Path

from flask import Blueprint

from app.invoices.routes import _shared as shared
from app.invoices.routes._shared import (
    DOWNLOAD_ONLY_EXTENSIONS,
    MAX_FILE_SIZE,
    _batch_ids,
    _body,
    _current_user_id,
    _ensure_category_table,
    _ensure_table,
    _ensure_user_invoice_table,
    _ensure_verification_table,
    _invoice,
    _invoice_mime,
    _login_required,
    _personal,
    _query,
    _selected_rows,
    _upload,
)
from app.invoices.routes.schema import (
    CREATE_TABLE,
    CREATE_USER_INVOICE_TABLE,
    CREATE_VERIFICATION_TABLE,
)
from app.invoices.routes.serializers import _serialize, _serialize_user_invoice

bp = Blueprint("shared_invoices", __name__)

from app.invoices.routes.details import (  # noqa: E402
    _attachments,
    _detail_fields,
    _detail_payload,
    _purge_deleted_invoices,
)


@bp.cli.command("init-library")
def init_library():
    """Explicitly install the invoice library on a new or legacy database."""
    shared._query(CREATE_USER_INVOICE_TABLE)
    migrations = Path(__file__).resolve().parents[2] / "migrations"
    migration = migrations / "001_invoice_library.sql"
    # MySQL 8 applies the entire column migration in one atomic ALTER.
    if not shared._query("SHOW COLUMNS FROM user_invoice LIKE 'deleted_at'"):
        for statement in migration.read_text(encoding="utf-8").split(";"):
            if statement.strip():
                shared._query(statement.strip())
    shared._query(CREATE_TABLE)
    # MySQL commits each DDL statement separately. Resume a partial upgrade safely.
    sql = (migrations / "002_invoice_sharing.sql").read_text(encoding="utf-8")
    personal, shared_table, backfill, finalize, recipients = [s.strip() for s in sql.split(";") if s.strip()]
    if not shared._query("SHOW COLUMNS FROM user_invoice LIKE 'source_share_id'"):
        shared._query(personal)
    if not shared._query("SHOW COLUMNS FROM shared_invoice LIKE 'owner_user_id'"):
        shared._query(shared_table)
    if shared._query("SHOW COLUMNS FROM shared_invoice LIKE 'scope'")[0]["Null"] == "YES":
        shared._query(backfill)
        shared._query(finalize)
    shared._query(recipients)
    shared._query((migrations / "003_invoice_category.sql").read_text(encoding="utf-8").strip().rstrip(";"))
    shared._query(CREATE_VERIFICATION_TABLE)
    shared._query((migrations / "013_user_mailbox.sql").read_text(encoding="utf-8").strip().rstrip(";"))
    # 007：报销单详情（报销单修改时间、发票加入报销单时间与关联索引），逐列检查以支持重复执行
    if not shared._query("SHOW COLUMNS FROM invoice_claim LIKE 'updated_at'"):
        shared._query("ALTER TABLE invoice_claim ADD COLUMN updated_at DATETIME NOT NULL "
                      "DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at")
    if not shared._query("SHOW COLUMNS FROM user_invoice LIKE 'claimed_at'"):
        shared._query("ALTER TABLE user_invoice ADD COLUMN claimed_at DATETIME NULL AFTER claim_id")
    if not shared._query("SHOW COLUMNS FROM user_invoice LIKE 'claim_seq'"):
        shared._query("ALTER TABLE user_invoice ADD COLUMN claim_seq INT NOT NULL DEFAULT 0 AFTER claimed_at")
    if not shared._query("SHOW INDEX FROM user_invoice WHERE Key_name = 'idx_invoice_claim'"):
        shared._query("ALTER TABLE user_invoice ADD INDEX idx_invoice_claim (claim_id)")
    # 008/012：共享发票审核与兑换字段（幂等）。历史共享默认视为已通过，
    # 新发布的发票由 publish 显式写入 PENDING，进入管理员审核流程。
    if not shared._query("SHOW COLUMNS FROM shared_invoice LIKE 'review_status'"):
        shared._query("ALTER TABLE shared_invoice ADD COLUMN review_status "
                      "ENUM('PENDING','APPROVED','REJECTED','USED','REMOVED') NOT NULL DEFAULT 'APPROVED' "
                      "AFTER uploaded_at")
        shared._query("ALTER TABLE shared_invoice ADD COLUMN review_reason VARCHAR(1000) NULL "
                      "AFTER review_status")
        shared._query("ALTER TABLE shared_invoice ADD COLUMN reviewed_by VARCHAR(100) NULL "
                      "AFTER review_reason")
        shared._query("ALTER TABLE shared_invoice ADD COLUMN reviewed_at DATETIME(3) NULL "
                      "AFTER reviewed_by")
    if not shared._query("SHOW COLUMNS FROM shared_invoice LIKE 'used_by_user_id'"):
        shared._query("ALTER TABLE shared_invoice ADD COLUMN used_by_user_id INT NULL "
                      "AFTER reviewed_at")
        shared._query("ALTER TABLE shared_invoice ADD COLUMN used_at DATETIME(3) NULL "
                      "AFTER used_by_user_id")
    print("个人发票库、共享与分类表结构已就绪")


# 导入顺序只负责把各子模块中的路由注册到同一个 bp 上，不改变接口路径。
from app.invoices.routes import (  # noqa: E402
    batch_routes,
    categories,
    claims,
    files,
    folders,
    mailbox,
    personal,
    recognition,
    sharing_routes,
    verifications,
)

__all__ = [
    "bp",
    "CREATE_TABLE",
    "CREATE_USER_INVOICE_TABLE",
    "CREATE_VERIFICATION_TABLE",
]
