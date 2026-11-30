# 学习文档：环境安装/wheelhouse/requirements.txt

这是离线 wheelhouse 的完整包版本清单。每行一般是“包名字==版本号”，例如 Flask==3.1.3 表示安装指定版本的 Flask。

安装命令会把它和 wheelhouse 文件夹一起交给 pip。pip 按清单找相应的 .whl 安装包；--no-index 表示不访问网络索引，--find-links 指定本地安装包的位置。

清单中的依赖比 request.txt 多，因为它还包括 OCR 及其依赖。它来自 Windows x64、Python 3.10 环境，不能随意拿到其他系统使用。
