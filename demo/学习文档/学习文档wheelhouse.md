# 学习文档：环境安装/wheelhouse/ 文件夹

这个文件夹放着离线安装用的 Python 工具包。里面的每个 .whl 文件都是一个安装包，不是给人直接打开阅读的代码文件。文件名一般包含工具包名称、版本、Python 版本和系统信息。

- 纯 Python 包常标成 py3-none-any，通常能在不同系统上使用。
- cp310 表示为 CPython 3.10 准备。
- win_amd64 表示 Windows 64 位。
- paddleocr、paddlepaddle、paddlex 等提供 OCR 文字识别功能。
- flask、werkzeug、jinja2 等提供网页程序需要的功能。
- numpy、pandas、opencv 等提供数字、表格和图像处理功能。
- mysql_connector_python 提供 MySQL 数据库连接功能。

完整包清单在本目录的 requirements.txt。安装时让 pip 按该清单找对应 wheel。不要手动重命名或删除 wheel；缺少一个依赖可能导致安装失败。wheelhouse 不包含 OCR 模型文件。
