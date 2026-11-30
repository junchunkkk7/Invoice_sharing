# 学习文档：`static/` 文件夹

## `style.css`

这个文件负责网页外观：颜色、字大小、边框、留白、按钮样子和不同屏幕下的排列。它不负责保存发票，也不负责连接 MySQL。

CSS 常见语法：

```css
.button {
  color: white;
  background: green;
}
```

`.button` 是选择器，表示找到带有 `class="button"` 的网页元素；花括号 `{}` 包住要使用的外观规则；冒号左边是属性，右边是属性值；每条规则用分号 `;` 结束。

- `color`：文字颜色。
- `background` / `background-color`：背景颜色。
- `padding`：元素里面的空隙。
- `margin`：元素外面的空隙。
- `border`：边框。
- `display: flex`：帮助把元素排成一行或一列。
- `@media (...)`：屏幕满足条件时才使用里面的规则，常用来照顾手机屏幕。

修改时可以先在 HTML 中找到元素的 class 名，再在 CSS 里搜索同名选择器。保存后刷新浏览器；如果没变化，可按 Ctrl+F5。
