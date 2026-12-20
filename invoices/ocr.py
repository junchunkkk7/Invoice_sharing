"""Invoice field extraction built on top of RapidOCR text recognition."""

from dataclasses import dataclass
from functools import lru_cache
from io import BytesIO
import re


@dataclass(frozen=True)
class OCRLine:
    text: str
    score: float
    left: float
    top: float


@lru_cache(maxsize=1)
def _engine():
    """Load the local OCR models once per Flask worker."""
    from rapidocr import RapidOCR

    return RapidOCR()


def _clean_name(text):
    match = re.search(r"名称\s*[:：]\s*(.+)", text)
    return match.group(1).strip() if match else ""


def _extract_date(lines):
    patterns = (
        r"开票日期\s*[:：]?\s*(20\d{2})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日?",
        r"开票日期\s*[:：]?\s*(20\d{2})[./-](\d{1,2})[./-](\d{1,2})",
    )
    for line in lines:
        for pattern in patterns:
            match = re.search(pattern, line.text)
            if match:
                year, month, day = (int(part) for part in match.groups())
                return f"{year:04d}-{month:02d}-{day:02d}"
    return ""


def _extract_amount(lines):
    # 电子发票通常在“价税合计”区域同时打印大写和“小写 ¥金额”。
    for line in lines:
        compact = re.sub(r"\s+", "", line.text)
        if "小写" not in compact:
            continue
        match = re.search(r"[¥￥]?([0-9][0-9,]*\.\d{1,2})", compact)
        if match:
            return f"{float(match.group(1).replace(',', '')):.2f}"
    return ""


def _extract_parties(lines, image_width):
    buyer = ""
    seller = ""
    for line in lines:
        name = _clean_name(line.text)
        if not name:
            continue
        if line.left < image_width * 0.45 and not buyer:
            buyer = name
        elif line.left >= image_width * 0.45 and not seller:
            seller = name
    return buyer, seller


def _extract_goods(lines, image_height):
    candidates = []
    for line in lines:
        normalized = line.text.strip()
        vertical_position = line.top / max(image_height, 1)
        if not 0.34 <= vertical_position <= 0.58:
            continue
        if "*" in normalized or "＊" in normalized:
            cleaned = normalized.lstrip("*＊ ").strip()
            if cleaned:
                candidates.append((line.top, cleaned))
    return min(candidates, default=(0, ""), key=lambda item: item[0])[1]


def _guess_category(goods):
    if any(word in goods for word in ("餐饮", "餐费", "餐食")):
        return "餐饮费"
    if any(word in goods for word in ("差旅", "交通", "出租", "铁路", "航空", "住宿")):
        return "差旅费"
    if any(word in goods for word in ("办公", "文具")):
        return "办公用品"
    return "其他"


def recognize_invoice_fields(image_bytes):
    """Recognize Chinese invoice text and return editable, best-effort fields.

    RapidOCR recognizes text; the small parser below maps common Chinese
    electronic-invoice labels to this application's fields. It is deliberately
    best-effort because different invoice layouts can place text differently.
    """
    if not image_bytes:
        raise ValueError("图片内容为空")

    from PIL import Image

    with Image.open(BytesIO(image_bytes)) as image:
        image_width, image_height = image.size
        if image.format not in {"JPEG", "PNG", "WEBP", "BMP"}:
            raise ValueError("目前 OCR 只支持 JPG、PNG、WEBP 和 BMP 图片")

    result = _engine()(image_bytes)
    if result is None or not result.txts:
        raise ValueError("图片中没有识别到文字")

    lines = []
    for text, score, box in zip(result.txts, result.scores, result.boxes):
        if not text or not text.strip():
            continue
        left = min(float(point[0]) for point in box)
        top = min(float(point[1]) for point in box)
        lines.append(OCRLine(text.strip(), float(score), left, top))

    buyer, seller = _extract_parties(lines, image_width)
    goods = _extract_goods(lines, image_height)
    raw_text = "\n".join(line.text for line in lines)
    fields = {
        "invoice_date": _extract_date(lines),
        "amount": _extract_amount(lines),
        "seller": seller,
        "buyer": buyer,
        "goods": goods,
        "category": _guess_category(goods),
    }

    return {
        "fields": fields,
        "raw_text": raw_text,
        "line_count": len(lines),
        "average_confidence": round(sum(line.score for line in lines) / len(lines), 3),
    }
