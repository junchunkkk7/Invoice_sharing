"""把发票原件和附件迁移到按用户隔离的 storage 目录。

用法（在项目根目录执行）：

    python scripts/migrate_user_storage.py
    python scripts/migrate_user_storage.py --apply

默认只预演，不移动文件；加 --apply 才实际移动。脚本可重复执行。
"""

import argparse
import shutil
import sys
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from common.app_loader import load_project_app

load_project_app()

from app import create_app
from app.common.database import get_db_connection


def _safe_name(stored_name):
    if not isinstance(stored_name, str) or not stored_name:
        return None
    if Path(stored_name).name != stored_name:
        return None
    return stored_name


def _move(src, dst, apply, label, report):
    if dst.exists():
        if src.is_file() and src.read_bytes() == dst.read_bytes():
            report["already"].append(f"{label}: 目标已存在且内容一致，清理重复源文件")
            if apply:
                src.unlink()
        else:
            report["conflict"].append(f"{label}: 目标已存在且内容不一致，跳过")
        return
    if not apply:
        report["moved"].append(f"{label}: {src} -> {dst}")
        return
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.move(str(src), str(dst))
    report["moved"].append(f"{label}: {src} -> {dst}")


def migrate(apply):
    app = create_app()
    root = Path(app.config["INVOICE_UPLOAD_FOLDER"]).resolve()
    report = {"moved": [], "already": [], "missing": [], "conflict": [], "invalid": []}

    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT DISTINCT owner_user_id, stored_name FROM user_invoice "
                "WHERE stored_name IS NOT NULL AND stored_name <> ''"
            )
            invoices = list(cursor.fetchall())
            cursor.execute(
                "SELECT DISTINCT owner_user_id, stored_name FROM shared_invoice "
                "WHERE owner_user_id IS NOT NULL AND stored_name IS NOT NULL AND stored_name <> ''"
            )
            shared = list(cursor.fetchall())
            cursor.execute(
                "SELECT DISTINCT i.owner_user_id, a.stored_name FROM invoice_attachment a "
                "JOIN user_invoice i ON i.id = a.invoice_id "
                "WHERE a.stored_name IS NOT NULL AND a.stored_name <> ''"
            )
            attachments = list(cursor.fetchall())
    finally:
        conn.close()

    # 同一原件可能同时被个人发票与共享快照引用，按 (owner, stored_name) 去重。
    seen = set()
    for row in invoices + shared:
        owner = row["owner_user_id"]
        stored_name = _safe_name(row["stored_name"])
        key = (owner, stored_name)
        if owner is None or stored_name is None:
            report["invalid"].append(f"user_invoice/shared_invoice: {row}")
            continue
        if key in seen:
            continue
        seen.add(key)
        src = root / stored_name
        dst = root / f"user_{int(owner)}" / stored_name
        label = f"user_{owner}/{stored_name}"
        if src.is_file():
            _move(src, dst, apply, label, report)
        elif dst.is_file():
            report["already"].append(f"{label}: 已在用户目录")
        else:
            report["missing"].append(f"{label}: 源文件缺失")

    attachment_root = root / "attachments"
    seen_attachments = set()
    for row in attachments:
        owner = row["owner_user_id"]
        stored_name = _safe_name(row["stored_name"])
        key = (owner, stored_name)
        if owner is None or stored_name is None:
            report["invalid"].append(f"invoice_attachment: {row}")
            continue
        if key in seen_attachments:
            continue
        seen_attachments.add(key)
        src = attachment_root / stored_name
        dst = root / f"user_{int(owner)}" / "attachments" / stored_name
        label = f"user_{owner}/attachments/{stored_name}"
        if src.is_file():
            _move(src, dst, apply, label, report)
        elif dst.is_file():
            report["already"].append(f"{label}: 已在用户目录")
        else:
            report["missing"].append(f"{label}: 源文件缺失")

    # 根目录里没有被数据库引用的文件只报告，不自动删除。
    referenced = {name for _, name in seen}
    referenced_attachments = {name for _, name in seen_attachments}
    orphans = []
    if root.is_dir():
        for path in sorted(root.iterdir()):
            if path.is_file() and path.name not in referenced:
                orphans.append(str(path))
        if attachment_root.is_dir():
            for path in sorted(attachment_root.iterdir()):
                if path.is_file() and path.name not in referenced_attachments:
                    orphans.append(str(path))

    print(f"存储根目录：{root}")
    print(f"模式：{'实际迁移' if apply else '预演（加 --apply 才会移动文件）'}")
    print(f"待迁移/已迁移：{len(report['moved'])}")
    for line in report["moved"][:20]:
        print("  ", line)
    if len(report["moved"]) > 20:
        print(f"   ...其余 {len(report['moved']) - 20} 条省略")
    print(f"已就位或重复源清理：{len(report['already'])}")
    print(f"缺失文件：{len(report['missing'])}")
    for line in report["missing"]:
        print("  ", line)
    print(f"冲突文件：{len(report['conflict'])}")
    for line in report["conflict"]:
        print("  ", line)
    if report["invalid"]:
        print(f"无法解析的记录：{len(report['invalid'])}")
        for line in report["invalid"]:
            print("  ", line)
    print(f"未引用的孤立文件：{len(orphans)}")
    for line in orphans:
        print("  ", line)
    return 0 if not report["conflict"] and not report["missing"] and not report["invalid"] else 1


def main(argv=None):
    parser = argparse.ArgumentParser(description="迁移发票原件到按用户隔离的目录")
    parser.add_argument("--apply", action="store_true", help="实际移动文件（默认仅预演）")
    args = parser.parse_args(argv)
    return migrate(args.apply)


if __name__ == "__main__":
    raise SystemExit(main())