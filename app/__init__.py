import os

from flask import Flask

# 导入蓝图对象 `auth_bp`
from app.auth import auth_bp


# Flask 应用工厂函数
def create_app():
    app = Flask(__name__)

    # Flask 的 session（登录态）依赖 SECRET_KEY。
    # 本地开发使用默认值；部署时请通过环境变量 INVOICE_SECRET_KEY 提供随机密钥。
    app.config["SECRET_KEY"] = os.environ.get(
        "INVOICE_SECRET_KEY", "dev-only-secret-change-me"
    )

    # 把蓝图对象挂载到 flask 实例对象中
    app.register_blueprint(auth_bp)
    return app
