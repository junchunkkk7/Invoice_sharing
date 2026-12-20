"""把项目根目录加载为名为 ``app`` 的 Python 包。

解压后的目录名通常带有 ``-main``，不能直接作为 Python 包名；而项目里又保留了
一个早期的 ``app/`` 演示目录。若直接 ``import app``，Python 会误加载那个旧目录。
这里显式按文件路径注册项目根目录为 ``app``，让 ``python run.py``、管理命令和测试
始终加载同一套当前代码。
"""

from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
import sys


PROJECT_ROOT = Path(__file__).resolve().parents[1]


def load_project_app():
    """加载并返回项目根目录对应的 ``app`` 包。"""

    entry = PROJECT_ROOT / "__init__.py"
    existing = sys.modules.get("app")
    existing_file = Path(getattr(existing, "__file__", "") or "").resolve()
    if existing is not None and existing_file == entry:
        return existing

    # 清除可能已加载的旧 ``app/`` 目录及其子模块，避免新旧代码混用。
    for name in list(sys.modules):
        if name == "app" or name.startswith("app."):
            sys.modules.pop(name, None)

    spec = spec_from_file_location(
        "app",
        entry,
        submodule_search_locations=[str(PROJECT_ROOT)],
    )
    if spec is None or spec.loader is None:
        raise ImportError(f"无法加载项目入口：{entry}")

    module = module_from_spec(spec)
    sys.modules["app"] = module
    try:
        spec.loader.exec_module(module)
    except Exception:
        sys.modules.pop("app", None)
        raise
    return module
