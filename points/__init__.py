# 积分模块入口：创建 Blueprint、注册建表命令，并汇总导入路由。
from flask import Blueprint

from app.points import schema

bp = Blueprint("points", __name__)


@bp.cli.command("init-points")
def init_points():
    """在数据库中创建积分账户表与流水表（幂等）。"""
    schema.migrate()
    print("积分账户表 point_account 与流水表 point_ledger 已就绪")


from app.points import routes  # noqa: E402

# 应用工厂与外部模块统一按 points_bp 引用；bp 保留以兼容既有导入写法。
points_bp = bp

__all__ = ["bp", "points_bp"]
