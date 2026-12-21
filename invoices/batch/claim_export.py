# 报销单导出模块：生成报销项目统计表 Excel，以及带汇总封面和发票清单的打印单 PDF。
from decimal import Decimal, InvalidOperation
from io import BytesIO
import os
from pathlib import Path
from xml.sax.saxutils import escape
from zipfile import ZIP_DEFLATED, ZipFile

from app.invoices.batch.excel import _cell_xml, _column_name, _detail_sheet_xml
from app.invoices.batch.merge import merge_invoices
from app.invoices.batch.naming import _amount_text, _date_text
def _claim_totals(rows):
    """Group claim invoices by category and return (total, category rows)."""
    total = Decimal("0.00")
    groups = {}
    for row in rows:
        try:
            amount = Decimal(str(row.get("amount"))).quantize(Decimal("0.01"))
        except (InvalidOperation, ValueError):
            amount = Decimal("0.00")
        total += amount
        name = str(row.get("category") or "").strip() or "未分类"
        entry = groups.setdefault(name, {"name": name, "count": 0, "amount": Decimal("0.00")})
        entry["count"] += 1
        entry["amount"] += amount
    return total, list(groups.values())


def _claim_date_range(rows):
    dates = sorted(text for text in (_date_text(row) for row in rows) if text)
    if not dates:
        return "—"
    return f"{dates[0]} 至 {dates[-1]}"


def _stats_styles_xml():
    """Cell styles for the claim statistics workbook (indices 0–7)."""
    return (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        '<fonts count="4">'
        '<font><sz val="11"/><name val="Microsoft YaHei"/></font>'
        '<font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Microsoft YaHei"/></font>'
        '<font><b/><sz val="11"/><name val="Microsoft YaHei"/></font>'
        '<font><b/><sz val="14"/><name val="Microsoft YaHei"/></font>'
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
        '<cellXfs count="8">'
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
        '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1">'
        '<alignment vertical="center"/></xf>'
        '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1">'
        '<alignment vertical="center"/></xf>'
        '</cellXfs>'
        '</styleSheet>'
    )


def _pack_workbook(sheets, styles_xml):
    """Pack one or more worksheets into a minimal .xlsx workbook."""
    names = [name for name, _ in sheets]
    content_types = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        '<Default Extension="xml" ContentType="application/xml"/>'
        '<Override PartName="/xl/workbook.xml" '
        'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
        + "".join(
            f'<Override PartName="/xl/worksheets/sheet{i}.xml" '
            'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
            for i in range(1, len(sheets) + 1)
        )
        + '<Override PartName="/xl/styles.xml" '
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
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'
        + "".join(
            f'<sheet name="{escape(name)}" sheetId="{i}" r:id="rId{i}"/>'
            for i, name in enumerate(names, 1)
        )
        + '</sheets></workbook>'
    )
    workbook_rels = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        + "".join(
            f'<Relationship Id="rId{i}" '
            'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" '
            f'Target="worksheets/sheet{i}.xml"/>'
            for i in range(1, len(sheets) + 1)
        )
        + f'<Relationship Id="rId{len(sheets) + 1}" '
        'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" '
        'Target="styles.xml"/>'
        '</Relationships>'
    )
    buffer = BytesIO()
    with ZipFile(buffer, "w", ZIP_DEFLATED) as workbook:
        workbook.writestr("[Content_Types].xml", content_types)
        workbook.writestr("_rels/.rels", root_rels)
        workbook.writestr("xl/workbook.xml", workbook_xml)
        workbook.writestr("xl/_rels/workbook.xml.rels", workbook_rels)
        workbook.writestr("xl/styles.xml", styles_xml)
        for i, (_, sheet_xml) in enumerate(sheets, 1):
            workbook.writestr(f"xl/worksheets/sheet{i}.xml", sheet_xml)
    return buffer.getvalue()


def export_claim_stats(claim, rows):
    """Return an .xlsx workbook with a category statistics sheet and an invoice detail sheet."""
    total, groups = _claim_totals(rows)
    name = str(claim.get("name") or "未命名报销单")
    headers = ["序号", "报销项目", "发票张数", "金额小计(元)", "占比"]
    widths = [8, 24, 12, 16, 12]

    sheet_rows = []
    title = _cell_xml("A1", "报销项目统计表", 6)
    sheet_rows.append(f'<row r="1" ht="30" customHeight="1">{title}</row>')
    sheet_rows.append(f'<row r="2">{_cell_xml("A2", f"报销单：{name}", 7)}</row>')
    sheet_rows.append(f'<row r="3">{_cell_xml("A3", f"开票日期：{_claim_date_range(rows)}", 7)}</row>')
    sheet_rows.append(f'<row r="4">{_cell_xml("A4", f"发票张数：{len(rows)} 张    价税合计：¥{total:.2f}", 7)}</row>')

    header_row = 5
    header_cells = "".join(_cell_xml(f"{_column_name(i)}{header_row}", text, 1)
                           for i, text in enumerate(headers, 1))
    sheet_rows.append(f'<row r="{header_row}" ht="24" customHeight="1">{header_cells}</row>')

    row_index = header_row
    for index, group in enumerate(groups, 1):
        row_index += 1
        pct = (group["amount"] / total * 100) if total else Decimal("0.00")
        values = [index, group["name"], group["count"], float(group["amount"]), f"{pct:.2f}%"]
        styles = [2, 2, 3, 3, 2]
        cells = "".join(_cell_xml(f"{_column_name(column_index)}{row_index}", value, style)
                        for column_index, (value, style) in enumerate(zip(values, styles), 1))
        sheet_rows.append(f'<row r="{row_index}">{cells}</row>')

    row_index += 1
    total_values = ["合计", "", len(rows), float(total), "100.00%"]
    total_styles = [4, 4, 5, 5, 4]
    total_cells = "".join(_cell_xml(f"{_column_name(column_index)}{row_index}", value, style)
                          for column_index, (value, style) in enumerate(zip(total_values, total_styles), 1))
    sheet_rows.append(f'<row r="{row_index}">{total_cells}</row>')

    columns = "".join(f'<col min="{i}" max="{i}" width="{width}" customWidth="1"/>'
                      for i, width in enumerate(widths, 1))
    stats_sheet = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
        f'<dimension ref="A1:E{row_index}"/>'
        '<sheetViews><sheetView workbookViewId="0"/></sheetViews>'
        f'<cols>{columns}</cols>'
        f'<sheetData>{"".join(sheet_rows)}</sheetData>'
        '</worksheet>'
    )
    return _pack_workbook(
        [("报销项目统计表", stats_sheet), ("发票明细", _detail_sheet_xml(rows))],
        _stats_styles_xml(),
    )


def _clip_text(text, font, size, max_width):
    text = str(text or "")
    if font.text_length(text, fontsize=size) <= max_width:
        return text
    while text and font.text_length(text + "…", fontsize=size) > max_width:
        text = text[:-1]
    return (text + "…") if text else ""


def _claim_pdf_font(pymupdf):
    """Prefer a real CJK font file so digits and Latin text keep proportional widths."""
    candidates = []
    if os.name == "nt":
        candidates.append(Path(os.environ.get("WINDIR", r"C:\Windows")) / "Fonts" / "simhei.ttf")
    candidates += [
        Path("/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"),
        Path("/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc"),
        Path("/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc"),
        Path("/usr/share/fonts/truetype/droid/DroidSansFallbackFull.ttf"),
    ]
    for candidate in candidates:
        if candidate.is_file():
            try:
                font = pymupdf.Font(fontfile=str(candidate))
                if font.has_glyph(ord("报")):
                    return font, str(candidate)
            except Exception:
                continue
    return pymupdf.Font(fontname="china-s"), None


def _claim_cover_document(claim, rows):
    """Build cover pages listing the category summary and invoice manifest."""
    import pymupdf

    font, font_file = _claim_pdf_font(pymupdf)
    fontname = "claimfont" if font_file else "china-s"
    total, groups = _claim_totals(rows)
    name = str(claim.get("name") or "未命名报销单")
    page_width, page_height, margin = 595, 842, 48
    content_width = page_width - margin * 2
    doc = pymupdf.open()
    state = {"page": None, "y": 0}

    def write_line(x, y, text, size=10.5, color=(0.12, 0.12, 0.12)):
        state["page"].insert_text((x, y), text, fontname=fontname,
                                  fontfile=font_file, fontsize=size, color=color)

    def new_page(title=False):
        state["page"] = doc.new_page(width=page_width, height=page_height)
        if title:
            write_line(margin, 72, "发票文件打印单", 20, (0.1, 0.1, 0.1))
            write_line(margin, 102, f"报销单：{_clip_text(name, font, 12, content_width)}", 12)
            write_line(margin, 122, f"开票日期：{_claim_date_range(rows)}", 10.5, (0.35, 0.35, 0.35))
            write_line(margin, 140, f"发票数量：{len(rows)} 张    价税合计：{total:.2f} 元",
                       10.5, (0.35, 0.35, 0.35))
            state["y"] = 168
        else:
            write_line(margin, 58, f"发票文件打印单（续）· {_clip_text(name, font, 11, content_width - 150)}", 12)
            state["y"] = 86

    def table_header(cols):
        y = state["y"]
        state["page"].draw_rect(
            pymupdf.Rect(margin, y, margin + content_width, y + 22),
            color=(0.88, 0.88, 0.88), fill=(0.96, 0.96, 0.96), width=0.6,
        )
        x = margin
        for label, width in cols:
            write_line(x + 6, y + 15, label, 9.5)
            x += width
        state["y"] = y + 22

    def table_row(values, cols, fill=None):
        y = state["y"]
        if fill:
            state["page"].draw_rect(
                pymupdf.Rect(margin, y, margin + content_width, y + 22),
                color=None, fill=fill, width=0,
            )
        state["page"].draw_line((margin, y + 22), (margin + content_width, y + 22),
                                color=(0.9, 0.9, 0.9), width=0.5)
        x = margin
        for (_, width), value in zip(cols, values):
            write_line(x + 6, y + 15, _clip_text(value, font, 9.5, width - 12), 9.5)
            x += width
        state["y"] = y + 22

    summary_cols = [("序号", 40), ("报销项目", 190), ("发票张数", 90),
                    ("金额小计(元)", 110), ("占比", content_width - 430)]
    detail_cols = [("序号", 32), ("开票日期", 82), ("销售方", 181), ("报销项目", 100),
                   ("金额(元)", content_width - 32 - 82 - 181 - 100)]

    new_page(title=True)
    write_line(margin, state["y"], "报销项目汇总", 12)
    state["y"] += 12
    table_header(summary_cols)
    for index, group in enumerate(groups, 1):
        if state["y"] > page_height - margin - 150:
            new_page()
            table_header(summary_cols)
        pct = (group["amount"] / total * 100) if total else Decimal("0.00")
        table_row([str(index), group["name"], f"{group['count']} 张",
                   f"{group['amount']:.2f}", f"{pct:.2f}%"], summary_cols)
    table_row(["合计", "", f"{len(rows)} 张", f"{total:.2f}", "100.00%"], summary_cols, fill=(0.98, 0.98, 0.98))

    state["y"] += 18
    if state["y"] > page_height - margin - 160:
        new_page()
    write_line(margin, state["y"], "发票明细", 12)
    state["y"] += 12
    table_header(detail_cols)
    for index, row in enumerate(rows, 1):
        if state["y"] > page_height - margin - 24:
            new_page()
            table_header(detail_cols)
        table_row([str(index), _date_text(row), row.get("seller") or "",
                   row.get("category") or "未分类", _amount_text(row)], detail_cols)

    total_pages = doc.page_count
    for page_index, page in enumerate(doc, 1):
        page.insert_text((page_width / 2 - 36, page_height - 28),
                         f"第 {page_index} 页 / 共 {total_pages} 页",
                         fontname=fontname, fontfile=font_file,
                         fontsize=9, color=(0.55, 0.55, 0.55))
    return doc


def merge_claim_print(claim, rows, upload_folder):
    """Prepend a printable cover (summary + invoice list) to the merged invoices PDF."""
    try:
        import pymupdf
    except ImportError as error:
        raise RuntimeError("服务器缺少 PDF 合并组件，请安装 requirements.txt 中的 PyMuPDF") from error
    invoices_pdf = merge_invoices(rows, upload_folder)
    cover = _claim_cover_document(claim, rows)
    try:
        with pymupdf.open(stream=invoices_pdf, filetype="pdf") as merged:
            cover.insert_pdf(merged)
        try:
            cover.subset_fonts()
        except Exception:
            pass
        return cover.tobytes(garbage=3, deflate=True)
    finally:
        cover.close()
