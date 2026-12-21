# 积分用户端接口：余额查询、流水明细、模拟充值与积分兑换人民币。
from flask import jsonify, request

from app.points import bp
from app.points import service


@bp.get("/api/user/points")
@service.require_login
def get_points():
    return jsonify(service.get_balance(service._current_user_id()))


@bp.get("/api/user/points/records")
@service.require_login
def get_point_records():
    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 20, type=int)
    return jsonify(service.list_records(service._current_user_id(), page=page, per_page=per_page))


@bp.post("/api/user/points/recharge")
@service.require_login
def recharge_points():
    data = request.get_json(silent=True) or {}
    points = data.get("points")
    if not isinstance(points, int) or isinstance(points, bool):
        return jsonify({"error": "请输入整数积分"}), 400
    return jsonify(service.recharge(service._current_user_id(), points))


@bp.post("/api/user/points/redeem")
@service.require_login
def redeem_points():
    data = request.get_json(silent=True) or {}
    points = data.get("points")
    if not isinstance(points, int) or isinstance(points, bool):
        return jsonify({"error": "请输入整数积分"}), 400
    return jsonify(service.redeem(service._current_user_id(), points))
