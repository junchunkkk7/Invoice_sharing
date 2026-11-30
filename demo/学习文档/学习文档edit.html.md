# 学习文档：templates/edit.html

这是单张发票的校对页面，显示图片并让人补写发票信息。

- extends base.html：使用共同外框。
- block title、block content：分别填入网页标题和主体。
- url_for('uploaded_image', filename=invoice.image_name)：让 Flask 生成图片地址。
- img：显示图片；alt 是图片看不到时的文字说明。
- form method="post"：把修改内容送回 Python 保存。
- input type="date"：日期框；type="number"：数字框；type="text"：文字框。
- name="invoice_date" 等字段名是 Python 读取输入的钥匙，必须与 app.py 一致。
- value="{{ invoice.seller or '' }}"：先显示旧值；没有旧值就显示空文字。
- if invoice.ocr_text：有 OCR 原文就显示，否则显示手动补录说明。
- details 和 summary：建立可展开的小区域。
- button 提交保存；a 返回或取消。

class 名字供 CSS 找到网页元素。改布局看本文件，改颜色看 static/style.css，改保存动作看 app.py。
