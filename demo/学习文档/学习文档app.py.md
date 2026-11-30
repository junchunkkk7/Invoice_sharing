# 学习文档：`app.py`

## 这个文件做什么

`app.py` 是 Demo 的主程序。网页发来的请求会交给这里处理；它会连接 MySQL、收发图片、整理发票资料，再选择一个 HTML 页面交给浏览器。

## 先认识几种写法

- `import`：请 Python 准备一个工具。比如 `import os` 是准备读取环境设置的工具。
- `from A import B`：从工具箱 A 里只拿出工具 B。
- `name = value`：把右边的东西放进一个有名字的盒子。
- `def name(...):`：定义一个函数，也就是一组以后可以执行的步骤。
- 冒号 `:` 后面缩进的代码属于这一段。缩进通常是 4 个空格。
- `if`：如果条件成立，就执行下面缩进的代码；`else` 是否则。
- `return`：把结果交还给调用这个函数的地方。
- `try / except / finally`：尝试做一件事；出错时处理错误；无论成功失败都要做的收尾写在 `finally`。
- `@app.get(...)` 和 `@app.post(...)`：告诉 Flask，哪个网址和请求方式要由下面的函数负责。
- `f"...{变量}..."`：字符串里可以插入变量的值。

## 文件开头：导入工具与准备设置

开头导入了 Python 自带的路径、日期、正则表达式、随机编号工具，以及 Flask、Pillow、MySQL Connector 等外部包。

随后定义的常量：

- `BASE_DIR`：当前 `app.py` 所在的文件夹。
- `UPLOAD_DIR`：图片保存到哪里，也就是 `uploads/`。
- `DB_NAME`、`MYSQL_USER_DEFAULT`、`MYSQL_PASSWORD_DEFAULT`：数据库名称和默认连接资料。实际密码优先从环境变量取得。
- `ALLOWED_EXTENSIONS`：允许上传的图片后缀。
- `MAX_UPLOAD_BYTES`：最大上传大小，`12 * 1024 * 1024` 是 12 MiB 左右的字节数。
- `app = Flask(__name__)`：创建 Flask 应用。
- `app.config[...]`：设置应用选项，例如网页会话密钥和上传大小限制。

大写名字通常表示“程序设置”，提醒读者不要在函数里随手改它。

## 数据库函数

### `get_db()`

读取 `MYSQL_HOST`、`MYSQL_PORT`、`MYSQL_USER`、`MYSQL_PASSWORD` 等环境变量，连接 MySQL 并把连接交还给调用者。

语法提示：`os.environ.get("名字", 默认值)` 表示先找电脑环境里的设置，找不到才使用默认值。

### `initialize_db() -> None`

连接 MySQL 服务器，若数据库不存在就创建它；然后创建 `demo` 发票表（如果表还不存在）。`-> None` 是类型提示，意思是这个函数主要做事情，不特别返回一个结果。

SQL 放在三引号 `"""..."""` 里，方便写多行文字。`cursor.execute(...)` 把 SQL 交给数据库执行；`connection.commit()` 保存修改；`close()` 关闭游标或连接。

## 数据库和 OCR 的状态

`_ocr_engine`、`_ocr_error`、`_database_error` 是模块级状态盒子，记录 OCR 工具是否准备好、上一次错误是什么、数据库连接是否失败。

### `ensure_database()`

调用 `initialize_db()`。成功时清空数据库错误并返回 `True`；遇到 MySQL 的 `Error` 时记下错误并返回 `False`。

### `check_database()`

`@app.before_request` 表示每次网页请求开始前都先运行它。数据库不可用时，它会根据访问的网址决定显示数据库错误页，或返回 JSON 错误信息。

### `get_ocr_engine()`

第一次需要 OCR 时才尝试导入 `PaddleOCR` 并建立 OCR 引擎，之后重复使用已建立的引擎。`except Exception as exc` 会捕捉错误并保存说明，避免 OCR 故障让整个程序直接停止。

### `extract_text(image_path: Path) -> tuple[str, str | None]`

让 OCR 读取图片，并整理出识别文字和可能的错误说明。`Path` 表示路径对象；`tuple[str, str | None]` 是两个结果组成的一对，第二个结果可以是文字，也可以是 `None`（没有内容）。

## 从 OCR 文字里找资料

这些函数用字符串处理和正则表达式，从识别文字中猜测发票字段。正则表达式写在 `re` 工具中，`re.search(...)` 表示在文字里寻找符合样子的内容。

- `parse_invoice_date(text)`：寻找日期，整理成程序能保存的格式。
- `parse_invoice_amount(text)`：寻找金额数字，并转成数字结果。
- `parse_invoice_names(text)`：寻找销售方、发票名称等文字，返回两个结果。
- `allowed_file(filename)`：检查文件名最后的后缀是否在允许清单中。`rsplit(".", 1)` 从最后一个点拆分文件名。
- `six_month_cutoff()`：计算六个月前的日期，供首页日期筛选使用。`relativedelta` 用来按“月”计算日期。

## 网页地址对应的函数

### `index()`：首页 `GET /`

`@app.get("/")` 表示浏览器用 GET 方法访问首页时执行它。函数读取筛选条件、查询发票列表和数量，再用 `render_template("index.html", ...)` 把资料交给首页 HTML。

### `upload()`：上传 `POST /upload`

`@app.post("/upload")` 处理上传表单。它会检查文件是否存在、文件名和格式是否允许，生成安全文件名，把图片存入 `uploads/`，尝试 OCR，再将可识别的资料写入 MySQL。`redirect(...)` 会让浏览器跳转到另一个页面；`flash(...)` 会准备一条短提示。

### `uploaded_image(filename)`：显示已上传图片

`@app.get("/uploads/<path:filename>")` 中尖括号表示网址的一部分是变量。函数从 `uploads/` 安全地取出图片并返回浏览器。

### `edit_invoice(invoice_id)`：查看或保存修改

`@app.route(..., methods=["GET", "POST"])` 表示同一个网址可以处理两种请求：GET 通常用来打开编辑页面，POST 通常用来提交修改。`invoice_id: int` 是类型提示，表示发票编号应该是整数。函数先找记录；提交时检查输入，再更新数据库。

### `delete_invoice(invoice_id)`：删除发票

只接受 POST 请求。它先查出记录，再删除数据库资料和对应图片。删除动作不可轻易恢复，阅读或修改这部分时要特别小心。

### `too_large(_error)`：处理太大的上传

`@app.errorhandler(413)` 表示捕捉 HTTP 413 错误（上传超过大小限制），并显示友好的提示。

## 文件最后：直接运行时怎么办

```python
if __name__ == "__main__":
    app.run(debug=True)
```

`if` 检查条件；`__name__ == "__main__"` 表示“这个文件是被直接启动的”，而不是被别的文件导入。`app.run(...)` 启动本机网页服务；`debug=True` 方便开发时查看错误，不适合正式公开部署。

## 阅读小建议

第一次看时按这个顺序找：常量设置 → `get_db` / `initialize_db` → `index` → `upload` → `edit_invoice`。先理解每个函数的目标，再看里面每一行如何完成目标。
