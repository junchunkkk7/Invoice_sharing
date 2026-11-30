# 学习文档：`database/demo.sql`

## 这个文件做什么

它是一张给 MySQL 看的“建表说明书”，告诉 MySQL 创建 Demo 数据库和发票表。SQL 是和数据库说话的语言。

## 逐段说明

- `CREATE DATABASE IF NOT EXISTS invoice_demo`：如果数据库还没有，就创建它；已经有了就不重复创建。
- `CHARACTER SET utf8mb4`：使用可以保存中文和各种符号的文字编码。
- `COLLATE utf8mb4_0900_ai_ci`：告诉 MySQL 如何比较文字。
- `USE invoice_demo`：接下来操作这个数据库。
- `CREATE TABLE IF NOT EXISTS demo (...)`：如果 `demo` 表不存在，就创建它。
- `id BIGINT ... AUTO_INCREMENT`：每条记录的编号，由数据库自动增加。
- `VARCHAR(n)`：最多保存 n 个字符的文字。
- `DATE`：保存日期；`DECIMAL(12,2)`：保存金额小数。
- `NULL`：这个格子可以暂时没有内容；`NOT NULL`：必须有内容。
- `LONGTEXT`：保存较长文字，例如 OCR 识别原文。
- `DEFAULT CURRENT_TIMESTAMP`：如果没有另填时间，就自动记录现在时间。
- `INDEX (...)`：建立查找索引，让按日期或金额找资料更快。
- `ENGINE=InnoDB`：选择 MySQL 的表存储方式。

SQL 命令通常以分号 `;` 结束。文件中 `--` 开头的是注释，只给人看，不会作为数据库命令执行。这个文件可以在 MySQL Workbench 中打开并执行；当前 `app.py` 也会自动建库建表，通常不必重复执行。
