# 学习文档：templates/index.html

这是发票列表首页模板，负责把 Python 交来的发票清单变成网页。

## 页面各块

1. extends base.html：套用共同网页外框。
2. block title：设置浏览器标签页名字。
3. hero：显示首页介绍和总发票数。{{ total }} 是 Flask 传来的数量。
4. search-form：搜索表单。method="get" 把条件放进网址；name="q" 是搜索词的字段名。
5. 排序和期限下拉框：select 是下拉菜单，option 是选项；onchange="this.form.submit()" 表示选项变化时自动提交。
6. if invoices：有发票时显示卡片，没有时显示空状态说明。
7. for invoice in invoices：对清单中的每张发票重复画卡片。
8. invoice.amount、invoice.seller 等是 Python 传来的字段。
9. 删除按钮在 POST 表单里；confirm(...) 会先弹出确认问题。
10. 上传表单使用 enctype="multipart/form-data"，这是发送文件所需的格式。
11. 最后的 script：选择图片后自动提交上传表单。

## 常见语法

- section、div：把网页内容分组。
- h1、h2、p：标题和段落。
- form：表单；action 是交给哪个网址，method 是发送方式。
- input：输入框或文件选择器；name 要与 Python 读取的名字一致。
- a：链接；button：按钮；img：图片。
- {{ url_for('edit_invoice', invoice_id=invoice.id) }}：请 Flask 生成编辑链接。
- {{ value or '提示' }}：有 value 就显示它，否则显示提示。
- |format(...)：按格式显示数字，例如金额保留两位小数。
- {% if %} 条件显示；{% for %} 重复显示清单内容。

改按钮和网页文字看这里；搜索和保存规则还要检查 app.py。
