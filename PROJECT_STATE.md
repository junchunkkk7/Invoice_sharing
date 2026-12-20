# 项目状态

- 票夹是面向本机开发和演示的发票管理项目。前端使用 Vue 3、TypeScript 和 Vite，后端使用 Flask、MySQL 和 RapidOCR。运行与测试命令见 `README.md`。
- OCR 校对、个人发票、附件、文件夹、报销关联和共享发票已接入后端。详情查验在本地检查字段一致性。独立模拟查验页、收票邮箱和微信导入用于演示。
- 个人中心提供分类管理和一键去重。发票分类可从列表直接调整，重复发票移至回收站。本机已应用分类迁移，其他环境可通过 `shared_invoices init-library` 安装分类表。
- 工作台页面使用独立路径（`/index`、`/index/reimburse`、`/index/projectShare`、`/index/personal`、`/index/verify`、`/index/mail`、`/index/trash`、`/index/imports`），Flask 提供 `/index/<page>` 入口并重定向未知页面，vue-router 负责页面切换与旧 `/index#xxx` hash 地址兼容。
- 工作台外壳采用顶部栏（64px）+ 左侧固定导航（226px，分隔线分组）+ 贴边主内容区；发票列表页底部有 68px 固定快捷栏（添加发票、生成报销单、共享发票、发票查验、修改分类、回收站），样式集中在 `index.css` 末尾与 `invoice-library.css`；移动端保留抽屉导航并改为 6 等分底部快捷栏；空状态使用自绘 SVG 插画。个人中心、报销单、共享发票等页面的 `.simple-page` 偏移已同步。
- Codex 项目协作规则见 `AGENTS.md`，每轮对话先使用 RTK 读取该文件，再读取本文件。
- 本机通过 `.codex/config.toml` 加载 Serena MCP 2.1.0。项目配置位于 `.serena/project.yml`，启用 Python 和 Vue 语言服务器。运行数据位于 `.serena/runtime/`，由 Git 忽略。
