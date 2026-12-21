"""Invoice field extraction built on top of RapidOCR text recognition."""

from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from functools import lru_cache
from io import BytesIO
import logging
import re
from threading import Lock


_engine_lock = Lock()


@dataclass(frozen=True)
class OCRLine:
    text: str
    score: float
    left: float
    top: float


@lru_cache(maxsize=1)
def _engine():
    """Load the local OCR models once per process."""
    from rapidocr import RapidOCR

    # Avoid giving every model its own full-size CPU thread pool during batch OCR.
    return RapidOCR(params={
        "EngineConfig.onnxruntime.intra_op_num_threads": 2,
        "EngineConfig.onnxruntime.inter_op_num_threads": 1,
    })


def _with_adjacent_values(lines, height):
    """Join a standalone field label to the nearest value on the same row."""
    for anchor in lines:
        text = anchor.text.strip()
        label = re.sub(r"\s+", "", text).rstrip(":：")
        if (label in {"发票号码", "发票号", "开票日期", "税号", "统一社会信用代码", "开票人",
                      "名称", "销售方名称", "购买方名称"} or label.endswith("纳税人识别号")):
            nearby = (other for other in lines if other.left > anchor.left
                      and abs(other.top - anchor.top) < height * .015)
            value = min(nearby, key=lambda other: other.left, default=None)
            if value and not re.search(r"[:：]", value.text):
                text = label + "：" + value.text.strip()
        yield OCRLine(text, anchor.score, anchor.left, anchor.top)


def _extract_date(lines):
    patterns = (
        r"开票日期\s*[:：]?\s*(20\d{2})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日?",
        r"开票日期\s*[:：]?\s*(20\d{2})[./-](\d{1,2})[./-](\d{1,2})",
        r"开票日期[:：]?(20\d{2})(\d{2})(\d{2})(?!\d)",
    )
    for line in lines:
        for pattern in patterns:
            match = re.search(pattern, re.sub(r"\s+", "", line.text))
            if match:
                year, month, day = (int(part) for part in match.groups())
                try:
                    return date(year, month, day).isoformat()
                except ValueError:
                    continue
    return ""


def _money(text):
    return f"{Decimal(text.replace(',', '')):.2f}"


def _amounts(texts):
    # The lower-case total may be in the box after 小写. Never count it as tax.
    amount = ""
    subtotal = []
    for i, text in enumerate(texts):
        if "小写" in text:
            value = text.split("小写", 1)[1]
            if not re.search(r"\d", value) and i + 1 < len(texts):
                value += texts[i + 1]
            match = re.search(r"(\d[\d,]*\.\d{1,2})(?!\d)", value)
            if match:
                amount = _money(match[1])
            break
        if "价税合计" not in text:
            subtotal.extend(_money(n) for n in re.findall(r"[¥￥](\d[\d,]*\.\d{1,2})(?!\d)", text))
    net, tax = subtotal[-2:] if len(subtotal) >= 2 else ("", "")
    return {"amount": amount, "pre_tax_amount": net, "tax_amount": tax}


def _title(text):
    text = re.sub(r"\s+", "", text).replace("晋通", "普通").replace("(", "（").replace(")", "）")
    match = re.search(r"(?:电子发票（(?:增值税)?(?:普通|专用)发票）?|"
                      r"(?:增值税)?电子(?:增值税)?(?:普通|专用)发票|增值税(?:普通|专用)发票)", text)
    if match:
        title = match[0]
        return title + "）" if "（" in title and not title.endswith("）") else title
    return ""


def _read_header(image, lines, height):
    header = [line.text for line in lines if line.top < height * 0.22]
    title = _title("".join(header))
    if title:
        return title
    # A red stamp can split the heading or hide it from text detection.
    # Read the central line directly without running detection a second time.
    try:
        w, h = image.size
        if w > h:
            for left, right in ((0.31, 0.66), (0.29, 0.69)):
                crop = image.crop((int(w * left), int(h * .06), int(w * right), int(h * .14)))
                with _engine_lock:
                    result = _engine()(crop, use_det=False, use_cls=False, use_rec=True)
                if result and result.txts and result.scores[0] >= 0.8:
                    title = _title(result.txts[0])
                    if title:
                        return title
    except Exception:
        logging.getLogger(__name__).warning("Invoice heading recognition failed", exc_info=True)
    # A generic heading is not evidence of an ordinary or special invoice.
    return "电子发票" if any(t.strip() == "电子发票" for t in header) else ""


def _extract_parties(lines, image_width):
    buyer = ""
    seller = ""
    for line in lines:
        match = re.search(r"名称\s*[:：]\s*(.+)", line.text)
        if not match:
            continue
        name = match[1].strip()
        is_seller = "销售方" in line.text or ("购买方" not in line.text and line.left >= image_width * .45)
        if not is_seller and not buyer:
            buyer = name
        elif is_seller and not seller:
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


def _extract_details(lines, width, height, title):
    texts = [re.sub(r"\s+", "", line.text) for line in lines]

    def labelled(label, pattern, *, seller_side=False):
        for index, text in enumerate(texts):
            anchor = lines[index]
            if seller_side and anchor.left < width * .45:
                continue
            match = re.search(label + r"[:：]?(.*)$", text)
            if not match:
                continue
            value = match[1]
            value_match = re.fullmatch(pattern, value)
            if value_match:
                return value_match[1]
        return ""

    kind = "专票" if "专用" in title else "普票" if "普通" in title else ""
    items = []
    for index, (line, text) in enumerate(zip(lines, texts)):
        if not (0.3 <= line.top / height <= 0.73 and re.search("[*＊]", text)):
            continue
        # Read backwards from the tax rate. Quantity and unit price may be blank.
        cells = texts[index + 1:index + 10]
        row = {"name": text}
        for i, value in enumerate(cells):
            if re.search("[*＊]", value) or value in ("合", "合计"):
                break
            if i and re.fullmatch(r"\d+(?:\.\d+)?%|免税|不征税", value):
                row.update(amount=cells[i - 1], tax_rate=value)
                if i + 1 < len(cells) and re.fullmatch(r"[\d.]+", cells[i + 1]):
                    row["tax_amount"] = cells[i + 1]
                if i >= 3:
                    row.update(quantity=cells[i - 3], unit_price=cells[i - 2])
                if i >= 4:
                    row["unit"] = cells[i - 4]
                if i >= 5:
                    row["spec"] = cells[i - 5]
                break
        items.append(row)
    return {
        "invoice_number": labelled(r"发票号(?:码)?", r"(\d{8,32})"),
        "invoice_type": kind,
        "title": title,
        "seller_tax_id": labelled(r"(?:识别号|税号|统一社会信用代码(?!/))",
                                  r"([A-Za-z0-9]{15,20})", seller_side=True).upper(),
        "issuer": labelled(r"开票人", r"([^；;]{1,60})(?:[；;].*)?"),
        **_amounts(texts),
        "items": items,
    }


def recognize_invoice_fields(image_bytes):
    """Recognize Chinese invoice text and return editable, best-effort fields.

    RapidOCR recognizes text; the small parser below maps common Chinese
    electronic-invoice labels to this application's fields. It is deliberately
    best-effort because different invoice layouts can place text differently.
    """
    if not image_bytes:
        raise ValueError("图片内容为空")

    from PIL import Image, ImageOps, UnidentifiedImageError

    try:
        opened = Image.open(BytesIO(image_bytes))
    except (Image.DecompressionBombError, UnidentifiedImageError) as error:
        raise ValueError("无法解码图片或图片像素过多") from error

    with opened as image:
        if image.format not in {"JPEG", "PNG", "WEBP", "BMP", "TIFF"}:
            raise ValueError("图片格式不支持")
        if image.width * image.height > 30_000_000:
            raise ValueError("图片像素过多，请缩小尺寸后重试")
        image = ImageOps.exif_transpose(image)
        image.thumbnail((3200, 3200))
        if "A" in image.getbands() or "transparency" in image.info:
            rgba = image.convert("RGBA")
            image = Image.new("RGBA", rgba.size, "white")
            image.alpha_composite(rgba)
        image = image.convert("RGB")

    # RapidOCR retains call options on the shared instance. Always reset them
    # after a recognition-only pass, including across concurrent Flask requests.
    with _engine_lock:
        result = _engine()(image, use_det=True, use_cls=True, use_rec=True)
        if result is None or not result.txts:
            enhanced = ImageOps.autocontrast(image.convert("L")).convert("RGB")
            result = _engine()(enhanced, use_det=True, use_cls=True, use_rec=True)
    if result is None or not result.txts:
        raise ValueError("图片中没有识别到文字")

    lines = []
    for text, score, box in zip(result.txts, result.scores, result.boxes):
        if not text or not text.strip():
            continue
        left = min(float(point[0]) for point in box)
        top = min(float(point[1]) for point in box)
        lines.append(OCRLine(text.strip(), float(score), left, top))

    if not lines:
        raise ValueError("图片中没有识别到文字")
    return parse_invoice_lines(lines, *image.size, image=image)


def parse_invoice_lines(lines, image_width, image_height, *, image=None):
    """Extract fields from OCR boxes or positioned document text."""
    raw_text = "\n".join(line.text for line in lines)
    lines = list(_with_adjacent_values(lines, image_height))
    buyer, seller = _extract_parties(lines, image_width)
    goods = _extract_goods(lines, image_height)
    title = (
        _read_header(image, lines, image_height)
        if image is not None else _title(raw_text)
    )
    fields = {
        "invoice_date": _extract_date(lines),
        "seller": seller,
        "buyer": buyer,
        "goods": goods,
        "category": _guess_category(goods),
        **_extract_details(lines, image_width, image_height, title),
    }

    return {
        "fields": fields,
        "raw_text": raw_text,
        "line_count": len(lines),
        "average_confidence": (
            round(sum(line.score for line in lines) / len(lines), 3)
            if image is not None else None
        ),
    }
