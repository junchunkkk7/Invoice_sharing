from pathlib import Path
import sys


PROJECT_ROOT = Path(__file__).resolve().parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from common.app_loader import load_project_app

create_app = load_project_app().create_app

#调用工厂函数，创建一个 Flask 应用实例 app
app = create_app()

#启动 Flask 开发服务器
if __name__ == "__main__":
    import os

    app.run(
        host=os.environ.get("FLASK_HOST", "127.0.0.1"),
        port=int(os.environ.get("FLASK_PORT", "5000")),
        debug=os.environ.get("FLASK_DEBUG", "0") == "1",
    )
