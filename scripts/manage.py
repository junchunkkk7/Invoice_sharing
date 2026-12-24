  """项目数据库与账号管理命令。

  示例（在项目根目录执行）：

    python scripts/manage.py migrate-auth
    python scripts/manage.py db-check
    python scripts/manage.py create-admin admin
    python scripts/manage.py list-pending
    python scripts/manage.py approve-user zhangsan --reviewer admin
"""

import argparse
import getpass
import os
import sys
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from common.app_loader import load_project_app

load_project_app()

import pymysql

from app.admin import accounts as admin_accounts
from app.auth import service
from app.auth.service import AuthError
from app.common.database import get_db_connection


def command_db_check(_args):
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT DATABASE() AS db, VERSION() AS version")
            info = cursor.fetchone()
            cursor.execute("SHOW TABLES")
            tables = [next(iter(row.values())) for row in cursor.fetchall()]
            cursor.execute(
                "SELECT COUNT(*) AS n FROM information_schema.columns "
                "WHERE table_schema = DATABASE() AND table_name = 'login_user' "
                "AND column_name = 'account_status'"
            )
            has_account_status = bool(cursor.fetchone()["n"])
            cursor.execute("SELECT COUNT(*) AS n FROM login_user")
            user_count = cursor.fetchone()["n"]
            cursor.execute(
                "SELECT COUNT(*) AS n FROM information_schema.tables "
                "WHERE table_schema = DATABASE() AND table_name = 'admin_user'"
            )
            has_admin_table = bool(cursor.fetchone()["n"])
            admin_count = None
            if has_admin_table:
                cursor.execute("SELECT COUNT(*) AS n FROM admin_user")
                admin_count = cursor.fetchone()["n"]
        print(f"数据库：{info['db']}（MySQL {info['version']}）")
        print(f"表数量：{len(tables)}")
        print(f"login_user.account_status：{'已存在' if has_account_status else '缺失'}")
        print(f"用户数量：{user_count}")
        print(
            "admin_user 管理员表："
            + (f"已存在（{admin_count} 个管理员）" if has_admin_table else "缺失")
        )
        if not has_account_status:
            print("请先执行：python scripts/manage.py migrate-auth")
            return 1
        if not has_admin_table:
            print("请先执行：migrations/011_admin_account_isolation.sql")
    finally:
        conn.close()
    return 0


def command_migrate_auth(_args):
    try:
        changed = service.upgrade_auth_schema()
    except pymysql.MySQLError as error:
        print(f"迁移失败：{error}")
        print("请确认已执行建表脚本，且 .env 中的数据库连接正确。")
        return 1
    if changed:
        print("迁移完成：已为 login_user 表增加 display_name / account_status / created_at 列。")
    else:
        print("无需迁移：login_user 已有 account_status 列。")
    return 0


def command_migrate_points(_args):
    try:
        from app.points import schema
        schema.migrate()
    except pymysql.MySQLError as error:
        print(f"迁移失败：{error}")
        return 1
    print("积分迁移完成：已创建 point_account 与 point_ledger 表。")
    return 0


def command_create_admin(args):
    password = os.environ.get("INVOICE_ADMIN_PASSWORD")
    if password is None:
        password = getpass.getpass("管理员密码（输入时不显示）：")
        confirmation = getpass.getpass("再次输入管理员密码：")
        if password != confirmation:
            print("两次输入的密码不一致。")
            return 2
    try:
        # 管理员账号写入独立的 admin_user 表，不再操作 login_user
        admin = admin_accounts.create_admin(
            args.login_name,
            password,
            display_name=args.display_name,
        )
    except AuthError as error:
        print(error.message)
        return 2
    except pymysql.MySQLError as error:
        print(f"创建失败：{error}")
        return 1
    print(
        f"管理员创建成功：{admin['display_name']}（{admin['username']}，"
        f"admin_id={admin['id']}）。"
    )
    return 0


def command_approve_user(args):
    try:
        result = service.approve_account(args.login_name, args.reviewer)
    except AuthError as error:
        print(error.message)
        return 2
    except pymysql.MySQLError as error:
        print(f"审批失败：{error}")
        return 1
    if result.get("already_active"):
        print(f"{result['login_name']} 已经是正常状态，无需重复审批。")
    else:
        print(
            f"已批准 {result['login_name']} 的账号申请（审批人：{result['reviewer_login_name']}）。"
        )
    return 0


def command_list_pending(_args):
    rows = service.list_pending_applications()
    if not rows:
        print("当前没有待审批的账号开通申请。")
        return 0
    print("待审批账号申请：")
    for index, row in enumerate(rows, start=1):
        submitted = row["submitted_at"]
        submitted_text = submitted.isoformat(sep=" ", timespec="seconds") if submitted else "-"
        print(
            f"{index}. {row['login_name']}（{row['display_name']}） "
            f"提交于 {submitted_text}；理由：{row['reason'] or '-'}"
        )
    print("审批命令示例：python scripts/manage.py approve-user <登录名> --reviewer <管理员登录名>")
    return 0


def build_parser():
    parser = argparse.ArgumentParser(description="票夹数据库与账号管理工具")
    subparsers = parser.add_subparsers(dest="command", required=True)

    db_check = subparsers.add_parser("db-check", help="检查数据库连接、表和登录字段")
    db_check.set_defaults(handler=command_db_check)

    migrate = subparsers.add_parser(
        "migrate-auth", help="为 login_user 补充审批所需的 display_name / account_status / created_at 列"
    )
    migrate.set_defaults(handler=command_migrate_auth)

    migrate_points = subparsers.add_parser(
        "migrate-points", help="创建积分账户表 point_account 与流水表 point_ledger"
    )
    migrate_points.set_defaults(handler=command_migrate_points)

    create_admin = subparsers.add_parser("create-admin", help="在独立的 admin_user 表创建管理员账号")
    create_admin.add_argument("login_name", help="管理员登录名")
    create_admin.add_argument("--display-name", help="显示姓名，默认与登录名相同")
    create_admin.set_defaults(handler=command_create_admin)

    approve = subparsers.add_parser("approve-user", help="批准待审账号的开通申请")
    approve.add_argument("login_name", help="申请人的登录名")
    approve.add_argument("--reviewer", required=True, help="执行审批的管理员登录名")
    approve.set_defaults(handler=command_approve_user)

    pending = subparsers.add_parser("list-pending", help="查看待审批的账号申请")
    pending.set_defaults(handler=command_list_pending)
    return parser


def main(argv=None):
    args = build_parser().parse_args(argv)
    try:
        return args.handler(args)
    except pymysql.MySQLError as error:
        print(f"数据库操作失败：{error}")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
