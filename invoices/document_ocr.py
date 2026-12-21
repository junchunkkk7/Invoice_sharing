"""Read invoice documents and fall back to image OCR when needed."""

from contextlib import closing
from datetime import date
from decimal import Decimal
from io import BytesIO
import posixpath
import re
from xml.etree import ElementTree as ET
from zipfile import BadZipFile, ZipFile

from .ocr import (
    OCRLine, _guess_category, _money, _title, parse_invoice_lines,
    recognize_invoice_fields,
)


IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tif", ".tiff"}
DOCUMENT_EXTENSIONS = IMAGE_EXTENSIONS | {".pdf", ".ofd", ".xml"}
PAGE_LIMIT = 5
PIXEL_LIMIT = 30_000_000


class InvoiceXmlBuilder(ET.TreeBuilder):
    def __init__(self):
        super().__init__()
        self.depth = 0
        self.elements = 0

    def start(self, tag, attrs):
        self.depth += 1
        self.elements += 1
        if self.depth > 64 or self.elements > 100_000:
            raise ValueError("发票 XML 结构过大")
        return super().start(tag, attrs)

    def end(self, tag):
        self.depth -= 1
        return super().end(tag)

    def doctype(self, name, public_id, system_id):
        raise ValueError("发票 XML 不允许包含文档类型声明")


def _xml(content):
    root = ET.fromstring(content, parser=ET.XMLParser(target=InvoiceXmlBuilder()))
    for element in root.iter():
        element.tag = element.tag.rsplit("}", 1)[-1].lower()
    return root


def _invoice_xml(root):
    values = {}
    for element in root.iter():
        if len(element) == 0 and element.text and element.text.strip():
            values.setdefault(element.tag, element.text.strip())

    def field(*names):
        return next((values[name] for name in names if name in values), "")

    def money(*names):
        value = field(*names).replace("¥", "").replace("￥", "").strip()
        return _money(value) if re.fullmatch(r"-?\d[\d,]{0,16}(?:\.\d{1,2})?", value) else ""

    raw_date = field("issuetime", "invoicedate", "requesttime").strip()
    match = re.match(r"(20\d{2})[-/年]?(\d{1,2})[-/月]?(\d{1,2})(?!\d)", raw_date)
    try:
        invoice_date = date(*map(int, match.groups())).isoformat() if match else ""
    except ValueError:
        invoice_date = ""

    items = []
    for item in root.iter("issuiteminformation"):
        cells = {child.tag: (child.text or "").strip() for child in item}
        if cells.get("itemname"):
            items.append({
                key: cells[tag] for tag, key in (
                    ("itemname", "name"), ("specmod", "spec"), ("unit", "unit"),
                    ("quantity", "quantity"), ("unitprice", "unit_price"),
                    ("amount", "amount"), ("taxrate", "tax_rate"), ("taxam", "tax_amount"),
                ) if cells.get(tag)
            })
    goods = (items[0]["name"] if items else field("itemname")).lstrip("*＊ ")
    title = _title(field("invoicetitle", "invoicetypename", "einvoicetypename"))
    fields = {
        "invoice_number": field("invoicenumber", "eiid"),
        "invoice_date": invoice_date,
        "seller": field("sellername"),
        "seller_tax_id": field("selleridnum", "sellertaxid"),
        "buyer": field("buyername"),
        "goods": goods,
        "category": _guess_category(goods),
        "amount": money("totaltax-includedamount", "totaltaxincludedamount", "taxinclusivetotalamount"),
        "pre_tax_amount": money("totalamwithouttax", "taxexclusivetotalamount"),
        "tax_amount": money("totaltaxam", "totaltaxamount"),
        "issuer": field("drawer", "issuer", "issuancer"),
        "title": title,
        "invoice_type": "专票" if "专用" in title else "普票" if "普通" in title else "",
        "items": items,
    }
    if not any(fields[key] for key in ("invoice_number", "seller", "amount")):
        raise ValueError("XML 中没有找到数电发票字段")
    lines = [f"{key}: {value}" for key, value in values.items() if key in {
        "eiid", "invoicenumber", "issuetime", "requesttime", "sellername",
        "selleridnum", "buyername", "itemname", "totaltax-includedamount",
        "totalamwithouttax", "totaltaxam",
    }]
    return {"fields": fields, "raw_text": "\n".join(lines)[:30_000],
            "line_count": len(lines), "average_confidence": None}


def _quality(result):
    fields = result["fields"]
    required = sum(bool(fields.get(key)) for key in ("invoice_date", "seller", "amount"))
    return 2 * required + bool(fields.get("invoice_number"))


def _pdf_row_text(spans, anchor):
    # PDF content order can separate a currency sign from the digits beside it.
    left, baseline = anchor["origin"]
    row = sorted(
        (span for span in spans if span["origin"][0] >= left
         and abs(span["origin"][1] - baseline) <= anchor["size"] * .35),
        key=lambda span: span["origin"][0],
    )
    return " ".join(span["text"].strip() for span in row)


def _pdf_amounts(spans):
    """Read money from the labelled PDF rows, including split text spans."""
    number = r"(\d[\d,]*\.\d{1,2})"
    for anchor in spans:
        if "小写" not in anchor["text"]:
            continue
        value = _pdf_row_text(spans, anchor).split("小写", 1)[1]
        total = re.fullmatch(rf"\s*[)）:：]*\s*[¥￥]?\s*{number}", value)
        if total:
            break
    else:
        return {}

    amounts = {"amount": _money(total[1])}
    for span in spans:
        if (span["origin"][1] >= anchor["origin"][1]
                or not re.fullmatch(r"\s*合\s*计?\s*", span["text"])):
            continue
        subtotal = re.fullmatch(
            rf"合\s*计\s*[¥￥]\s*{number}\s*[¥￥]\s*{number}",
            _pdf_row_text(spans, span),
        )
        if subtotal:
            net, tax = (_money(value) for value in subtotal.groups())
            if Decimal(net) + Decimal(tax) == Decimal(amounts["amount"]):
                amounts.update(pre_tax_amount=net, tax_amount=tax)
                break
    return amounts


def _pdf_pages(content):
    import pymupdf

    with pymupdf.open(stream=content, filetype="pdf") as document:
        if document.needs_pass:
            raise ValueError("加密 PDF 请解锁后再上传")
        for index in range(min(len(document), PAGE_LIMIT)):
            page = document[index]
            # Text coordinates use the unrotated crop box; the image uses display rotation.
            width, height = page.cropbox.width, page.cropbox.height
            flags = pymupdf.TEXTFLAGS_DICT & ~pymupdf.TEXT_PRESERVE_IMAGES
            blocks = page.get_text("dict", flags=flags, sort=True)["blocks"]
            spans = [
                span for block in blocks for line in block.get("lines", ())
                for span in line["spans"] if span["text"].strip()
            ]
            lines = [
                OCRLine(span["text"].strip(), 1, span["bbox"][0], span["bbox"][1])
                for span in spans
            ]
            native = parse_invoice_lines(lines, width, height) if lines else None
            if native:
                native["fields"].update(_pdf_amounts(spans))
                yield native
                if _quality(native) >= 6:
                    return
            scale = min(3, 2600 / max(page.rect.width, page.rect.height, 1))
            try:
                yield recognize_invoice_fields(page.get_pixmap(matrix=pymupdf.Matrix(scale, scale)).tobytes("png"))
            except ValueError:
                continue


def _ofd_path(base, location):
    return posixpath.normpath(posixpath.join(posixpath.dirname(base), location)) if not location.startswith("/") else location.lstrip("/")


def _ofd_pages(content):
    with ZipFile(BytesIO(content)) as package:
        members = package.infolist()
        if len(members) > 1024 or sum(member.file_size for member in members) > 64 * 1024 * 1024:
            raise ValueError("OFD 解包后的内容过大")

        def read_xml(path):
            if package.getinfo(path).file_size > 10 * 1024 * 1024:
                raise ValueError("OFD 中的 XML 过大")
            return _xml(package.read(path))

        manifest = read_xml("OFD.xml")
        root_path = manifest.findtext(".//docroot", "").strip().lstrip("/")
        document = read_xml(root_path)
        attachment_path = document.findtext("attachments", "").strip()
        if attachment_path:
            index_path = _ofd_path(root_path, attachment_path)
            for attachment in read_xml(index_path).iter("attachment"):
                location = attachment.findtext("fileloc", "").strip()
                if location.lower().endswith(".xml"):
                    try:
                        result = _invoice_xml(read_xml(_ofd_path(index_path, location)))
                    except (ET.ParseError, KeyError, ValueError):
                        continue
                    if _quality(result) >= 6:
                        yield result
                        return
                    yield result

        resources = {}

        def read_resources(base, location):
            path = _ofd_path(base, location)
            resource = read_xml(path)
            for media in resource.iter("multimedia"):
                filename = media.findtext("mediafile", "").strip()
                if filename and media.get("ID"):
                    resources[media.get("ID")] = _ofd_path(path, posixpath.join(resource.get("BaseLoc", ""), filename))

        for tag in ("publicres", "documentres"):
            for resource in document.findall("commondata/" + tag):
                if resource.text:
                    read_resources(root_path, resource.text.strip())

        pages = document.findall("pages/page")[:PAGE_LIMIT]
        for page in pages:
            page_path = _ofd_path(root_path, page.attrib["BaseLoc"])
            layout = read_xml(page_path)
            for tag in layout.findall("pageres"):
                if tag.text:
                    read_resources(page_path, tag.text.strip())
            box = layout.findtext("area/physicalbox") or document.findtext("commondata/pagearea/physicalbox") or "0 0 210 297"
            _, _, width, height = map(float, box.split())
            if not (0 < width < 10000 and 0 < height < 10000):
                raise ValueError("OFD 页面尺寸无效")
            lines = []
            for obj in layout.iter("textobject"):
                x, y, *_ = map(float, obj.get("Boundary", "0 0 0 0").split())
                text = "".join(code.text or "" for code in obj.iter("textcode")).strip()
                if text:
                    lines.append(OCRLine(text, 1, x, y))
            if lines:
                lines.sort(key=lambda line: (round(line.top, 1), line.left))
                result = parse_invoice_lines(lines, width, height)
                yield result
                if _quality(result) >= 6:
                    return
            # Scanned OFD commonly stores the whole page as one large image.
            images = []
            for obj in layout.iter("imageobject"):
                resource_path = resources.get(obj.get("ResourceID"))
                if resource_path:
                    _, _, w, h = map(float, obj.get("Boundary", "0 0 0 0").split())
                    images.append((w * h, resource_path))
            if images:
                area, resource_path = max(images)
                if area >= width * height * .4:
                    try:
                        yield recognize_invoice_fields(package.read(resource_path))
                    except (OSError, ValueError):
                        continue


def _tiff_pages(content):
    from PIL import Image, ImageOps

    with Image.open(BytesIO(content)) as image:
        if image.format != "TIFF":
            raise ValueError("文件内容不是 TIFF")
        for index in range(PAGE_LIMIT):
            try:
                image.seek(index)
            except EOFError:
                break
            if image.width * image.height > PIXEL_LIMIT:
                raise ValueError("图片像素过多，请缩小尺寸后重试")
            stream = BytesIO()
            frame = ImageOps.exif_transpose(image)
            frame.thumbnail((3200, 3200))
            frame = frame.convert("RGBA" if "A" in frame.getbands() else "RGB")
            frame.save(stream, format="PNG")
            try:
                yield recognize_invoice_fields(stream.getvalue())
            except ValueError:
                continue


def recognize_document(content, extension):
    """Choose one page's fields for the existing one-file, one-invoice workflow."""
    from PIL import Image
    import pymupdf

    try:
        if extension == ".xml":
            return _invoice_xml(_xml(content))
        if extension == ".pdf":
            pages = _pdf_pages(content)
        elif extension == ".ofd":
            pages = _ofd_pages(content)
        elif extension in {".tif", ".tiff"}:
            pages = _tiff_pages(content)
        else:
            return recognize_invoice_fields(content)
        best = None
        with closing(pages):
            for result in pages:
                if best is None or _quality(result) > _quality(best):
                    best = result
                if _quality(best) == 7:
                    break
        if best:
            return best
    except (BadZipFile, ET.ParseError, KeyError, Image.DecompressionBombError, pymupdf.FileDataError) as error:
        raise ValueError("发票文件损坏、格式不符或超过解析限制") from error
    raise ValueError("文件中没有识别到发票文字")
