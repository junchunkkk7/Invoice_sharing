import os
from pathlib import Path

from flask import Flask

from app.auth import auth_bp
from app.invoices import invoices_bp


def create_app(test_config=None):
    app = Flask(
        __name__,
        instance_path=str(Path(__file__).resolve().parent / "instance"),
    )
    app.secret_key = os.environ.get(
        "FLASK_SECRET_KEY", "local-development-key-change-before-deploy"
    )
    app.config["MAX_CONTENT_LENGTH"] = 13 * 1024 * 1024
    app.config["INVOICE_UPLOAD_FOLDER"] = str(Path(app.instance_path) / "invoices")
    if test_config:
        app.config.update(test_config)
    Path(app.config["INVOICE_UPLOAD_FOLDER"]).mkdir(parents=True, exist_ok=True)

    app.register_blueprint(auth_bp)
    app.register_blueprint(invoices_bp)
    return app
