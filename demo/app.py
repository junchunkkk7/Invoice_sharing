from __future__ import annotations

import os
import re
import uuid
from datetime import date, datetime
from pathlib import Path
from dotenv import load_dotenv
load_dotenv()
from dateutil.relativedelta import relativedelta
from flask import Flask, abort, flash, redirect, render_template, request, send_from_directory, url_for
from PIL import Image, UnidentifiedImageError
from werkzeug.utils import secure_filename
import mysql.connector
from mysql.connector import Error as MySQLError


BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = BASE_DIR / "uploads"
DB_NAME = os.environ.get("INVOICE_DB_NAME", "invoice_demo")
MYSQL_USER_DEFAULT = "root"
MYSQL_PASSWORD_DEFAULT = "123456"
ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "webp", "bmp"}
MAX_UPLOAD_BYTES = 12 * 1024 * 1024

app = Flask(__name__)
app.config["SECRET_KEY"] = os.environ.get("INVOICE_DEMO_SECRET", "local-demo-secret-change-me")
app.config["MAX_CONTENT_LENGTH"] = MAX_UPLOAD_BYTES
UPLOAD_DIR.mkdir(exist_ok=True)


def get_db():
    """Open a MySQL connection; credentials are supplied through environment variables."""
    return mysql.connector.connect(
        host=os.environ.get("MYSQL_HOST", "127.0.0.1"),
        port=int(os.environ.get("MYSQL_PORT", "3306")),
        user=os.environ.get("MYSQL_USER", MYSQL_USER_DEFAULT),
        password=os.environ.get("MYSQL_PASSWORD", MYSQL_PASSWORD_DEFAULT),
        database=DB_NAME,
        charset="utf8mb4",
    )


def initialize_db() -> None:
    # Create the demo database if it does not exist yet.
    config = {
        "host": os.environ.get("MYSQL_HOST", "127.0.0.1"),
        "port": int(os.environ.get("MYSQL_PORT", "3306")),
        "user": os.environ.get("MYSQL_USER", MYSQL_USER_DEFAULT),
        "password": os.environ.get("MYSQL_PASSWORD", MYSQL_PASSWORD_DEFAULT),
        "charset": "utf8mb4",
    }
    server = mysql.connector.connect(**config)
    try:
        cursor = server.cursor()
        cursor.execute(f"CREATE DATABASE IF NOT EXISTS `{DB_NAME}` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci")
        cursor.close()
    finally:
        server.close()
    with get_db() as connection:
        cursor = connection.cursor()
        cursor.execute(
            """CREATE TABLE IF NOT EXISTS demo (
                id BIGINT PRIMARY KEY AUTO_INCREMENT,
                image_name VARCHAR(255) NOT NULL UNIQUE,
                original_name VARCHAR(255) NOT NULL,
                invoice_date DATE NULL,
                amount DECIMAL(12,2) NULL,
                seller VARCHAR(255) NULL,
                invoice_name VARCHAR(255) NULL,
                category VARCHAR(100) NULL,
                ocr_text LONGTEXT NULL,
                created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"""
        )
        connection.commit()
        cursor.close()


_ocr_engine = None
_ocr_error = None
_database_error = None


def ensure_database():
    global _database_error
    try:
        initialize_db()
        _database_error = None
        return True
    except MySQLError as exc:
        _database_error = str(exc)
        return False


@app.before_request
def check_database():
    # Do not crash the entire app at import time; retry when the local MySQL service is available.
    if _database_error or request.endpoint != "static":
        if not ensure_database():
            if request.endpoint in {"consumer.page", "consumer.send_code", "consumer.login"}:
                return render_template("consumer.html", database_error=_database_error), 503
            return render_template("database_error.html", database_error=_database_error), 503


def get_ocr_engine():
    """Lazy-load OCR so the web server can start before models are downloaded."""
    global _ocr_engine, _ocr_error
    if _ocr_engine is None and _ocr_error is None:
        try:
            from paddleocr import PaddleOCR

            _ocr_engine = PaddleOCR(lang="ch", use_doc_orientation_classify=False,
                                    use_doc_unwarping=False, use_textline_orientation=False)
        except Exception as exc:  # surface setup/model errors in the UI, keep upload usable
            _ocr_error = str(exc)
    return _ocr_engine


def extract_text(image_path: Path) -> tuple[str, str | None]:
    engine = get_ocr_engine()
    if engine is None:
        return "", _ocr_error or "OCR 引擎暂不可用"
    try:
        result = engine.predict(str(image_path))
        lines: list[str] = []
        for page in result or []:
            data = page.json if hasattr(page, "json") else page
            if callable(data):
                data = data()
            if isinstance(data, dict):
                payload = data.get("res", data)
                texts = payload.get("rec_texts", []) if isinstance(payload, dict) else []
                lines.extend(str(text) for text in texts if text)
        return "\n".join(lines), None
    except Exception as exc:
        return "", f"OCR 识别失败：{exc}"


def parse_invoice_date(text: str) -> str | None:
    normalized = text.replace("年", "-").replace("月", "-").replace("日", " ")
    normalized = normalized.replace("／", "/").replace("．", ".")
    patterns = [
        r"(?<!\d)(20\d{2})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})(?!\d)",
        r"(?<!\d)(20\d{2})(\d{2})(\d{2})(?!\d)",
    ]
    for pattern in patterns:
        match = re.search(pattern, normalized)
        if match:
            try:
                return date(int(match.group(1)), int(match.group(2)), int(match.group(3))).isoformat()
            except ValueError:
                continue
    return None


def parse_invoice_amount(text: str) -> float | None:
    patterns = [
        r"(?:价税合计|小写|合计金额|发票金额|金额)[^\d\n]{0,12}[¥￥]?\s*([\d,]+\.\d{1,2})",
        r"[¥￥]\s*([\d,]+\.\d{1,2})",
    ]
    for pattern in patterns:
        match = re.search(pattern, text)
        if match:
            try:
                return float(match.group(1).replace(",", ""))
            except ValueError:
                continue
    return None


def parse_invoice_names(text: str) -> tuple[str | None, str | None]:
    seller = None
    invoice_name = None
    seller_match = re.search(r"(?:销\s*售\s*方|名\s*称)\s*[:：]?\s*([^\n]{2,40}?(?:有限公司|有限责任公司|公司|商店|个人))", text)
    if seller_match:
        seller = seller_match.group(1).strip(" ：:")
    title_match = re.search(r"(?:项目名称|货物或应税劳务、服务名称|货物或服务名称)\s*[:：]?\s*([^\n]{2,50})", text)
    if title_match:
        invoice_name = title_match.group(1).strip(" ：:")
    return seller, invoice_name


def allowed_file(filename: str) -> bool:
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS


def six_month_cutoff() -> date:
    return date.today() - relativedelta(months=6)


@app.get("/")
def index():
    query = request.args.get("q", "").strip()
    age_filter = request.args.get("age", "all")
    sort = request.args.get("sort", "newest")
    order_by = {
        "newest": "invoice_date DESC, id DESC",
        "oldest": "invoice_date ASC, id ASC",
        "amount_desc": "amount DESC, id DESC",
        "amount_asc": "amount ASC, id ASC",
    }.get(sort, "invoice_date DESC, id DESC")

    sql = "SELECT * FROM demo WHERE 1=1"
    params: list[object] = []
    if query:
        sql += " AND (original_name LIKE %s OR seller LIKE %s OR invoice_name LIKE %s OR category LIKE %s OR ocr_text LIKE %s)"
        like = f"%{query}%"
        params.extend([like, like, like, like, like])

    cutoff = six_month_cutoff()
    if age_filter in {"within", "over"}:
        dated_expression = "invoice_date IS NOT NULL"
        if age_filter == "within":
            sql += f" AND {dated_expression} AND invoice_date >= %s"
        else:
            sql += f" AND ({dated_expression} AND invoice_date < %s OR invoice_date IS NULL)"
        params.append(cutoff.isoformat())
    sql += f" ORDER BY {order_by}"

    with get_db() as connection:
        cursor = connection.cursor(dictionary=True)
        cursor.execute(sql, params)
        invoices = cursor.fetchall()
        cursor.execute("SELECT COUNT(*) AS total FROM demo")
        total = cursor.fetchone()["total"]
        cursor.close()

    return render_template("index.html", invoices=invoices, query=query, age_filter=age_filter,
                           sort=sort, cutoff=cutoff.isoformat(), total=total)


@app.post("/upload")
def upload():
    uploaded = request.files.get("image")
    if not uploaded or not uploaded.filename:
        flash("请选择一张发票图片。", "error")
        return redirect(url_for("index"))
    if not allowed_file(uploaded.filename):
        flash("目前支持 JPG、JPEG、PNG、WEBP、BMP 图片。", "error")
        return redirect(url_for("index"))

    original_name = secure_filename(uploaded.filename) or "invoice-image"
    extension = Path(original_name).suffix.lower()
    stored_name = f"{uuid.uuid4().hex}{extension}"
    image_path = UPLOAD_DIR / stored_name
    uploaded.save(image_path)
    try:
        with Image.open(image_path) as image:
            image.verify()
    except (UnidentifiedImageError, OSError):
        image_path.unlink(missing_ok=True)
        flash("文件不是可读取的图片，请重新选择。", "error")
        return redirect(url_for("index"))

    ocr_text, ocr_error = extract_text(image_path)
    invoice_date = parse_invoice_date(ocr_text)
    amount = parse_invoice_amount(ocr_text)
    seller, invoice_name = parse_invoice_names(ocr_text)
    with get_db() as connection:
        cursor = connection.cursor()
        cursor.execute(
            "INSERT INTO demo (image_name, original_name, invoice_date, amount, seller, invoice_name, ocr_text) VALUES (%s, %s, %s, %s, %s, %s, %s)",
            (stored_name, original_name, invoice_date, amount, seller, invoice_name, ocr_text),
        )
        invoice_id = cursor.lastrowid
        connection.commit()
        cursor.close()

    if ocr_error:
        flash(f"图片已保存。{ocr_error}；可以打开记录手动填写日期和金额。", "warning")
    elif not invoice_date or amount is None:
        flash("图片已识别，请检查日期和金额；未识别出的字段可以手动填写。", "warning")
    else:
        flash("发票图片已保存，日期和金额已识别。", "success")
    return redirect(url_for("edit_invoice", invoice_id=invoice_id))


@app.get("/uploads/<path:filename>")
def uploaded_image(filename: str):
    return send_from_directory(UPLOAD_DIR, filename)


@app.route("/invoice/<int:invoice_id>/edit", methods=["GET", "POST"])
def edit_invoice(invoice_id: int):
    with get_db() as connection:
        cursor = connection.cursor(dictionary=True)
        cursor.execute("SELECT * FROM demo WHERE id=%s", (invoice_id,))
        invoice = cursor.fetchone()
        if invoice is None:
            abort(404)
        if request.method == "POST":
            invoice_date = request.form.get("invoice_date", "").strip()
            amount_text = request.form.get("amount", "").strip()
            seller = request.form.get("seller", "").strip()
            category = request.form.get("category", "").strip()
            try:
                if invoice_date:
                    date.fromisoformat(invoice_date)
                amount = float(amount_text) if amount_text else None
                if amount is not None and amount < 0:
                    raise ValueError
            except ValueError:
                flash("请检查日期和金额格式，金额不能为负数。", "error")
                cursor.close()
                return render_template("edit.html", invoice=invoice)
            invoice_name = request.form.get("invoice_name", "").strip()
            cursor.execute(
                "UPDATE demo SET invoice_date=%s, amount=%s, seller=%s, invoice_name=%s, category=%s WHERE id=%s",
                (invoice_date or None, amount, seller, invoice_name, category, invoice_id),
            )
            connection.commit()
            cursor.close()
            flash("发票信息已保存。", "success")
            return redirect(url_for("index"))
    return render_template("edit.html", invoice=invoice)


@app.post("/invoice/<int:invoice_id>/delete")
def delete_invoice(invoice_id: int):
    with get_db() as connection:
        cursor = connection.cursor(dictionary=True)
        cursor.execute("SELECT image_name FROM demo WHERE id=%s", (invoice_id,))
        invoice = cursor.fetchone()
        if invoice is None:
            cursor.close()
            flash("这张发票已删除，或不属于当前登录账号。", "warning")
            return redirect(url_for("index"))
        cursor.execute("DELETE FROM demo WHERE id=%s", (invoice_id,))
        connection.commit()
        cursor.close()
    try:
        (UPLOAD_DIR / invoice["image_name"]).unlink(missing_ok=True)
    except OSError:
        # The database record is already removed; a missing/locked file must not turn
        # the completed delete action into an error page.
        flash("发票记录已删除，但图片文件暂时无法清理。", "warning")
        return redirect(url_for("index"))
    flash("发票记录已删除。", "success")
    return redirect(url_for("index"))


@app.errorhandler(413)
def too_large(_error):
    flash("图片不能超过 12 MB。", "error")
    return redirect(url_for("index"))


if __name__ == "__main__":
    app.run(debug=True)
