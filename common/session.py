"""双身份会话接口：普通用户与管理员各用一份独立的签名 Cookie。

Flask 默认把所有登录态都写进同一个 ``session`` Cookie，而 Cookie 是浏览器按域名共享的：
同一浏览器同时打开用户工作台（``/index/*``）和管理后台（``/admin``）时，后登录的一方会
把另一方的会话清掉，刷新另一页就会被踢回登录页或跳到另一个界面。

这里按请求路径选择不同的 Cookie 名：
- ``/admin``、``/admin/*``、``/api/admin``、``/api/admin/*`` 使用 ``admin_session``；
- 其余路径使用 Flask 默认的 ``session``（普通用户）。
两份 Cookie 都可以独立写入、独立清除，因此同一浏览器可以同时保持两个登录态。
"""

from __future__ import annotations

import posixpath

from flask import has_request_context, request
from flask.sessions import SecureCookieSessionInterface


# 管理员会话 Cookie 名；普通用户继续使用 Flask 默认的 SESSION_COOKIE_NAME（session）
ADMIN_SESSION_COOKIE_NAME = "admin_session"


def is_admin_path(path: str) -> bool:
    """判断请求路径是否属于管理后台页面或管理员接口。"""
    # 先归一化路径，避免 ``/admin/../api/user/...`` 这类写法绕过路径判断
    normalized = posixpath.normpath(path or "/")
    return (
        normalized == "/admin"
        or normalized.startswith("/admin/")
        or normalized == "/api/admin"
        or normalized.startswith("/api/admin/")
    )


class DualIdentitySessionInterface(SecureCookieSessionInterface):
    """按请求路径切换 Cookie 名的会话接口，其余签名、过期与安全选项沿用 Flask 默认。"""

    def get_cookie_name(self, app) -> str:  # type: ignore[override]
        # open_session / save_session 都在请求上下文中执行；理论上不会走到无上下文分支，
        # 这里的兜底只是保证在测试或扩展直接调用时仍返回普通用户 Cookie 名。
        if has_request_context() and is_admin_path(request.path):
            return app.config.get("ADMIN_SESSION_COOKIE_NAME", ADMIN_SESSION_COOKIE_NAME)
        return app.config.get("SESSION_COOKIE_NAME", "session")