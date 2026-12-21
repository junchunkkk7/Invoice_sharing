# PDF 合并模块：把选中的 PDF 和图片发票按顺序合并为一个多页 PDF 文件。
from io import BytesIO
from pathlib import Path

_IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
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
