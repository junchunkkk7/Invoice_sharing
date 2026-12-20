from pathlib import Path

from flask import Blueprint, redirect, request, send_file, session, url_for

from app.common.database import con_my_sql


bp = Blueprint("auth", __name__)


def vue_entry(path=""):
    """Serve the Vue build, or send local Flask requests to the Vite dev server."""
    entry = Path(__file__).resolve().parent.parent / "static" / "vue" / "index.html"
    if entry.is_file():
        return send_file(entry)
    return redirect(f"http://localhost:5173/{path}")


@bp.get("/")
def index_login():
    return vue_entry()


@bp.get("/register")
def index_register():
    return vue_entry("register")

# 工作台子页面：每个页面对应一条独立路径 /index/<page>。
WORKSPACE_PAGES = {
    "all_invoice",
    "reimburse",
    "projectshare",
    "verify",
    "mail",
    "trash",
    "imports",
    "personal",
    "home",
}


@bp.get("/index")
@bp.get("/index/<page>")
def index(page=None):
    if page is not None:
        if page.lower() == "all_invoice":
            return redirect(url_for("auth.index"))
        if page.lower() not in WORKSPACE_PAGES:
            return redirect(url_for("auth.index"))
    return vue_entry("index" + (f"/{page}" if page else ""))

@bp.post("/login")
def login():
    name = request.form.get("username")
    password = request.form.get("password")

    sql = "SELECT * FROM login_user WHERE username = %s"
    rows = con_my_sql(sql, (name,))

    if len(rows) > 0:
        if password == rows[0]["password"]:
            session.clear()
            session["username"] = rows[0]["username"]
            return redirect(url_for("auth.index")) #url_for指得是函数名
        return '密码错误 <a href="/">返回登录</a>'
    return '用户不存在 <a href="/">返回登录</a>'


@bp.post("/register")
def register():
    name = request.form.get("username")
    password = request.form.get("password")
    password2 = request.form.get("password2")
    if password != password2 :
        return '两次密码输入不一致 <a href="/register">返回注册</a>' 
    sql = "SELECT * FROM login_user WHERE username = %s"
    rows = con_my_sql(sql, (name,))

    if rows:
        return '用户已经存在 <a href="/">返回登录</a>'

    sql = "INSERT INTO login_user (username, password) VALUES (%s, %s)"
    con_my_sql(sql, (name, password))
    return '注册成功 <a href="/">返回登录</a>'
