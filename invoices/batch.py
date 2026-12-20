"""Personal invoice batch tools: Excel export, PDF merging and batch renaming."""

from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from io import BytesIO
from pathlib import Path
import re
from xml.sax.saxutils import escape
from zipfile import ZIP_DEFLATED, ZipFile

RENAME_TEMPLATES = {
    "date_seller_amount": "日期_销售方_金额",
    "seller_date_amount": "销售方_日期_金额",
    "number_seller": "发票号码_销售方",
    "category_date_amount": "分类_日期_金额",
}
_ILLEGAL_FILENAME_CHARS = re.compile(r'[\\/:*?"<>|\x00-\x1f]')
_IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}


def _date_text(row):
    value = row.get("invoice_date")
    if isinstance(value, (date, datetime)):
        return value.strftime("%Y-%m-%d")
    return str(value or "")


def _amount_text(row):
    try:
        return f"{Decimal(str(row.get('amount'))):.2f}"
    except (InvalidOperation, ValueError):
        return "0.00"


def _safe_part(value):
    text = _ILLEGAL_FILENAME_CHARS.sub("_", str(value or "")).strip(" .")
    return text or "未命名"


def renamed_names(rows, template):
    """Build new original_name values for the selected rows, keeping file extensions."""
    if template not in RENAME_TEMPLATES:
        raise ValueError("请选择有效的重命名格式")
    used = {}
    result = []
    for row in rows:
        date_text = _date_text(row)
        seller = row.get("seller") or "未知销售方"
        amount = _amount_text(row)
        category = row.get("category") or "其他"
        number = (row.get("invoice_number") or "").strip()
        if template == "date_seller_amount":
            parts = [date_text, seller, amount]
        elif template == "seller_date_amount":
            parts = [seller, date_text, amount]
        elif template == "number_seller":
            parts = [number, seller] if number else [date_text, seller, amount]
        else:
            parts = [category, date_text, amount]
        base = "_".join(_safe_part(part) for part in parts)[:120].strip(" ._") or "发票"
        suffix = Path(str(row.get("original_name") or "")).suffix
        if not suffix:
            suffix = Path(str(row.get("stored_name") or "")).suffix
        suffix = _ILLEGAL_FILENAME_CHARS.sub("", suffix)[:10]
        key = (base + suffix).lower()
        used[key] = used.get(key, 0) + 1
        name = f"{base}{suffix}" if used[key] == 1 else f"{base}_{used[key]}{suffix}"
        result.append({"id": row["id"], "name": name})
    return result


def _column_name(index):
    name = ""
    while index:
        index, remainder = divmod(index - 1, 26)
        name = chr(65 + remainder) + name
    return name


def _cell_xml(ref, value, style):
    if value is None or value == "":
        return f'<c r="{ref}" s="{style}"/>'
    if isinstance(value, (int, float, Decimal)) and not isinstance(value, bool):
        return f'<c r="{ref}" s="{style}"><v>{value}</v></c>'
    return f'<c r="{ref}" s="{style}" t="inlineStr"><is><t xml:space="preserve">{escape(str(value))}</t></is></c>'


def _number_or_text(value):
    if value in (None, ""):
        return ""
    try:
        return float(Decimal(str(value)))
    except (InvalidOperation, ValueError):
        return str(value)


def export_excel(rows):
    """Return a minimal OpenXML .xlsx workbook with invoice details and a total row."""
    headers = ["序号", "开票日期", "发票号码", "发票类型", "销售方", "购买方", "货物/服务",
               "分类", "价税合计(元)", "不含税金额(元)", "税额(元)", "文件名称"]
    widths = [6, 12, 24, 10, 26, 26, 26, 12, 14, 14, 12, 32]

    sheet_rows = []
    header_cells = "".join(_cell_xml(f"{_column_name(i)}1", text, 1) for i, text in enumerate(headers, 1))
    sheet_rows.append(f'<row r="1" ht="24" customHeight="1">{header_cells}</row>')

    total = Decimal("0.00")
    for row_index, row in enumerate(rows, start=2):
        try:
            amount = Decimal(str(row.get("amount"))).quantize(Decimal("0.01"))
        except (InvalidOperation, ValueError):
            amount = Decimal("0.00")
        total += amount
        values = [
            row_index - 1, _date_text(row), row.get("invoice_number") or "", row.get("invoice_type") or "",
            row.get("seller") or "", row.get("buyer") or "", row.get("goods") or "",
            row.get("category") or "", float(amount),
            _number_or_text(row.get("pre_tax_amount")), _number_or_text(row.get("tax_amount")),
            row.get("original_name") or "",
        ]
        cells = []
        for column_index, value in enumerate(values, 1):
            style = 3 if column_index in (9, 10, 11) else 2
            cells.append(_cell_xml(f"{_column_name(column_index)}{row_index}", value, style))
        sheet_rows.append(f'<row r="{row_index}">{"".join(cells)}</row>')

    total_row = len(rows) + 2
    total_values = ["合计", "", "", "", "", "", "", "", float(total), "", "", f"共 {len(rows)} 张"]
    total_cells = []
    for column_index, value in enumerate(total_values, 1):
        style = 5 if column_index == 9 else 4
        total_cells.append(_cell_xml(f"{_column_name(column_index)}{total_row}", value, style))
    sheet_rows.append(f'<row r="{total_row}">{"".join(total_cells)}</row>')

    columns = "".join(f'<col min="{i}" max="{i}" width="{width}" customWidth="1"/>'
                      for i, width in enumerate(widths, 1))
    last_cell = f"{_column_name(len(headers))}{total_row}"
    sheet_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        f'<dimension ref="A1:{last_cell}"/>'
        '<sheetViews><sheetView workbookViewId="0">'
        '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>'
        '</sheetView></sheetViews>'
        '<sheetFormatPr defaultRowHeight="18"/>'
        f'<cols>{columns}</cols>'
        f'<sheetData>{"".join(sheet_rows)}</sheetData>'
        '</worksheet>'
    )
    content_types = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>'
        '<Override PartName="/xl/workbook.xml" '
        'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
        '<Override PartName="/xl/worksheets/sheet1.xml" '
        'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
        '<Override PartName="/xl/styles.xml" '
        'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
        '</Types>'
    )
    root_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" '
        'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" '
        'Target="xl/workbook.xml"/>'
        '</Relationships>'
    )
    workbook_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
        '<sheets><sheet name="发票明细" sheetId="1" r:id="rId1"/></sheets>'
        '</workbook>'
    )
    workbook_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" '
        'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" '
        'Target="worksheets/sheet1.xml"/>'
        '<Relationship Id="rId2" '
        'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" '
        'Target="styles.xml"/>'
        '</Relationships>'
    )
    styles_xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        '<fonts count="3">'
        '<font><sz val="11"/><name val="Microsoft YaHei"/></font>'
        '<font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Microsoft YaHei"/></font>'
        '<font><b/><sz val="11"/><name val="Microsoft YaHei"/></font>'
        '</fonts>'
        '<fills count="3">'
        '<fill><patternFill patternType="none"/></fill>'
        '<fill><patternFill patternType="gray125"/></fill>'
        '<fill><patternFill patternType="solid"><fgColor rgb="FFDB6800"/>'
        '<bgColor indexed="64"/></patternFill></fill>'
        '</fills>'
        '<borders count="2">'
        '<border><left/><right/><top/><bottom/><diagonal/></border>'
        '<border><left style="thin"><color rgb="FFD9D9D9"/></left>'
        '<right style="thin"><color rgb="FFD9D9D9"/></right>'
        '<top style="thin"><color rgb="FFD9D9D9"/></top>'
        '<bottom style="thin"><color rgb="FFD9D9D9"/></bottom><diagonal/></border>'
        '</borders>'
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
        '<cellXfs count="6">'
        '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
        '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" '
        'applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>'
        '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1">'
        '<alignment vertical="center" wrapText="1"/></xf>'
        '<xf numFmtId="4" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" '
        'applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'
        '<xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" '
        'applyAlignment="1"><alignment vertical="center"/></xf>'
        '<xf numFmtId="4" fontId="2" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" '
        'applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'
        '</cellXfs>'
        '</styleSheet>'
    )

    buffer = BytesIO()
    with ZipFile(buffer, "w", ZIP_DEFLATED) as workbook:
        workbook.writestr("[Content_Types].xml", content_types)
        workbook.writestr("_rels/.rels", root_rels)
        workbook.writestr("xl/workbook.xml", workbook_xml)
        workbook.writestr("xl/_rels/workbook.xml.rels", workbook_rels)
        workbook.writestr("xl/styles.xml", styles_xml)
        workbook.writestr("xl/worksheets/sheet1.xml", sheet_xml)
    return buffer.getvalue()


def merge_invoices(rows, upload_folder):
    """Merge selected invoice images and PDFs into one PDF, one file per page group."""
    try:
        import pymupdf
    except ImportError as error:
        raise RuntimeError("服务器缺少 PDF 合并组件，请安装 requirements.txt 中的 PyMuPDF") from error
    from PIL import Image

    root = Path(upload_folder).resolve()
    merged = pymupdf.open()
    try:
        for row in rows:
            display_name = row.get("original_name") or "发票"
            stored_name = row.get("stored_name")
            if not stored_name:
                raise FileNotFoundError(display_name)
            path = (root / stored_name).resolve()
            if path.parent != root or not path.is_file():
                raise FileNotFoundError(display_name)
            suffix = path.suffix.lower()
            if suffix == ".pdf":
                try:
                    with pymupdf.open(path) as document:
                        if document.needs_pass:
                            raise ValueError(f"“{display_name}”已加密，无法合并")
                        merged.insert_pdf(document)
                except ValueError:
                    raise
                except Exception as error:
                    raise ValueError(f"无法读取“{display_name}”") from error
            elif suffix in _IMAGE_SUFFIXES:
                try:
                    with Image.open(path) as image:
                        image.load()
                        if image.mode in ("RGBA", "LA") or (image.mode == "P" and "transparency" in image.info):
                            rgba = image.convert("RGBA")
                            background = Image.new("RGB", rgba.size, "white")
                            background.paste(rgba, mask=rgba.split()[-1])
                            image = background
                        elif image.mode != "RGB":
                            image = image.convert("RGB")
                        width, height = image.size
                        stream = BytesIO()
                        image.save(stream, format="JPEG", quality=92)
                except Exception as error:
                    raise ValueError(f"无法读取“{display_name}”") from error
                page_width = width * 72 / 150
                page_height = height * 72 / 150
                margin = 12
                page = merged.new_page(width=page_width + margin * 2, height=page_height + margin * 2)
                page.insert_image(
                    pymupdf.Rect(margin, margin, margin + page_width, margin + page_height),
                    stream=stream.getvalue(),
                )
            else:
                suffix_label = suffix.lstrip(".").upper() or "未知"
                raise ValueError(f"“{display_name}”为 {suffix_label} 格式，暂不支持合并")
        if merged.page_count == 0:
            raise ValueError("所选发票没有可合并的页面")
        return merged.tobytes(garbage=3, deflate=True)
    finally:
        merged.close()