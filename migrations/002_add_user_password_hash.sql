-- =====================================================================
-- 为已经执行过初版建表脚本的 invoice_sharing 数据库补充登录凭据字段。
-- 仅需执行一次；执行前请备份数据库，且不要重复执行本文件。
--
-- 全新建库可直接执行同目录的 invoice_sharing_schema.sql，无需再执行本文件。
-- 也可以使用：python manage.py migrate-auth
-- =====================================================================

USE `invoice_sharing`;

ALTER TABLE `user`
  ADD COLUMN `password_hash` VARCHAR(255) NOT NULL
    COMMENT '登录密码哈希（Werkzeug 生成，绝不存明文）'
    AFTER `display_name`;
