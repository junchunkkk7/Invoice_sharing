from flask import Blueprint, render_template, request, redirect, url_for, session

import re

from app.common.database import con_my_sql


bp = Blueprint("auth", __name__)


@bp.get("/")
def index_login():
    return render_template("login.html")


@bp.get("/register")
def index_register():
    return render_template("register.html")


@bp.get("/index")
def index():
    # 模板里通过 session 读取当前登录用户（见 templates/index.html 顶栏）
    return render_template("index.html")


@bp.get("/logout")
def logout():
    """退出登录：清空会话中的登录信息，回到登录页。"""
    session.clear()
    return redirect(url_for("auth.index_login"))


@bp.post("/login")
def login():
    name = (request.form.get("username") or "").strip()
    password = request.form.get("password") or ""

    # 前端已做必填校验，这里再兜底一次，避免直接构造请求绕过页面
    if not name or not password:
        return render_template("login.html", error="请输入用户名和密码", username=name), 400

    sql = "SELECT * FROM login_user WHERE username = %s"
    rows = con_my_sql(sql, (name,))

    if len(rows) > 0:
        if password == rows[0]["password"]:
            # 登录成功后写入会话，index.html 据此显示当前用户与“退出”入口
            session["username"] = rows[0]["username"]
            session["user_id"] = rows[0].get("id")
            return redirect(url_for("auth.index"))  # url_for 指向视图函数名
        return render_template("login.html", error="密码错误，请重新输入", username=name), 401
    return render_template("login.html", error="用户不存在，请检查用户名", username=name), 401


@bp.post("/register")
def register():
    name = (request.form.get("username") or "").strip()
    password = request.form.get("password") or ""
    password2 = request.form.get("password2") or ""

    # 服务端兜底校验，规则与前端 app/static/js/auth.js 保持一致
    if not name or not password:
        return render_template("register.html", error="请填写用户名和密码", username=name), 400
    if len(name) < 3 or len(name) > 20:
        return render_template("register.html", error="用户名需为 3~20 位字符", username=name), 400
    if len(password) < 8 or len(password) > 20:
        return render_template("register.html", error="密码需为 8~20 位字符", username=name), 400
    if not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
        return render_template("register.html", error="密码需同时包含字母和数字", username=name), 400
    if password != password2:
        return render_template("register.html", error="两次输入的密码不一致", username=name), 400

    sql = "SELECT * FROM login_user WHERE username = %s"
    rows = con_my_sql(sql, (name,))

    if rows:
        return render_template("register.html", error="用户名已存在，请更换一个", username=name), 409

    sql = "INSERT INTO login_user (username, password) VALUES (%s, %s)"
    con_my_sql(sql, (name, password))

    # 注册成功后回到登录页，并带上成功提示（登录页会读取 registered 参数）
    return redirect(url_for("auth.index_login", registered=1))
