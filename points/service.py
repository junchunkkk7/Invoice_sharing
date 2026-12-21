# 积分业务核心：账户余额读写、流水记账、充值、兑换与共享扣分/退分。
# 所有余额变动都在同一事务内先锁定账户行再写流水，保证余额与流水一致。
from functools import wraps

from flask import current_app, jsonify, session

import pymysql

from app.common.database import transaction

# 汇率与业务参数：1 元 = 10 积分
RECHARGE_RATE = 10
# 共享 1 张发票消耗的积分
SHARE_COST = 10
# 自定义充值范围：10 积分起充，10 的整数倍
MIN_RECHARGE_POINTS = 10
MAX_RECHARGE_POINTS = 100000
# 兑换人民币：最低 100 积分，100 的整数倍（对应至少 10 元）
MIN_REDEEM_POINTS = 100
REDEEM_STEP = 100


class PointsError(Exception):
    """可安全展示给用户的积分业务错误。"""

    def __init__(self, message, status_code=409):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _query(sql, params=()):
    """执行 SELECT 并返回字典行列表。

    pymysql 的 DictCursor 对空结果集会返回空元组 ``()``，而不是空列表，
    这里统一成空列表，避免调用方把空结果误判成数据库错误。
    """
    with transaction() as cursor:
        cursor.execute(sql, params)
        return list(cursor.fetchall() or ())


def _ensure_account(cursor, user_id):
    """锁定并返回账户余额；账户不存在时先创建。"""
    cursor.execute("SELECT balance FROM point_account WHERE user_id = %s FOR UPDATE", (user_id,))
    row = cursor.fetchone()
    if row is None:
        try:
            cursor.execute("INSERT INTO point_account (user_id, balance) VALUES (%s, 0)", (user_id,))
        except pymysql.IntegrityError as error:
            # 并发下已有其他事务创建账户时，重新读取即可
            if not (error.args and error.args[0] == 1062):
                raise
        cursor.execute("SELECT balance FROM point_account WHERE user_id = %s FOR UPDATE", (user_id,))
        row = cursor.fetchone()
    return row["balance"] if row else 0


def _append_ledger(cursor, user_id, delta, balance_after, type_, note, ref_id=None):
    cursor.execute(
        "INSERT INTO point_ledger (user_id, delta, balance_after, type, ref_id, note) "
        "VALUES (%s, %s, %s, %s, %s, %s)",
        (user_id, delta, balance_after, type_, ref_id, note),
    )


def credit(cursor, user_id, amount, type_, note, ref_id=None):
    """在给定游标所在事务内给账户加积分并记流水，返回变动后的余额。"""
    if not isinstance(amount, int) or amount <= 0:
        raise PointsError("积分变动必须为正整数")
    balance = _ensure_account(cursor, user_id)
    new_balance = balance + amount
    cursor.execute("UPDATE point_account SET balance = %s WHERE user_id = %s", (new_balance, user_id))
    _append_ledger(cursor, user_id, amount, new_balance, type_, note, ref_id)
    return new_balance


def debit(cursor, user_id, amount, type_, note, ref_id=None):
    """在给定游标所在事务内给账户扣积分并记流水，余额不足时抛出 PointsError。"""
    if not isinstance(amount, int) or amount <= 0:
        raise PointsError("积分变动必须为正整数")
    balance = _ensure_account(cursor, user_id)
    if balance < amount:
        raise PointsError(f"积分不足，还差 {amount - balance} 积分，请先充值")
    new_balance = balance - amount
    cursor.execute("UPDATE point_account SET balance = %s WHERE user_id = %s", (new_balance, user_id))
    _append_ledger(cursor, user_id, -amount, new_balance, type_, note, ref_id)
    return new_balance


def get_balance(user_id):
    """查询当前余额（含汇率、共享单价等前端展示参数）。"""
    with transaction() as cursor:
        balance = _ensure_account(cursor, user_id)
    return {
        "balance": balance,
        "rate": RECHARGE_RATE,
        "money": round(balance / RECHARGE_RATE, 2),
        "share_cost": SHARE_COST,
    }


def list_records(user_id, page=1, per_page=20):
    """分页查询积分流水，返回记录与分页信息。"""
    page = max(1, int(page))
    per_page = min(50, max(1, int(per_page)))
    offset = (page - 1) * per_page
    total = _query("SELECT COUNT(*) AS n FROM point_ledger WHERE user_id = %s", (user_id,))[0]["n"]
    rows = _query(
        "SELECT id, delta, balance_after, type, ref_id, note, created_at FROM point_ledger "
        "WHERE user_id = %s ORDER BY id DESC LIMIT %s OFFSET %s",
        (user_id, per_page, offset),
    )
    records = [
        {
            "id": row["id"],
            "delta": row["delta"],
            "balance_after": row["balance_after"],
            "type": row["type"],
            "note": row["note"],
            "created_at": row["created_at"].isoformat(sep=" ", timespec="seconds")
            if hasattr(row["created_at"], "isoformat")
            else str(row["created_at"] or ""),
        }
        for row in rows
    ]
    return {"records": records, "total": total, "page": page, "per_page": per_page}


def _validate_recharge(points):
    if not isinstance(points, int) or isinstance(points, bool):
        raise PointsError("请输入整数积分", status_code=400)
    if points < MIN_RECHARGE_POINTS or points > MAX_RECHARGE_POINTS:
        raise PointsError(f"充值积分需在 {MIN_RECHARGE_POINTS}–{MAX_RECHARGE_POINTS} 之间", status_code=400)
    if points % RECHARGE_RATE != 0:
        raise PointsError("充值积分须为 10 的整数倍", status_code=400)


def recharge(user_id, points):
    """模拟支付到账：校验充值数量后给账户加积分。"""
    _validate_recharge(points)
    with transaction() as cursor:
        balance = credit(cursor, user_id, points, "RECHARGE", f"积分充值 {points} 积分")
    return {"balance": balance, "points": points, "money": round(points / RECHARGE_RATE, 2)}


def _validate_redeem(points):
    if not isinstance(points, int) or isinstance(points, bool):
        raise PointsError("请输入整数积分", status_code=400)
    if points < MIN_REDEEM_POINTS or points % REDEEM_STEP != 0:
        raise PointsError(f"兑换积分须为 {REDEEM_STEP} 的整数倍且不少于 {MIN_REDEEM_POINTS}", status_code=400)


def redeem(user_id, points):
    """积分兑换人民币：校验后扣积分，返回到账金额。"""
    _validate_redeem(points)
    with transaction() as cursor:
        balance = debit(cursor, user_id, points, "REDEEM", f"兑换人民币 {points} 积分")
    return {"balance": balance, "points": points, "money": round(points / RECHARGE_RATE, 2)}


def _current_user_id():
    """优先使用会话中的用户 ID，回退到按用户名查询。"""
    user_id = session.get("user_id")
    if user_id is not None:
        return int(user_id)
    rows = _query("SELECT id FROM login_user WHERE username = %s", (session["username"],))
    if not rows:
        raise PointsError("当前登录用户不存在", status_code=401)
    return rows[0]["id"]


def require_login(handler):
    """积分接口统一的登录校验装饰器。"""

    @wraps(handler)
    def wrapped(*args, **kwargs):
        if not session.get("username"):
            return jsonify({"error": "请先登录后使用积分"}), 401
        try:
            return handler(*args, **kwargs)
        except PointsError as error:
            return jsonify({"error": error.message}), error.status_code
        except Exception:
            current_app.logger.exception("积分操作未完成")
            return jsonify({"error": "积分操作未完成，请稍后重试"}), 503

    return wrapped
