# 学习文档：`generate_business_diagrams.py`

## 这个文件做什么

它用 Python 自动写出一个 draw.io 流程图文件。它是画图辅助工具，不是运行发票网页所必需的程序。

## 文件开头

- `import xml.etree.ElementTree as ET`：导入 XML 工具，并给它取短名字 `ET`。draw.io 文件内部使用 XML 描述图形。
- `from pathlib import Path`：导入路径工具。
- `OUT = ...`：把生成文件的位置保存起来。`Path(__file__).parent` 表示“当前 Python 文件所在的目录”。
- `ET.Element(...)`：建立最外层的 XML 元素；后面的字典 `{...}` 是一组名称和值的设置。

## `make_page(name, title, nodes, edges, page_id)` 函数

这个函数负责制作一张图页：

1. 用 `ET.SubElement(...)` 创建图页、画布和根节点。
2. 建立标题文字。
3. 用 `for n in nodes:` 逐个处理节点（图里的方框或人物）。
4. 用 `for i, e in enumerate(edges):` 逐条处理连线。`enumerate` 一边数第几条，一边拿到内容。
5. 根据节点类型选择颜色和形状，再把节点和连线的文字、位置、大小放进 XML。

语法提示：`for x in list:` 表示把列表里的每件东西依次取出来；元组像 `(名字, 标题, 节点, 连线, 页面编号)`，用逗号把多个值放在一起；`f"...{color}..."` 可以把变量放进字符串。

## 后面的 `make_page(...)` 调用

文件连续调用这个函数来生成总览、阶段流程和原型流程等多个图页。很长的 `[...]` 是节点清单或连线清单；每个括号代表一个节点或一条线。`#` 后面的文字是注释，不参与运行。

## 文件结尾

- `ET.indent(mxfile, space='  ')`：整理 XML 缩进，让文件更容易阅读。
- `ET.tostring(...)`：把 XML 树转换成文字，并指定 UTF-8 编码。
- `OUT.write_bytes(...)`：把生成的文字写入目标文件。
- `print(OUT)`：在终端显示生成文件路径。

运行此脚本会在它所在目录生成或覆盖 `发票平台业务图.drawio`，运行前确认目标文件是否需要保留。
