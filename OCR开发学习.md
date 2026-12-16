# OCR 发票功能：开发与学习指南

这份文档对应当前项目已经写入的代码。它按“用户上传 → Flask OCR → 用户核对 → 保存 MySQL 和图片 → 个人列表 → 主动共享”的实际流程讲解，不只是接口草稿。

## 1. 做完之后，功能怎样工作

```mermaid
sequenceDiagram
    actor U as 用户
    participant V as Vue 页面
    participant F as Flask API
    participant O as RapidOCR
    participant M as MySQL
    participant D as Flask 文件目录

    U->>V: 选择 JPG/PNG 等发票图片
    V->>F: POST /api/invoices/recognize (multipart/form-data)
    F->>O: 识别图片文字并整理常用字段
    O-->>F: 日期、金额、销方等候选值
    F-->>V: JSON 识别结果和 OCR 原始文字
    V-->>U: 显示可编辑的核对表单
    U->>V: 修改并点击“确认保存到个人发票夹”
    V->>F: POST /api/user/invoices (原图 + 最终字段)
    F->>D: 用随机文件名保存原图
    F->>M: 保存 owner_user_id、文件名和确认后的字段
    F-->>V: 返回已保存的发票记录
    V->>F: GET /api/user/invoices
    F->>M: 只查询当前登录用户的记录
    U->>V: 选择一张发票并点击“分享到共享”
    V->>F: POST /api/user/invoices/{id}/share
    F->>M: 将记录引用加入 shared_invoice
    U->>V: 打开“共享发票”页面
    V->>F: GET /api/invoices
```

## 2. 先认识这些词

- **前端**：浏览器里运行的 Vue 页面。它负责选文件、展示 OCR 结果、让人修改字段和显示列表。
- **后端**：Flask 程序。它负责接收文件、调用 OCR、校验字段、操作 MySQL 和读写服务器磁盘。
- **API 接口**：前端请求 Flask 的一个地址。例如 `POST /api/invoices/recognize` 就是“把图片发给 Flask 识别”的接口。
- **POST / GET**：`POST` 通常提交数据或执行操作；`GET` 通常读取列表或文件。
- **FormData / multipart/form-data**：浏览器上传文件时使用的请求格式。文件和普通文本字段可以一起发送。
- **OCR**：把图片上的像素识别成文字。OCR 引擎只负责识别文字；本项目还用少量规则将文字对应到日期、金额、销方等字段。
- **session（登录会话）**：Flask 记住浏览器当前登录用户的方式。后端用 session 里的用户名查 `login_user.id`，而不是相信浏览器传来的用户 ID。
- **MySQL**：保存发票字段和图片文件名等信息。原始图片本体存放在 Flask 服务器的目录中，不是直接塞进数据库。

## 3. 项目文件在哪里

| 文件 | 用途 |
|---|---|
| [__init__.py](__init__.py) | 创建 Flask 应用，设置 `instance` 和发票图片目录。 |
| [invoices/ocr.py](invoices/ocr.py) | 初始化 RapidOCR，并把 OCR 文本映射为发票候选字段。 |
| [invoices/routes.py](invoices/routes.py) | Flask API：识别、个人保存、列表、下载、共享。 |
| [frontend/src/api/invoices.ts](frontend/src/api/invoices.ts) | Vue/TypeScript 使用的 API 客户端。 |
| [frontend/src/views/WorkspaceView.vue](frontend/src/views/WorkspaceView.vue) | Vue 页面入口；将 TypeScript API 暴露给现有工作台脚本。 |
| [frontend/src/legacy/workspace.js](frontend/src/legacy/workspace.js) | 现有工作台交互：文件选择、核对表单、个人列表、选择并共享。 |
| [frontend/src/legacy/shared-invoices.js](frontend/src/legacy/shared-invoices.js) | “共享发票”列表和详情的加载、展示。 |
| [frontend/src/styles/index.css](frontend/src/styles/index.css) | 个人发票表格、共享状态和响应式样式。 |
| [common/database.py](common/database.py) | 项目当前的 MySQL 连接函数。数据库名配置为 `invoice_app`。 |
| [requirements.txt](requirements.txt) | Python 依赖，其中增加了 RapidOCR 和 ONNX Runtime。 |

当前工作台主体中，Vue 页面会把 `workspace.js` 等现有交互脚本作为原始文本插入页面，所以工作台交互代码仍有 JavaScript；API 客户端和 Vue 组件使用 TypeScript。新功能的接口调用已集中放在 TypeScript 文件里，具体结构可看 `frontend/src/api/invoices.ts`。

## 4. 图片和 MySQL 分别保存什么

### 图片目录

Flask 在 [__init__.py](__init__.py) 中显式把实例目录设置为项目目录下的 `instance`，发票图片目录为：

```text
E:\app\instance\invoices\
```

每张图片使用后端生成的随机 ID 作为文件名，例如：

```text
75a20c9e...32位十六进制ID.jpg
```

用户上传时的原文件名另存到 `original_name`。下载时 Flask 用数据库的 `stored_name` 找到真实图片，再把 `original_name` 作为浏览器下载文件名。

目录位置是由 `__init__.py` 计算出来的，不读取 `INVOICE_UPLOAD_FOLDER` 环境变量。这样本地开发时始终保存到项目下的 `instance/invoices`。应用启动时会自动建立这个目录。删除项目目录或图片目录中的文件后，数据库里只剩索引信息，图片就无法下载。

### `user_invoice` 表

这个表保存“个人发票记录”，`owner_user_id` 关联 `login_user.id`。项目数据库中已有该表；后端也有 `CREATE TABLE IF NOT EXISTS`，仅作为表不存在时的初始化兜底。

| 字段 | 含义 |
|---|---|
| `id CHAR(32)` | 后端为每张发票生成的唯一 ID，同时作为图片文件名主体。 |
| `owner_user_id INT` | 所属用户的 `login_user.id`。个人列表和下载都按它限制所有权。 |
| `original_name VARCHAR(255)` | 用户上传时的文件名，仅用于展示和下载命名。 |
| `stored_name VARCHAR(64)` | Flask 生成的磁盘文件名，例如 `随机ID.jpg`。 |
| `mime_type VARCHAR(127)` | 文件类型，例如 `image/jpeg`。 |
| `file_size_bytes BIGINT` | 图片大小，单位为字节。 |
| `invoice_date DATE` | 用户核对后的开票日期。 |
| `amount DECIMAL(12,2)` | 用户核对后的金额。使用 `DECIMAL` 保存金额，避免使用浮点字段存钱数。 |
| `seller VARCHAR(120)` | 销售方。 |
| `buyer VARCHAR(120)` | 购买方；可为空字符串。 |
| `goods VARCHAR(160)` | 货物或服务名称；可为空字符串。 |
| `category VARCHAR(80)` | 用户确认的分类。 |
| `uploaded_at DATETIME` | Flask/MySQL 记录的保存时间。 |

关键索引是 `(owner_user_id, uploaded_at)`，便于按用户查最近上传的发票。外键 `owner_user_id -> login_user.id` 保证用户删除时个人发票记录也可级联删除。

建表 SQL 的设计形式如下。项目数据库已经有 `user_invoice`，不要对现有表重复执行不带 `IF NOT EXISTS` 的创建语句：

```sql
CREATE TABLE user_invoice (
  id CHAR(32) PRIMARY KEY,
  owner_user_id INT NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(64) NOT NULL UNIQUE,
  mime_type VARCHAR(127) NOT NULL,
  file_size_bytes BIGINT NOT NULL,
  invoice_date DATE NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  seller VARCHAR(120) NOT NULL,
  buyer VARCHAR(120) NOT NULL DEFAULT '',
  goods VARCHAR(160) NOT NULL DEFAULT '',
  category VARCHAR(80) NOT NULL,
  uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_invoice_owner_uploaded (owner_user_id, uploaded_at),
  CONSTRAINT fk_user_invoice_owner
    FOREIGN KEY (owner_user_id) REFERENCES login_user(id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

### 现有 `shared_invoice` 表如何参与

用户上传时，记录先进入 `user_invoice`，不会自动公开。用户点击“分享到共享”后，Flask 才把同一发票元信息插入现有 `shared_invoice`。图片不复制：共享表引用相同的 `stored_name`，所以磁盘仍只有一份原图。

共享记录写入后，已登录的其他用户可以通过现有 `GET /api/invoices` 看到共享列表。未共享的个人记录不会出现在这个列表。

## 5. OCR 识别代码怎样工作

依赖在 [requirements.txt](requirements.txt) 中：

```text
rapidocr==3.10.1
onnxruntime==1.23.2
```

RapidOCR 是图片文字识别引擎，ONNX Runtime 用来运行 OCR 模型。项目使用 `onnxruntime==1.23.2`，以匹配现有 Python 3.10 的 `invoice-demo` 环境；该版有 Windows x64、CPython 3.10 安装包（见 [PyPI 发布文件](https://pypi.org/project/onnxruntime/1.23.2/)）。RapidOCR 官方文档：[快速开始](https://rapidai.github.io/RapidOCRDocs/main/quickstart/) 和 [图片输入类型](https://rapidai.github.io/RapidOCRDocs/main/install_usage/rapidocr/image_input/)。

### 完整 OCR 模块：`invoices/ocr.py`

```python
from dataclasses import dataclass
from functools import lru_cache
from io import BytesIO
import re

from PIL import Image
from rapidocr import RapidOCR


@dataclass(frozen=True)
class OCRLine:
    text: str
    score: float
    left: float
    top: float


@lru_cache(maxsize=1)
def _engine():
    # 第一次请求时加载 OCR 模型；同一个 Flask worker 后续重复使用。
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
    # 优先从“价税合计”附近含“小写”的文本行提取金额。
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
        # 这三个样例中，购买方“名称”在左边，销售方“名称”在右边。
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
    if not image_bytes:
        raise ValueError("图片内容为空")

    # Pillow 用于验证图片格式并取得图片长宽；OCR 使用原始字节。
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
```

这里有两个不同层次：

1. `RapidOCR` 读取图片，输出多行文字、每行置信度和文字框位置。
2. `_extract_date`、`_extract_amount` 等规则把这些文字转换成项目表单字段。

所以 OCR 的“文字识别成功”不代表日期、金额等字段一定正确。特别是销方/购方和货物字段，这版代码按样例版式和位置作启发式判断。前端保留了可编辑表单，用户应当核实每个字段。

## 6. API 接口：前端发什么，Flask 回什么

| 方法和地址 | 用途 | 请求/响应 |
|---|---|---|
| `POST /api/invoices/recognize` | OCR 识别，不写入正式发票表。 | `multipart/form-data`，字段 `file`；返回候选字段、原始 OCR 文字和置信度。 |
| `POST /api/user/invoices` | 保存用户核对后的个人发票。 | `multipart/form-data`，包含 `file`、`invoice_date`、`amount`、`seller`、`buyer`、`goods`、`category`；成功为 HTTP 201。 |
| `GET /api/user/invoices` | 当前登录用户的“全部发票”列表。 | 无请求体；返回 `invoices` 数组和每张发票的 `file_url`、`is_shared` 等信息。 |
| `GET /api/user/invoices/{id}/file` | 下载自己的原始发票文件。 | 后端按发票 ID 和当前用户 ID 同时查表。 |
| `POST /api/user/invoices/{id}/share` | 把自己的一张个人发票加入共享空间。 | 无请求体；只有发票所有者可以操作。 |
| `GET /api/invoices` | 读取共享空间内的发票列表。 | 现有共享列表接口；已登录用户可读取共享发票。 |
| `GET /api/invoices/{id}/file` | 预览共享发票的原图。 | 共享列表详情使用的文件接口。 |

例如，OCR 接口返回的大致 JSON 是：

```json
{
  "fields": {
    "invoice_date": "2026-05-05",
    "amount": "295.00",
    "seller": "广州粤色满园餐饮管理有限公司",
    "buyer": "郑立萍（个人）",
    "goods": "餐饮服务*餐费",
    "category": "餐饮费"
  },
  "raw_text": "电子发票……",
  "line_count": 20,
  "average_confidence": 0.91
}
```

接口调用中 `file` 是一个图片文件；`fields` 是普通文本字段。前端在“识别”时先上传原图，收到候选值后展示表单；用户点击确认时，再把同一个浏览器 `File` 对象和修改后的字段一起上传。这样正式保存的是核对后的字段，不会因为第一次 OCR 就先创建一条未经确认的记录。

## 7. TypeScript 前端 API 客户端

完整实现位于 [frontend/src/api/invoices.ts](frontend/src/api/invoices.ts)。下面是请求结构的核心部分：

```ts
export const invoiceApi = {
  async recognize(file: File): Promise<RecognizedInvoice> {
    const body = new FormData()
    body.append('file', file, file.name)
    const response = await fetch('/api/invoices/recognize', {
      method: 'POST',
      body,
      credentials: 'same-origin',
    })
    return readResponse<RecognizedInvoice>(response)
  },

  async save(file: File, fields: InvoiceFields): Promise<{ invoice: UserInvoice }> {
    const body = new FormData()
    body.append('file', file, file.name)
    body.append('invoice_date', fields.invoice_date)
    body.append('amount', fields.amount)
    body.append('seller', fields.seller)
    body.append('buyer', fields.buyer)
    body.append('goods', fields.goods)
    body.append('category', fields.category)
    const response = await fetch('/api/user/invoices', {
      method: 'POST',
      body,
      credentials: 'same-origin',
    })
    return readResponse<{ invoice: UserInvoice }>(response)
  },

  async list(): Promise<{ invoices: UserInvoice[] }> {
    const response = await fetch('/api/user/invoices', {
      method: 'GET',
      credentials: 'same-origin',
    })
    return readResponse<{ invoices: UserInvoice[] }>(response)
  },

  async share(invoiceId: string) {
    const response = await fetch(
      `/api/user/invoices/${encodeURIComponent(invoiceId)}/share`,
      { method: 'POST', credentials: 'same-origin' },
    )
    return readResponse<{ invoice_id: string; is_shared: boolean; already_shared: boolean }>(response)
  },
}
```

`FormData` 自动选择正确的文件上传格式，不要手动给此类请求设置 `Content-Type`：浏览器需要自己在请求头里加入 multipart boundary。`credentials: 'same-origin'` 让浏览器把同源 Flask session cookie 一起带上。

TypeScript 的 `InvoiceFields` 和 `UserInvoice` 是数据形状说明。例如 `amount` 在确认表单里用字符串传输，接口返回列表金额时是数字。`readResponse` 统一解析 Flask JSON，并把 HTTP 错误转换成用户能看到的消息。

## 8. Vue 页面如何使用 TypeScript API

`WorkspaceView.vue` 是 Vue 3 单文件组件。`onMounted` 是 Vue 提供的生命周期钩子，表示页面 DOM 创建后执行。当前工作台交互脚本仍是一个历史 JS 文件，因此入口把 TypeScript API 暂时挂到 `window.invoiceApi`，供原交互脚本调用：

```ts
import { onMounted } from 'vue'
import legacyBehavior from '../legacy/workspace.js?raw'
import extraBehavior from './workspace-extra.js?raw'
import sharedInvoiceBehavior from '../legacy/shared-invoices.js?raw'
import { invoiceApi } from '@/api/invoices'

onMounted(() => {
  const browserWindow = window as Window & {
    __invoiceWorkspaceInitialized?: boolean
    invoiceApi?: typeof invoiceApi
  }
  browserWindow.invoiceApi = invoiceApi
  if (browserWindow.__invoiceWorkspaceInitialized) return
  browserWindow.__invoiceWorkspaceInitialized = true
  const script = document.createElement('script')
  script.textContent = `${legacyBehavior}\n${extraBehavior}\n${sharedInvoiceBehavior}`
  document.body.append(script)
})
```

这是一种衔接现有项目的方式。新 API 类型定义在 TypeScript 中；旧工作台脚本调用 `window.invoiceApi.recognize(...)`、`save(...)`、`list()` 和 `share(...)`。

## 9. 上传、核对、保存的前端逻辑

现有上传弹窗位于 [frontend/src/legacy/workspace.js](frontend/src/legacy/workspace.js) 的 `uploadModal`、`setFiles` 和 `processFile` 函数：

1. 文件选择器接受 JPG、JPEG、PNG、WEBP、BMP；单文件最多 12 MB。
2. `processFile` 保存浏览器的 `File` 对象，并创建本地预览 URL。
3. `invoiceApi.recognize(file)` 上传图片到 OCR 接口。
4. OCR 字段预填表单。页面也显示原始识别文字，便于对照。
5. 用户修改字段后点“确认保存到个人发票夹”。
6. `invoiceApi.save(file, fields)` 再次上传原图和用户最终填写的字段。
7. Flask 成功保存后返回记录，前端把它加入当前列表。

这段流程的关键调用形状如下（实际验证、表单 HTML、错误提示和多文件处理都在 `processFile` 中）：

```js
recognition = await window.invoiceApi.recognize(file)
// 用户在表单中核对和修改后：
const response = await window.invoiceApi.save(file, {
  invoice_date: String(form.get('date') || ''),
  amount: String(form.get('amount') || ''),
  seller,
  buyer: String(form.get('buyer') || '').trim(),
  goods: String(form.get('goods') || '').trim(),
  category: String(form.get('category') || '其他'),
})
```

如果 OCR 接口报错，表单仍允许手动输入字段再保存；这不会把失败的 OCR 文字伪装成成功结果。

## 10. Flask 的关键后端逻辑

Flask 路由在 [invoices/routes.py](invoices/routes.py)。所有个人接口都要求已登录。当前用户 ID 是后端从 session 用户名查出来的：

```python
def _current_user_id():
    rows = _query(
        "SELECT id FROM login_user WHERE username = %s",
        (session["username"],),
    )
    if not rows:
        raise LookupError("当前登录用户不存在")
    return rows[0]["id"]
```

### OCR 接口

`recognize_invoice` 从 `request.files['file']` 读取上传图片，校验扩展名和最大 12 MB，然后调用 `recognize_invoice_fields(image_bytes)` 并把返回字典交给 `jsonify`。它不插入 `user_invoice`。

```python
@bp.post("/api/invoices/recognize")
@_login_required
def recognize_invoice():
    invoice_file = request.files.get("file")
    # 缺少文件、类型错误、空文件和过大文件都会返回 HTTP 错误。
    image_bytes = invoice_file.read(MAX_FILE_SIZE + 1)
    result = recognize_invoice_fields(image_bytes)
    return jsonify(result)
```

### 确认后保存

`save_user_invoice` 不使用浏览器传来的 owner ID，而是调用 `_current_user_id()`。它再次检查图片格式、日期、金额和字段长度，再生成 UUID 文件名。核心顺序是：读取图片字节 → 写入 `instance/invoices` → 向 `user_invoice` 插入元信息。若数据库写入失败，代码删除刚写入的图片文件。

核心 SQL 的列和值对应关系：

```python
_query(
    "INSERT INTO user_invoice "
    "(id, owner_user_id, original_name, stored_name, mime_type, file_size_bytes, "
    "invoice_date, amount, seller, buyer, goods, category) "
    "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)",
    (invoice_id, owner_user_id, original_name, stored_name, mime_type, file_size,
     invoice_date, amount, seller, buyer, goods, category),
)
```

SQL 使用 `%s` 参数化传值，避免把表单内容拼接成 SQL 字符串。图片本体不在 INSERT 中，而是保存在磁盘文件中。

### 全部发票列表和个人下载

列表 SQL 的核心条件是：

```sql
FROM user_invoice
LEFT JOIN shared_invoice ON shared_invoice.id = user_invoice.id
WHERE user_invoice.owner_user_id = %s
ORDER BY user_invoice.uploaded_at DESC, user_invoice.id DESC
```

`LEFT JOIN` 额外算出 `is_shared` 状态；用户的个人发票记录仍从 `user_invoice` 读取。下载接口同时按 `id` 和 `owner_user_id` 查询，再由 Flask `send_from_directory` 发送图片。即使知道其他人的发票 ID，也不能通过个人下载接口读到该文件。

### 分享操作

`POST /api/user/invoices/{id}/share` 先按发票 ID 和当前用户 ID 确认所有权，然后将元信息插入 `shared_invoice`。重复点击不会插入重复记录。共享表使用原来的 `stored_name`，因此共享视图和个人下载指向同一张磁盘图片。

`_query` 还把项目数据库函数返回的查询结果元组转换为列表；空结果尤其会被标准化成 `[]`。真实 MySQL 的 `fetchall()` 可能以空元组返回，这样 Flask 才能把“目前没有共享发票”当成空列表，而不是数据库错误。

## 11. “全部发票”界面现在怎样工作

- 页面保留了项目已有的列表界面：金额/日期、购销方、货物/服务、分类、报销状态、搜索、排序、筛选和分页。
- 页面启动时调用 `GET /api/user/invoices`，不再把浏览器 localStorage 当作个人发票的主要数据来源。加载失败时清空演示种子列表并显示错误，避免把演示样例误当成服务器数据。
- 新上传发票保存成功后立即加入列表；刷新页面会重新从 Flask 加载，所以仍能看到已存入 MySQL 的记录。
- 点列表项可打开详情。详情中“下载原始发票”链接由 Flask 下载接口提供。
- 详情中可以单张“分享到共享”；勾选多张后，列表上方会出现批量共享按钮。
- 共享后，行状态显示“已共享”；打开左侧“共享发票”菜单，前端请求 `GET /api/invoices`，并显示共享列表及原图预览。
- 全部发票工作台的地址是 `/index#all_invoice`。直接打开 `/index` 时，前端会补上 `#all_invoice`；左侧“全部发票”“待报销”“已关联”和品牌标志都会回到这个工作台路由。
- 每个独立页面使用自己的 hash，例如共享发票是 `/index#projectShare`。切换页面会更新地址并保留浏览器历史，因此可以用浏览器“后退”回到刚才的页面；旧地址 `#workspace` 会自动转成 `#all_invoice`。
- 页面路由由 `frontend/src/legacy/workspace.js` 中的 `syncPageFromHash()` 统一读取，`navigateToPage()` 负责导航；切换发票筛选时会先回到工作台，避免在共享页只更新了一个不可见列表。

之前出现过“侧栏计数已更新、右侧却整片空白”的情况。原因是 Vue 模板把“全部发票”列表误放进了带 `hidden` 属性的演示区容器中；浏览器会隐藏该容器的所有后代节点，所以列表数据虽已加载，用户仍看不到内容。现在隐藏容器只包住演示欢迎区、演示横幅和演示统计卡片，实际发票列表所在的 `dashboard-columns` 在容器之外。重新运行 `npm run build` 后，Vue 页面会显示列表。

### 仍然是浏览器本地演示的部分

当前闭环已经将发票原图和确认后的发票字段存入服务器。项目中原先的报销单、报销关联状态、自定义文件夹、回收站和导入历史仍是现有的浏览器端演示功能，并没有单独写入 MySQL。不要把这些状态理解为已经同步到服务器。

## 12. 本机如何启动

在项目根目录 `E:\app` 开两个终端。

### 终端 A：Flask

```powershell
conda activate invoice-demo
python -c "import sys; print(sys.executable)"
python run.py
```

第二行应显示 `E:\miniconda\envs\invoice-demo\python.exe`。如果不是这个路径，先不要运行 `python run.py`，先激活 `invoice-demo`。Flask 使用 `127.0.0.1:5000`。项目 `common/database.py` 中配置了数据库 `invoice_app`；当前本机 MySQL 已连通，`login_user`、`user_invoice`、`shared_invoice` 表可用。

### 终端 B：Vue/Vite 开发服务器

```powershell
cd frontend
npm run dev
```

访问 Vite 在终端显示的地址。`frontend/vite.config.ts` 已将 `/api` 代理到 `http://127.0.0.1:5000`，因此前端和 Flask 在开发时可以通过同源路径调用接口。

如果要重装 Python 依赖：

```powershell
conda activate invoice-demo
python -m pip install -r requirements.txt
```

依赖安装到项目已有的 Conda 环境 `invoice-demo`，不需要另建 Python 环境。首次 OCR 运行时 RapidOCR 会加载模型。

## 13. 实际测试结果

开发完成后进行了以下验证：

1. 激活 Conda 环境 `invoice-demo` 后运行 `python -m unittest discover -s tests -v`：8 个测试全部通过，覆盖三张样例图片 OCR、数据库空结果转换、接口登录要求、保存/列表/下载、不同用户的个人数据隔离、共享读取。
2. `cd frontend; npm run build`：TypeScript 类型检查和 Vite 生产构建通过；产物输出到 `static/vue`。
3. 本机真实 MySQL 临时闭环：实际执行 OCR → 向 `user_invoice` 写入 → 个人列表 → 原图下载 → 分享 → 另一临时用户看见共享列表并预览图片。测试结束删除了两个临时账号、发票行和图片。
4. 分享验证期间发现项目查询函数的空查询结果是空元组而不是列表；已修正 Flask `_query` 对查询结果的标准化，然后真实闭环通过。
5. 本次页面路由修正后重新运行 `cd frontend; npm run build`，TypeScript 类型检查和 Vite 生产构建通过；另用 `node --check frontend/src/legacy/workspace.js` 检查工作台脚本语法。

项目根目录中的三个样例文件实际扩展名是 JPG（不是 PNG）：

| 样例文件 | OCR 核对值 |
|---|---|
| `发票案例1.jpg` | 2026-05-05；295.00 元；广州粤色满园餐饮管理有限公司；郑立萍（个人）；餐饮服务*餐费。 |
| `发票案例2.jpg` | 2025-03-06；5000.00 元；长沙煜盛二手车服务有限公司；夏婷婷（个人）；机动车*二手车销售。 |
| `发票案例3.jpg` | 2026-09-08；1438.60 元；周大福珠宝金行（深圳）有限公司；李莎；珠宝首饰*足金饰品。 |

## 14. 当前范围和识别限制

- 当前 OCR 上传只接受 JPG/JPEG、PNG、WEBP、BMP 图片，单个文件最大 12 MB。虽然原有共享接口可以接收 PDF/OFD，本次个人 OCR 流程还没有实现 PDF/OFD 的页面转图或识别。
- OCR 识别和字段映射是本地实现的第一版，字段来源于文字标签、金额格式和样例版式位置。遇到其他版式、低清晰度、旋转或模糊图片时，字段可能留空或识别错误；提交前请人工核对。
- `average_confidence` 是 OCR 行文字分数的平均值，不等于“这张发票字段正确的概率”。
- OCR 接口只临时处理图片字节；保存接口才把图片写入 `instance/invoices` 并把确认字段写入 MySQL。
- 保存的图片与数据库记录分别位于磁盘和 MySQL。只备份数据库而不备份 `instance/invoices`，无法恢复原图。

