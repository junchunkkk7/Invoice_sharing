from flask import Flask

#导入蓝图对象 `auth_bp`
from app.auth import auth_bp

#Flask 应用工厂函数
def create_app():
    app = Flask(__name__)
    #把蓝图对象挂载到flask实例对象中
    app.register_blueprint(auth_bp)
    return app
