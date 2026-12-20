# 项目状态

- 票夹是面向本机开发和演示的发票管理项目。前端使用 Vue 3、TypeScript 和 Vite，后端使用 Flask、MySQL 和 RapidOCR。运行与测试命令见 `README.md`。
- OCR 校对、个人发票、附件、文件夹、报销关联和共享发票已接入后端。详情查验在本地检查字段一致性。独立模拟查验页、收票邮箱和微信导入用于演示。
- 个人中心提供分类管理和一键去重。发票分类可从列表直接调整，重复发票移至回收站。本机已应用分类迁移，其他环境可通过 `shared_invoices init-library` 安装分类表。
- 工作台页面使用独立路径（`/index`、`/index/reimburse`、`/index/projectShare`、`/index/personal`、`/index/verify`、`/index/mail`、`/index/trash`、`/index/imports`），Flask 提供 `/index/<page>` 入口并重定向未知页面，vue-router 负责页面切换与旧 `/index#xxx` hash 地址兼容。
- 工作台外壳按参考页（水果票票保存页）还原：60px 顶栏（36px 品牌标识、右侧 3 个快捷文字链接 + 40px 用户胶囊）、左侧 236px 导航（8px 外边距、32px 导航行、34px「添加发票」按钮、分隔线与自定义文件夹标题）、主面板（白底、1px `#f2f4f7` 边框、2px 圆角，与页面四周保留 8–10px 间距）；因参考页无底部工具栏，已移除上一轮的 `.workspace-dock` 底栏（`.il-batch` 仍为 sticky 底部）。卡片式工具条/表头（50px、12px/600）、分组行（42px）与行高（64px）同步参考页密度，空状态保留自绘 SVG 插画。个人中心、报销单、共享发票等 `.simple-page` 与 `.toolbox` 面板使用同一偏移与边框；移动端为 60px 顶栏 + 左侧抽屉导航 + 全屏主面板，样式集中在 `index.css` 末尾与 `invoice-library.css`。共享发票页（`shared-invoices.css`）已统一为页面主色：橙色 `#db6800` 强调、白底主面板、中性灰描边与文字，并修正移动端面板为顶栏下全屏显示。
- 报销单页（`/index/reimburse`）已按参考页的发票列表布局重构：白底面板内依次为 68px 工具栏（排序、筛选菜单、搜索）、灰底汇总条、42px 表头、新建报销单行、报销单列表行（金额、张数、状态、查看明细/导出）及面板内 70px 底部快捷栏（新建报销单、待报销发票、全部发票、已关联发票、修改分类、回收站）。`workspace-extra.js` 提供本地排序/筛选（全部、金额≥¥100、多张发票）/搜索与回车创建，移动端为 3 列折叠布局；样式在 `index.css` 末尾 `#reimburse` 段。原业务 ID、导出与展开明细逻辑保持不变。
- Codex 项目协作规则见 `AGENTS.md`，每轮对话先使用 RTK 读取该文件，再读取本文件。
- 本机通过 `.codex/config.toml` 加载 Serena MCP 2.1.0。项目配置位于 `.serena/project.yml`，启用 Python 和 Vue 语言服务器。运行数据位于 `.serena/runtime/`，由 Git 忽略。
- 账号与登录安全已加固：密码以 scrypt 哈希存储（历史明文首次登录自动升级）、登录失败限流（`login_attempt` 表，15 分钟 5 次）、写请求 Origin 校验、退出登录、修改密码、`/api/auth/me` 显示真实用户名、`flask --app run auth reset-password <用户名>` 重置密码。本机已执行 `migrations/004_account_security.sql`，完整说明与逐行代码解释见 `安全.md`。
