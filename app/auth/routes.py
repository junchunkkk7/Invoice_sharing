from flask import Blueprint, render_template, request,redirect,url_for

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
    return render_template("index.html")

@bp.post("/login")
def login():
    name = request.form.get("username")
    password = request.form.get("password")

    sql = "SELECT * FROM login_user WHERE username = %s"
    rows = con_my_sql(sql, (name,))

    if len(rows) > 0:
        if password == rows[0]["password"]:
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
