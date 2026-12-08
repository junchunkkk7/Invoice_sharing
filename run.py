from pathlib import Path
import sys

# 允许在 app 目录中直接执行 `python run.py`。
if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import create_app

#调用工厂函数，创建一个 Flask 应用实例 app
app = create_app()

#启动 Flask 开发服务器
if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
