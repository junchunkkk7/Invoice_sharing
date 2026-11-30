# 学习文档：templates/base.html

这是主要网页共用的外框，像书的封面和页眉。首页和编辑页通过 Jinja 的 extends 使用它。

- <!doctype html>：告诉浏览器使用现代网页规则。
- <html lang="zh-CN">：说明网页主要使用简体中文。
- meta charset="utf-8"：使用可以显示中文的编码。
- meta viewport：让手机也能按屏幕宽度显示网页。
- title：浏览器标签上的网页名字。
- link：加载 CSS 外观文件。url_for('static', filename='style.css') 请 Flask 找到 CSS 地址。
- header、main、footer：网页顶部、主要内容和底部。
- class="topbar"：给元素取一个名字，让 style.css 能找到它并设置外观。
- a href：创建链接；url_for('index') 让 Flask 生成首页地址。
- {% block title %} 和 {% block content %}：给子网页留下可替换的空位置。
- {% if %}、{% else %}、{% endif %}：按条件显示登录信息或演示提示。
- {% with %}：临时给数据取名字；{% for %} 会逐条显示提示消息。
- {{ ... }}：把 Python 传来的资料显示在网页上。

尖括号标签构成 HTML。改共同标题、导航和页脚看这里；改颜色和间距看 static/style.css。
