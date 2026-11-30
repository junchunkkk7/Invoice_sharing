# 学习文档：templates/database_error.html

MySQL 连接失败时显示这个网页。

- extends base.html：套用共同网页外框。
- block title：设置浏览器标签上的标题。
- block content：网页主要内容放在这里。
- h2、p：标题和说明文字。
- pre：用等宽字显示数据库错误；{{ database_error }} 是 Python 传来的错误内容。
- url_for('consumer.page')：生成返回登录页的链接。

本页只解释问题，不会自动修好 MySQL。出现错误时检查 MySQL 服务、账号、密码和端口。
