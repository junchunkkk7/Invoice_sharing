# 识别路由模块：提供发票上传识别接口，并根据文件类型分发到 OCR 或文档解析器。
from concurrent.futures import ProcessPoolExecutor
from concurrent.futures.process import BrokenProcessPool
from multiprocessing import get_context
from pathlib import Path
from threading import Lock

from flask import current_app, jsonify, request

from app.invoices.document_ocr import DOCUMENT_EXTENSIONS, IMAGE_EXTENSIONS, recognize_document
from app.invoices.ocr import recognize_invoice_fields
from common.app_loader import load_project_app

from . import bp
from . import _shared as shared


_MAX_RECOGNITION_WORKERS = 4
_pool_lock = Lock()
_recognition_pool = None


def _recognize_file(content, extension):
    if extension in IMAGE_EXTENSIONS - {".tif", ".tiff"}:
        return recognize_invoice_fields(content)
    return recognize_document(content, extension)


def _recognize_in_worker(content, extension):
    global _recognition_pool

    with _pool_lock:
        if _recognition_pool is None:
            # Spawn isolates PyMuPDF and keeps one reusable OCR engine in each process.
            _recognition_pool = ProcessPoolExecutor(
                max_workers=_MAX_RECOGNITION_WORKERS,
                mp_context=get_context("spawn"),
                initializer=load_project_app,
            )
        pool = _recognition_pool

    try:
        return pool.submit(_recognize_file, content, extension).result()
    except BrokenProcessPool:
        with _pool_lock:
            if _recognition_pool is pool:
                _recognition_pool = None
                pool.shutdown(wait=False, cancel_futures=True)
        raise


@bp.post("/api/invoices/recognize")
@shared._login_required
def recognize_invoice():
    invoice_file = request.files.get("file")
    if not invoice_file or not invoice_file.filename:
        return jsonify({"error": "请选择发票文件"}), 400

    original_name = invoice_file.filename.replace("\\", "/").rsplit("/", 1)[-1].strip()
    extension = Path(original_name).suffix.lower()
    if extension not in DOCUMENT_EXTENSIONS:
        return jsonify({"error": "支持 PDF、OFD、XML、PNG、JPG、TIFF、WEBP 和 BMP"}), 400

    content = invoice_file.read(shared.MAX_FILE_SIZE + 1)
    if not content:
        return jsonify({"error": "文件内容为空"}), 400
    if len(content) > shared.MAX_FILE_SIZE:
        return jsonify({"error": "单个文件不能超过 10 MB"}), 413

    try:
        result = _recognize_in_worker(content, extension)
    except (OSError, ValueError) as error:
        return jsonify({"error": f"无法读取或识别发票文件：{error}"}), 422
    except Exception:
        current_app.logger.exception("Could not recognize invoice file")
        return jsonify({"error": "OCR 服务暂时无法识别，请稍后重试"}), 503

    return jsonify(result)
