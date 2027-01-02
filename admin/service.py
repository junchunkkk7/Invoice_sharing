"""管理后台数据服务：读取审批/用户/发票/积分/兑换/日志快照，并执行管理员操作。

所有写操作都在同一个事务中完成：
1. 先用 ``SELECT ... FOR UPDATE`` 锁住目标行，确认当前状态允许本次操作；
2. 再更新业务表、写入站内通知和审计日志；
3. 任一步失败都会回滚，避免出现「状态改了但没有日志」的情况。
"""

from __future__ import annotations

from decimal import Decimal

from app.auth.service import AuthError, InvalidState, NotFound, ValidationError
from app.common.database import get_db_connection
from app.invoices.library import money
from app.points import service as points_service
from app.points.service import PointsError


MAX_REASON_LENGTH = 1000  # 与数据库 review_reason VARCHAR(1000) 保持一致
MAX_GRANT_NOTE_LENGTH = points_service.MAX_ADMIN_GRANT_NOTE_LENGTH  # 管理员赠送积分备注长度上限


class AdminDataError(AuthError):
    """管理员操作遇到业务规则限制时抛出的错误。"""

    def __init__(self, message, code="ADMIN_ACTION_ERROR", status_code=400):
        super().__init__(message, code, status_code)


def _format_time(value):
    """把数据库里的 datetime 统一格式化成前端展示使用的「YYYY-MM-DD HH:MM」。"""
    if value is None:
        return None
    return value.strftime("%Y-%m-%d %H:%M")


def _clean_reason(raw_reason, required=False):
    """清洗审批/撤销原因：去首尾空格并检查长度；需要时强制必填。"""
    if raw_reason is None:
        raw_reason = ""
    if not isinstance(raw_reason, str):
        raise ValidationError("原因格式不正确。", "REASON_INVALID")
    reason = raw_reason.strip()
    if required and not reason:
        raise ValidationError("请填写原因后再确认。", "REASON_REQUIRED")
    if len(reason) > MAX_REASON_LENGTH:
        raise ValidationError(
            f"原因不能超过 {MAX_REASON_LENGTH} 个字符。", "REASON_TOO_LONG"
        )
    return reason or None


def _points_text(value):
    """把积分数值格式化成展示用文本：整数不带小数点，小数去掉末尾多余的 0。"""
    number = float(Decimal(str(value)))
    return str(int(number)) if number == int(number) else f"{number:.2f}".rstrip("0").rstrip(".")


def _clean_grant_note(raw_note):
    """清洗管理员赠送积分的备注：去首尾空格、强制必填并限制长度。"""
    if raw_note is None:
        raw_note = ""
    if not isinstance(raw_note, str):
        raise ValidationError("备注格式不正确。", "NOTE_INVALID")
    note = raw_note.strip()
    if not note:
        raise ValidationError("请填写备注后再确认。", "NOTE_REQUIRED")
    if len(note) > MAX_GRANT_NOTE_LENGTH:
        raise ValidationError(
            f"备注不能超过 {MAX_GRANT_NOTE_LENGTH} 个字符。", "NOTE_TOO_LONG"
        )
    return note


def _write_audit(cursor, admin, action, target, detail):
    """在事务内写入一条管理员审计日志；admin 为 None 时记作系统操作。"""
    operator_id = int(admin["id"]) if admin else None
    operator_name = (
        (admin.get("display_name") or admin.get("username") or "管理员")
        if admin
        else "系统"
    )
    cursor.execute(
        "INSERT INTO admin_audit_log "
        "(operator_user_id, operator_name, action, target, detail) "
        "VALUES (%s, %s, %s, %s, %s)",
        (operator_id, operator_name, action, target, detail),
    )


def _write_notification(
    cursor, recipient_user_id, message_type, content, account_application_id=None
):
    """写入站内消息，调用方按通知类型传入 ACCOUNT_REVIEW 或 POINT_RESULT。"""
    cursor.execute(
        "INSERT INTO notification "
        "(recipient_user_id, message_type, content, account_application_id) "
        "VALUES (%s, %s, %s, %s)",
        (recipient_user_id, message_type, content, account_application_id),
    )


def _require_admin_row(cursor, admin):
    """在事务内再次确认操作人仍是正常状态的管理员（只查独立的 admin_user 表）。"""
    cursor.execute(
        "SELECT id, username, COALESCE(display_name, username) AS display_name, "
        "account_status FROM admin_user WHERE id = %s",
        (int(admin["id"]),),
    )
    row = cursor.fetchone()
    if not row or row["account_status"] != "ACTIVE":
        raise AdminDataError("需要有效的管理员账号才能执行此操作。", "FORBIDDEN", 403)
    return row


# ---------------------------------------------------------------------
# 读取快照：一次返回管理后台六个模块需要的全部真实数据
# ---------------------------------------------------------------------


def _list_applications(cursor):
    """账号审批列表：按待审批优先、提交时间倒序排列。"""
    cursor.execute(
        "SELECT aa.application_id AS id, "
        "COALESCE(u.display_name, u.username) AS name, u.username, "
        "COALESCE(aa.reason, '') AS reason, aa.submitted_at, aa.status, "
        "COALESCE(r.display_name, r.username) AS reviewed_by, "
        "aa.reviewed_at, aa.review_reason AS reject_reason, "
        "aa.applicant_user_id AS applicant_user_id "
        "FROM account_application aa "
        "JOIN login_user u ON u.id = aa.applicant_user_id "
        "LEFT JOIN admin_user r ON r.id = aa.reviewer_user_id "
        "ORDER BY FIELD(aa.status, 'PENDING', 'APPROVED', 'REJECTED'), "
        "aa.submitted_at DESC, aa.application_id DESC"
    )
    rows = cursor.fetchall()
    return [
        {
            "id": int(row["id"]),
            "name": row["name"] or row["username"],
            "username": row["username"],
            "reason": row["reason"] or "",
            "submittedAt": _format_time(row["submitted_at"]) or "",
            "status": row["status"],
            "reviewedBy": row["reviewed_by"],
            "reviewedAt": _format_time(row["reviewed_at"]),
            "rejectReason": row["reject_reason"],
        }
        for row in rows
    ]


def _list_users(cursor):
    """普通用户管理列表：带每人未删除发票数量（管理员是独立表，不会出现在这里）。"""
    cursor.execute(
        "SELECT u.id, COALESCE(u.display_name, u.username) AS name, u.username, "
        "u.account_status AS status, u.created_at, "
        "(SELECT COUNT(*) FROM user_invoice ui "
        " WHERE ui.owner_user_id = u.id AND ui.deleted_at IS NULL) AS invoices "
        "FROM login_user u WHERE u.account_status <> 'DELETED' "
        "ORDER BY u.created_at DESC, u.id ASC"
    )
    rows = cursor.fetchall()
    return [
        {
            "id": int(row["id"]),
            "name": row["name"] or row["username"],
            "username": row["username"],
            "status": "DISABLED" if row["status"] == "DELETED" else row["status"],
            "invoices": int(row["invoices"] or 0),
            "createdAt": _format_time(row["created_at"]) or "",
        }
        for row in rows
    ]


def _list_invoices(cursor):
    """发票管理列表：读取共享池里的发票及管理员审核状态。"""
    cursor.execute(
        "SELECT s.id, s.invoice_number AS code, "
        "COALESCE(NULLIF(s.goods, ''), NULLIF(s.original_name, ''), NULLIF(s.category, ''), '未命名发票') AS title, "
        "s.seller, s.amount, "
        "COALESCE(u.display_name, u.username, s.uploaded_by) AS uploader, "
        "s.uploaded_at, s.review_status AS status, s.review_reason AS reason "
        "FROM shared_invoice s "
        "LEFT JOIN login_user u ON u.id = s.owner_user_id "
        "ORDER BY s.uploaded_at DESC, s.id DESC"
    )
    rows = cursor.fetchall()
    return [
        {
            "id": row["id"],
            "code": row["code"] or row["id"],
            "title": row["title"] or "未命名发票",
            "seller": row["seller"] or "",
            "amount": float(row["amount"] or 0),
            "uploader": row["uploader"] or "未知",
            "submittedAt": _format_time(row["uploaded_at"]) or "",
            "status": row["status"] or "APPROVED",
            "reason": row["reason"],
        }
        for row in rows
    ]


def _list_recharges(cursor):
    """充值记录：只读积分流水中的 RECHARGE 类型。"""
    cursor.execute(
        "SELECT l.id, COALESCE(u.display_name, u.username) AS name, u.username, "
        "l.delta AS points, l.note, l.created_at "
        "FROM point_ledger l JOIN login_user u ON u.id = l.user_id "
        "WHERE l.type = 'RECHARGE' "
        "ORDER BY l.created_at DESC, l.id DESC"
    )
    rows = cursor.fetchall()
    return [
        {
            "id": int(row["id"]),
            "user": row["name"] or row["username"],
            "username": row["username"],
            "points": int(row["points"]),
            "money": round(int(row["points"]) / 10, 2),
            "note": row["note"] or "",
            "createdAt": _format_time(row["created_at"]) or "",
        }
        for row in rows
    ]


def _list_ledger(cursor):
    """积分流水：全部积分变动记录（充值、兑换、共享结算、管理员赠送与撤销等）。

    PLATFORM 记录的 user_id 固定为 0，对应「平台」而不是普通用户；
    ADMIN_GRANT 记录通过是否存在 ref_id 指向它的 ADMIN_GRANT_REVOKE 记录判断是否已撤销。
    """
    cursor.execute(
        "SELECT l.id, "
        "CASE WHEN l.user_id = 0 THEN '平台' ELSE COALESCE(u.display_name, u.username) END AS name, "
        "COALESCE(u.username, 'platform') AS username, "
        "l.delta, l.balance_after, l.type, l.note, l.created_at, "
        "EXISTS(SELECT 1 FROM point_ledger r WHERE r.type = 'ADMIN_GRANT_REVOKE' "
        "AND r.ref_id = CAST(l.id AS CHAR)) AS revoked "
        "FROM point_ledger l LEFT JOIN login_user u ON u.id = l.user_id "
        "ORDER BY l.created_at DESC, l.id DESC LIMIT 500"
    )
    rows = cursor.fetchall()
    return [
        {
            "id": int(row["id"]),
            "user": row["name"] or "平台",
            "username": row["username"],
            "delta": float(row["delta"]),
            "balanceAfter": float(row["balance_after"]),
            "type": row["type"],
            "note": row["note"] or "",
            "createdAt": _format_time(row["created_at"]) or "",
            "revoked": bool(row["revoked"]),
        }
        for row in rows
    ]


def _list_logs(cursor):
    """最近 200 条审计日志。"""
    cursor.execute(
        "SELECT log_id AS id, created_at, operator_name AS operator, "
        "action, target, detail FROM admin_audit_log "
        "ORDER BY created_at DESC, log_id DESC LIMIT 200"
    )
    rows = cursor.fetchall()
    return [
        {
            "id": int(row["id"]),
            "time": _format_time(row["created_at"]) or "",
            "operator": row["operator"],
            "action": row["action"],
            "target": row["target"],
            "detail": row["detail"],
        }
        for row in rows
    ]


def get_admin_snapshot(admin):
    """读取管理后台完整快照，返回给前端一次性替换所有列表。"""
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            return {
                "applications": _list_applications(cursor),
                "users": _list_users(cursor),
                "invoices": _list_invoices(cursor),
                "recharges": _list_recharges(cursor),
                "ledger": _list_ledger(cursor),
                "logs": _list_logs(cursor),
            }
    finally:
        conn.close()


# ---------------------------------------------------------------------
# 账号审批
# ---------------------------------------------------------------------


def approve_application(admin, application_id):
    """通过账号开通申请：申请人变为 ACTIVE，写通知和审计日志。"""
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            admin_row = _require_admin_row(cursor, admin)
            cursor.execute(
                "SELECT aa.application_id, aa.status, aa.applicant_user_id, "
                "u.username, COALESCE(u.display_name, u.username) AS name, "
                "u.account_status "
                "FROM account_application aa "
                "JOIN login_user u ON u.id = aa.applicant_user_id "
                "WHERE aa.application_id = %s FOR UPDATE",
                (int(application_id),),
            )
            row = cursor.fetchone()
            if not row:
                raise NotFound("没有找到这条账号申请。")
            if row["status"] != "PENDING":
                raise InvalidState("该申请已处理，请刷新后重试。")

            cursor.execute(
                "UPDATE login_user SET account_status = 'ACTIVE' WHERE id = %s",
                (row["applicant_user_id"],),
            )
            cursor.execute(
                "UPDATE account_application SET status = 'APPROVED', "
                "reviewer_user_id = %s, reviewed_at = NOW(3), review_reason = NULL "
                "WHERE application_id = %s AND status = 'PENDING'",
                (admin_row["id"], row["application_id"]),
            )
            if cursor.rowcount != 1:
                raise InvalidState("申请状态已发生变化，请刷新后重试。")
            _write_notification(
                cursor,
                row["applicant_user_id"],
                "ACCOUNT_REVIEW",
                "你的账号开通申请已通过审批，现在可以登录票夹了。",
                row["application_id"],
            )
            _write_audit(
                cursor,
                admin_row,
                "账号审批",
                f"{row['name']}（{row['username']}）",
                "通过账号开通申请",
            )
        conn.commit()
        return "已通过账号申请"
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def reject_application(admin, application_id, reason):
    """拒绝账号开通申请：必须填写原因，申请人账号置为 DISABLED。"""
    cleaned = _clean_reason(reason, required=True)
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            admin_row = _require_admin_row(cursor, admin)
            cursor.execute(
                "SELECT aa.application_id, aa.status, aa.applicant_user_id, "
                "u.username, COALESCE(u.display_name, u.username) AS name "
                "FROM account_application aa "
                "JOIN login_user u ON u.id = aa.applicant_user_id "
                "WHERE aa.application_id = %s FOR UPDATE",
                (int(application_id),),
            )
            row = cursor.fetchone()
            if not row:
                raise NotFound("没有找到这条账号申请。")
            if row["status"] != "PENDING":
                raise InvalidState("该申请已处理，请刷新后重试。")

            cursor.execute(
                "UPDATE login_user SET account_status = 'DISABLED' WHERE id = %s",
                (row["applicant_user_id"],),
            )
            cursor.execute(
                "UPDATE account_application SET status = 'REJECTED', "
                "reviewer_user_id = %s, reviewed_at = NOW(3), review_reason = %s "
                "WHERE application_id = %s AND status = 'PENDING'",
                (admin_row["id"], cleaned, row["application_id"]),
            )
            if cursor.rowcount != 1:
                raise InvalidState("申请状态已发生变化，请刷新后重试。")
            _write_notification(
                cursor,
                row["applicant_user_id"],
                "ACCOUNT_REVIEW",
                f"你的账号开通申请已被拒绝：{cleaned}",
                row["application_id"],
            )
            _write_audit(
                cursor,
                admin_row,
                "账号审批",
                f"{row['name']}（{row['username']}）",
                f"拒绝申请：{cleaned}",
            )
        conn.commit()
        return "已拒绝账号申请"
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


# ---------------------------------------------------------------------
# 用户管理
# ---------------------------------------------------------------------


def set_user_status(admin, user_id, status):
    """启用或停用普通用户；管理员账号在独立的 admin_user 表，不在本接口管理范围。"""
    if status not in ("ACTIVE", "DISABLED"):
        raise ValidationError("账号状态只能是 ACTIVE 或 DISABLED。", "STATUS_INVALID")
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            admin_row = _require_admin_row(cursor, admin)
            cursor.execute(
                "SELECT id, username, COALESCE(display_name, username) AS name, "
                "account_status FROM login_user WHERE id = %s FOR UPDATE",
                (int(user_id),),
            )
            target = cursor.fetchone()
            if not target:
                raise NotFound("没有找到该用户。")
            if target["account_status"] == "PENDING":
                raise InvalidState("待审批账号请到账号审批中处理。")

            cursor.execute(
                "UPDATE login_user SET account_status = %s WHERE id = %s",
                (status, target["id"]),
            )
            detail = "启用账号" if status == "ACTIVE" else "停用账号"
            _write_audit(
                cursor,
                admin_row,
                "用户管理",
                f"{target['name']}（{target['username']}）",
                detail,
            )
        conn.commit()
        return "已启用账号" if status == "ACTIVE" else "已停用账号"
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


# ---------------------------------------------------------------------
# 发票管理（共享池中的 shared_invoice）
# ---------------------------------------------------------------------


def _lock_invoice(cursor, invoice_id):
    """锁定一张共享发票并返回基础信息。"""
    cursor.execute(
        "SELECT id, invoice_number, COALESCE(NULLIF(goods, ''), category, original_name) AS title, "
        "review_status, amount FROM shared_invoice WHERE id = %s FOR UPDATE",
        (str(invoice_id),),
    )
    row = cursor.fetchone()
    if not row:
        raise NotFound("没有找到这张发票。")
    return row


def review_invoice(admin, invoice_id, action, reason=None, amount=None):
    """按动作更新发票审核状态：approve / reject / remove / restore，通过时可修改金额。"""
    if action not in ("approve", "reject", "remove", "restore"):
        raise ValidationError("不支持的发票操作。", "INVOICE_ACTION_INVALID")

    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            admin_row = _require_admin_row(cursor, admin)
            invoice = _lock_invoice(cursor, invoice_id)
            status = invoice["review_status"]

            if action == "approve":
                if status != "PENDING":
                    raise InvalidState("发票状态已发生变化，请刷新后重试。")
                next_status, need_reason = "APPROVED", False
            elif action == "reject":
                if status != "PENDING":
                    raise InvalidState("发票状态已发生变化，请刷新后重试。")
                next_status, need_reason = "REJECTED", True
            elif action == "remove":
                if status != "APPROVED":
                    raise InvalidState("发票状态已发生变化，请刷新后重试。")
                next_status, need_reason = "REMOVED", True
            else:  # restore
                if status not in ("REMOVED", "REJECTED"):
                    raise InvalidState("发票状态已发生变化，请刷新后重试。")
                next_status, need_reason = "APPROVED", False

            cleaned = _clean_reason(reason, required=need_reason)

            # 通过时可选修改金额（以管理员审核结果为准）
            new_amount = None
            if action == "approve" and amount not in (None, ""):
                try:
                    new_amount = money(amount, required=True)
                except ValueError as error:
                    raise ValidationError(str(error), "AMOUNT_INVALID")

            reviewer = admin_row.get("display_name") or admin_row.get("username")
            if new_amount is not None:
                cursor.execute(
                    "UPDATE shared_invoice SET review_status = %s, review_reason = %s, "
                    "reviewed_by = %s, reviewed_at = NOW(3), amount = %s WHERE id = %s",
                    (next_status, cleaned, reviewer, new_amount, invoice["id"]),
                )
            else:
                cursor.execute(
                    "UPDATE shared_invoice SET review_status = %s, review_reason = %s, "
                    "reviewed_by = %s, reviewed_at = NOW(3) WHERE id = %s",
                    (next_status, cleaned, reviewer, invoice["id"]),
                )

            target = invoice["invoice_number"] or invoice["id"]
            labels = ("通过发票", "驳回发票", "下架发票", "恢复发票")
            prefix = labels[("approve", "reject", "remove", "restore").index(action)]
            detail = f"{prefix}：{invoice['title']}"
            if new_amount is not None:
                detail += f"（金额改为 {new_amount}）"
            if cleaned:
                detail += f"（原因：{cleaned}）"
            log_action = "发票审核" if action in ("approve", "reject") else "发票管理"
            _write_audit(cursor, admin_row, log_action, target, detail)
        conn.commit()
        messages = {
            "approve": "已通过发票审核",
            "reject": "已驳回发票",
            "remove": "已下架发票",
            "restore": "已恢复发票",
        }
        return messages[action]
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def get_invoice_file(admin, invoice_id):
    """读取共享发票原件信息，供管理员在审核界面查看本体图片。"""
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            _require_admin_row(cursor, admin)
            cursor.execute(
                "SELECT stored_name, original_name, mime_type, owner_user_id FROM shared_invoice "
                "WHERE id = %s",
                (str(invoice_id),),
            )
            row = cursor.fetchone()
            if not row:
                raise NotFound("没有找到这张发票。")
            return dict(row)
    finally:
        conn.close()


# ---------------------------------------------------------------------
# 积分管理：管理员赠送积分（可增加可减少）与撤销赠送
# ---------------------------------------------------------------------


def grant_points(admin, user_id, amount, note):
    """管理员给正常状态的普通用户赠送（正数）或减少（负数）积分。

    写 ADMIN_GRANT 流水、站内通知（POINT_RESULT）与审计日志；减少时不允许把余额扣成负数。
    """
    cleaned_note = _clean_grant_note(note)
    try:
        points_service.validate_admin_grant_amount(amount)
    except PointsError as error:
        raise AdminDataError(error.message, "AMOUNT_INVALID", 400)
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            admin_row = _require_admin_row(cursor, admin)
            cursor.execute(
                "SELECT id, username, COALESCE(display_name, username) AS name, account_status "
                "FROM login_user WHERE id = %s FOR UPDATE",
                (int(user_id),),
            )
            target = cursor.fetchone()
            if not target:
                raise NotFound("没有找到该用户。")
            if target["account_status"] == "PENDING":
                raise InvalidState("待审批用户不能赠送积分。")
            if target["account_status"] != "ACTIVE":
                raise InvalidState("已停用的用户不能赠送积分。")

            try:
                balance = points_service.admin_grant(cursor, target["id"], amount, cleaned_note)
            except PointsError as error:
                raise AdminDataError(error.message, "POINTS_ERROR", error.status_code)

            if amount > 0:
                message = f"已向 {target['name']} 赠送 {amount} 积分"
                detail = f"赠送 {amount} 积分（备注：{cleaned_note}）"
                notice = (
                    f"管理员向你赠送了 {amount} 积分（备注：{cleaned_note}），"
                    f"当前余额 {_points_text(balance)} 积分。"
                )
            else:
                message = f"已从 {target['name']} 的账户扣减 {-amount} 积分"
                detail = f"减少 {-amount} 积分（备注：{cleaned_note}）"
                notice = (
                    f"管理员从你的账户扣减了 {-amount} 积分（备注：{cleaned_note}），"
                    f"当前余额 {_points_text(balance)} 积分。"
                )
            _write_notification(cursor, target["id"], "POINT_RESULT", notice)
            _write_audit(
                cursor, admin_row, "积分管理", f"{target['name']}（{target['username']}）", detail
            )
        conn.commit()
        return message
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def revoke_grant(admin, ledger_id):
    """撤销一笔管理员赠送：按原变动反向冲回，写通知与审计日志。

    只能撤销 ADMIN_GRANT 流水且每条只能撤销一次；原变动为加分时用户余额不足则拒绝。
    """
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            admin_row = _require_admin_row(cursor, admin)
            cursor.execute(
                "SELECT id, user_id, delta, type, note FROM point_ledger WHERE id = %s FOR UPDATE",
                (int(ledger_id),),
            )
            grant = cursor.fetchone()
            if not grant:
                raise NotFound("没有找到这条积分流水。")
            if grant["type"] != "ADMIN_GRANT":
                raise InvalidState("只能撤销管理员赠送的积分记录。")

            cursor.execute(
                "SELECT id FROM point_ledger WHERE type = 'ADMIN_GRANT_REVOKE' AND ref_id = %s LIMIT 1",
                (str(grant["id"]),),
            )
            if cursor.fetchone():
                raise InvalidState("这次赠送已经撤销过了。")

            cursor.execute(
                "SELECT id, username, COALESCE(display_name, username) AS name "
                "FROM login_user WHERE id = %s FOR UPDATE",
                (grant["user_id"],),
            )
            target = cursor.fetchone()
            if not target:
                raise NotFound("没有找到该用户。")

            delta = Decimal(str(grant["delta"]))
            original_note = grant["note"] or "无"
            revoke_note = f"撤销赠送：{grant['note'] or ''}".strip()[:255]
            try:
                balance = points_service.admin_revoke_grant(
                    cursor, grant["id"], grant["user_id"], delta, revoke_note
                )
            except PointsError as error:
                raise AdminDataError(error.message, "POINTS_ERROR", error.status_code)

            if delta > 0:
                detail = f"撤销赠送：扣回 {_points_text(delta)} 积分（原备注：{original_note}）"
                notice = (
                    f"管理员撤销了一次积分赠送，已扣回 {_points_text(delta)} 积分"
                    f"（原备注：{original_note}），当前余额 {_points_text(balance)} 积分。"
                )
            else:
                detail = f"撤销赠送：返还 {_points_text(-delta)} 积分（原备注：{original_note}）"
                notice = (
                    f"管理员撤销了一次积分扣减，已返还 {_points_text(-delta)} 积分"
                    f"（原备注：{original_note}），当前余额 {_points_text(balance)} 积分。"
                )
            _write_notification(cursor, target["id"], "POINT_RESULT", notice)
            _write_audit(
                cursor, admin_row, "积分管理", f"{target['name']}（{target['username']}）", detail
            )
        conn.commit()
        return "已撤销本次赠送"
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


