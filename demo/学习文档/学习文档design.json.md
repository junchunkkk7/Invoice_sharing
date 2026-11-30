# 学习文档：.impeccable/design.json

这是页面设计检查工具读取的设置，不是 Flask 配置，也不负责连接数据库。

- extensions：扩展设计说明。
- surface、source：页面种类和设计资料来源。
- responsive：不同屏幕的排版建议；desktopNavigation 是电脑，mobile 是手机。
- depth：阴影建议；shadow 写阴影样子，use 说明哪里使用。
- interaction：鼠标经过按钮或键盘选中时的外观要求。
- semanticStates：不同状态的颜色，例如 pending 表示等待中，complete 表示已完成。
- # 开头的颜色码表示颜色。

JSON 的 {} 表示一组设置，[] 表示列表，冒号连接名称和值，逗号分开项目。修改时要保留双引号和逗号。
