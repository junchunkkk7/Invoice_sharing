# 积分业务核心：账户余额读写、流水记账、充值、兑换人民币与共享发票兑换结算。
# 所有余额变动都在同一事务内先锁定账户行再写流水，保证余额与流水一致。
#
# 共享发票兑换结算（1 元 = 1 积分）：
#   使用者扣「发票金额」积分（USE_SHARE），平台抽 30%（PLATFORM，user_id=0 记录），
#   发起人得 70%（SHARE_EARN），且平台 + 发起人两笔之和正好等于使用者扣掉的积分。
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from functools import wraps

from flask import current_app, jsonify, session

import pymysql

from app.common.database import transaction

# 汇率与业务参数：人民币充值 1 元 = 10 积分（与发票兑换的 1 元 = 1 积分无关）
RECHARGE_RATE = 10
# 自定义充值范围：10 积分起充，10 的整数倍
MIN_RECHARGE_POINTS = 10
MAX_RECHARGE_POINTS = 100000
# 兑换人民币：最低 100 积分，100 的整数倍（对应至少 10 元）
MIN_REDEEM_POINTS = 100
REDEEM_STEP = 100
# 平台分成记录使用固定 user_id=0，避免在 login_user 中伪造平台账号
PLATFORM_USER_ID = 0
# 平台抽成比例（共享发票使用者扣分的 30% 归平台）
PLATFORM_RATE = Decimal("0.3")
# 管理员赠送积分：单次变动绝对值上限与备注长度上限（note 列 255，需为「撤销赠送：」前缀留出余量）
MAX_ADMIN_GRANT_POINTS = 100000
MAX_ADMIN_GRANT_NOTE_LENGTH = 200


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


def _as_decimal(amount):
    """把积分数量归一化为两位小数的 Decimal；非正数或非法值抛出业务错误。"""
    if isinstance(amount, bool):
        raise PointsError("积分变动必须为正数")
    try:
        value = Decimal(str(amount))
    except InvalidOperation:
        raise PointsError("积分变动必须为正数")
    if not value.is_finite() or value <= 0:
        raise PointsError("积分变动必须为正数")
    return value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _ensure_account(cursor, user_id):
    """锁定并返回账户余额（Decimal）；账户不存在时先创建。"""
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
    return Decimal(str(row["balance"])) if row else Decimal("0")


def _append_ledger(cursor, user_id, delta, balance_after, type_, note, ref_id=None):
    cursor.execute(
        "INSERT INTO point_ledger (user_id, delta, balance_after, type, ref_id, note) "
        "VALUES (%s, %s, %s, %s, %s, %s)",
        (user_id, delta, balance_after, type_, ref_id, note),
    )


def credit(cursor, user_id, amount, type_, note, ref_id=None):
    """在给定游标所在事务内给账户加积分并记流水，返回变动后的余额。"""
    value = _as_decimal(amount)
    balance = _ensure_account(cursor, user_id)
    new_balance = balance + value
    cursor.execute("UPDATE point_account SET balance = %s WHERE user_id = %s", (new_balance, user_id))
    _append_ledger(cursor, user_id, value, new_balance, type_, note, ref_id)
    return new_balance


def debit(cursor, user_id, amount, type_, note, ref_id=None):
    """在给定游标所在事务内给账户扣积分并记流水，余额不足时抛出 PointsError。"""
    value = _as_decimal(amount)
    balance = _ensure_account(cursor, user_id)
    if balance < value:
        raise PointsError(f"积分不足，还差 {value - balance} 积分，请先充值")
    new_balance = balance - value
    cursor.execute("UPDATE point_account SET balance = %s WHERE user_id = %s", (new_balance, user_id))
    _append_ledger(cursor, user_id, -value, new_balance, type_, note, ref_id)
    return new_balance


def record_platform(cursor, amount, note, ref_id=None):
    """记录平台分成流水：user_id 固定为 0，金额为平台抽成的积分。"""
    value = _as_decimal(amount)
    _append_ledger(cursor, PLATFORM_USER_ID, value, Decimal("0"), "PLATFORM", note, ref_id)


def settle_shared_redemption(cursor, redeemer_id, publisher_id, amount, ref_id, label):
    """共享发票兑换结算：扣使用者、记平台 30%、发发起人 70%。

    平台分成四舍五入到分，发起人 = 总扣分 - 平台分成，保证两笔之和正好等于扣分值。
    返回 (cost, platform, publisher) 三个 Decimal。
    """
    cost = _as_decimal(amount)
    platform = (cost * PLATFORM_RATE).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    publisher = cost - platform
    debit(cursor, redeemer_id, cost, "USE_SHARE", f"使用共享发票 {label}", ref_id=ref_id)
    credit(cursor, publisher_id, publisher, "SHARE_EARN", f"共享发票收益 {label}", ref_id=ref_id)
    record_platform(cursor, platform, f"共享发票平台分成 {label}", ref_id=ref_id)
    return cost, platform, publisher


def validate_admin_grant_amount(amount):
    """校验管理员手动填写的赠送积分：非零整数，绝对值不超过单次上限；返回整数。"""
    if isinstance(amount, bool) or not isinstance(amount, int):
        raise PointsError("请输入整数积分", status_code=400)
    if amount == 0:
        raise PointsError("积分不能为 0", status_code=400)
    if abs(amount) > MAX_ADMIN_GRANT_POINTS:
        raise PointsError(f"单次积分数量不能超过 {MAX_ADMIN_GRANT_POINTS}", status_code=400)
    return amount


def admin_grant(cursor, user_id, amount, note):
    """管理员赠送积分（正数增加、负数减少），写 ADMIN_GRANT 流水并返回变动后余额。

    减少积分时不允许把余额扣成负数，余额不足抛出 PointsError。
    """
    value = validate_admin_grant_amount(amount)
    if value > 0:
        return credit(cursor, user_id, value, "ADMIN_GRANT", note)
    balance = _ensure_account(cursor, user_id)
    if balance < -value:
        raise PointsError(f"用户当前余额不足，无法减少 {-value} 积分", status_code=409)
    return debit(cursor, user_id, -value, "ADMIN_GRANT", note)


def admin_revoke_grant(cursor, grant_id, user_id, delta, note):
    """撤销一笔管理员赠送：按原变动反向冲回并写 ADMIN_GRANT_REVOKE 流水。

    原变动为加分时扣回，用户余额不足抛出 PointsError；原变动为减分时加回。
    ref_id 记录被撤销的原流水 ID，用于判断是否已经撤销过。
    """
    value = Decimal(str(delta))
    if value > 0:
        balance = _ensure_account(cursor, user_id)
        if balance < value:
            raise PointsError("用户当前余额不足，无法撤销", status_code=409)
        return debit(cursor, user_id, value, "ADMIN_GRANT_REVOKE", note, ref_id=str(grant_id))
    return credit(cursor, user_id, -value, "ADMIN_GRANT_REVOKE", note, ref_id=str(grant_id))


def get_balance(user_id):
    """查询当前余额（含汇率等前端展示参数）。"""
    with transaction() as cursor:
        balance = _ensure_account(cursor, user_id)
    return {
        "balance": float(balance),
        "rate": RECHARGE_RATE,
        "money": round(float(balance) / RECHARGE_RATE, 2),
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
            "delta": float(row["delta"]),
            "balance_after": float(row["balance_after"]),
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
    return {"balance": float(balance), "points": points, "money": round(points / RECHARGE_RATE, 2)}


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
    return {"balance": float(balance), "points": points, "money": round(points / RECHARGE_RATE, 2)}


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
