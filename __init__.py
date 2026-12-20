import os
from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask


PROJECT_ROOT = Path(__file__).resolve().parent
load_dotenv(PROJECT_ROOT / ".env")


def create_app(test_config=None):
    app = Flask(
        __name__,
        instance_path=str(PROJECT_ROOT / "instance"),
        static_folder=str(PROJECT_ROOT / "static"),
    )
    app.secret_key = os.environ.get(
        "FLASK_SECRET_KEY", "local-development-key-change-before-deploy"
    )
    app.config["SESSION_COOKIE_HTTPONLY"] = True
    app.config["SESSION_COOKIE_SAMESITE"] = "Lax"
    app.config["PERMANENT_SESSION_LIFETIME"] = timedelta(hours=8)
    app.config["MAX_CONTENT_LENGTH"] = 13 * 1024 * 1024
    app.config["INVOICE_UPLOAD_FOLDER"] = str(Path(app.instance_path) / "invoices")
    if test_config:
        app.config.update(test_config)
    Path(app.config["INVOICE_UPLOAD_FOLDER"]).mkdir(parents=True, exist_ok=True)

    # 从根目录加载，确保不会被早期的 app/ 演示目录遮蔽。
    from app.auth import auth_bp
    from app.invoices import invoices_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(invoices_bp)
    return app
