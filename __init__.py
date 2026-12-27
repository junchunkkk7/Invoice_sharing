import os
import secrets
from datetime import timedelta
from pathlib import Path
from urllib.parse import urlparse

from flask import Flask, jsonify, request

from app.admin import admin_bp
from app.auth import auth_bp
from app.common.session import ADMIN_SESSION_COOKIE_NAME, DualIdentitySessionInterface
from app.invoices import invoices_bp
try:
    # 积分模块正在并行开发，可能导出 points_bp 或 bp，这里两种写法都兼容
    from app.points import points_bp
except ImportError:
    from app.points import bp as points_bp


def create_app(test_config=None):
    app = Flask(
        __name__,
        instance_path=str(Path(__file__).resolve().parent / "instance"),
    )
    # 会话签名密钥：生产环境必须通过环境变量提供，禁止使用写死的公开密钥伪造登录态
    secret_key = os.environ.get("FLASK_SECRET_KEY")
    if not secret_key:
        if (test_config or {}).get("TESTING"):
            # 单元测试使用固定值，避免每次运行都要求配置环境变量
            secret_key = "test-only-secret-key"
        elif os.environ.get("FLASK_ENV") == "production":
            # 生产环境缺少密钥直接拒绝启动，避免带着默认密钥上线
            raise RuntimeError("生产环境缺少环境变量 FLASK_SECRET_KEY，请先设置后再启动")
        else:
            # 开发模式没有配置时每次启动随机生成，重启后需要重新登录
            secret_key = secrets.token_hex(32)

    # Leave room for multipart headers and the invoice metadata alongside the 10 MB file.
    app.config["MAX_CONTENT_LENGTH"] = 11 * 1024 * 1024
    app.config["INVOICE_UPLOAD_FOLDER"] = str(Path(app.instance_path) / "invoices")
    # 写请求的 Origin 白名单：开发模式下 Vite 代理会把 Host 改成 127.0.0.1:5000，
    # 所以要把前端开发服务器地址加进来，生产环境用逗号分隔的环境变量配置
    app.config["CSRF_TRUSTED_ORIGINS"] = [
        origin.strip()
        for origin in os.environ.get(
            "CSRF_TRUSTED_ORIGINS", "localhost:5173,127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]
    app.config.update(
        SECRET_KEY=secret_key,
        SESSION_COOKIE_HTTPONLY=True,        # 前端 JS 读不到会话 Cookie，降低 XSS 窃取风险
        SESSION_COOKIE_SAMESITE="Lax",       # 跨站 POST 不携带 Cookie，挡住大部分 CSRF
        SESSION_COOKIE_SECURE=os.environ.get("FLASK_ENV") == "production",  # 上线 HTTPS 后开启
        PERMANENT_SESSION_LIFETIME=timedelta(days=7),  # 会话最长有效期 7 天
        ADMIN_SESSION_COOKIE_NAME=ADMIN_SESSION_COOKIE_NAME,  # 管理员独立 Cookie，避免与用户会话互相覆盖
    )
    # 按请求路径选择 session / admin_session Cookie，同一浏览器可同时保持用户与管理员登录态
    app.session_interface = DualIdentitySessionInterface()
    if test_config:
        app.config.update(test_config)
    Path(app.config["INVOICE_UPLOAD_FOLDER"]).mkdir(parents=True, exist_ok=True)

    @app.before_request
    def _check_csrf_origin():
        """对所有写请求核对 Origin/Referer，拒绝来自其他站点的跨站提交。"""
        # 只读请求不校验
        if request.method in ("GET", "HEAD", "OPTIONS"):
            return None
        # 浏览器发起跨站写请求时一定会带 Origin（或至少 Referer）
        origin = request.headers.get("Origin") or request.headers.get("Referer")
        # curl、单元测试客户端不带这两个请求头，直接放行
        if not origin:
            return None
        host = urlparse(origin).netloc
        trusted = set(app.config.get("CSRF_TRUSTED_ORIGINS", []))
        # Host 一致是同源；白名单里的开发服务器地址也放行
        if host != request.host and host not in trusted:
            return jsonify({"error": "跨站请求被拒绝"}), 403
        return None

    app.register_blueprint(auth_bp)
    app.register_blueprint(invoices_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(points_bp)
    return app
