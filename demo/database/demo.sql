-- 发票 Demo 数据库初始化脚本（MySQL 8.0）
CREATE DATABASE IF NOT EXISTS `invoice_demo`
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;

USE `invoice_demo`;

CREATE TABLE IF NOT EXISTS `demo` (
  `id` BIGINT PRIMARY KEY AUTO_INCREMENT,
  `image_name` VARCHAR(255) NOT NULL UNIQUE COMMENT 'uploads目录中的图片文件名',
  `original_name` VARCHAR(255) NOT NULL COMMENT '上传时的原始文件名',
  `invoice_date` DATE NULL COMMENT '开票日期',
  `amount` DECIMAL(12,2) NULL COMMENT '发票金额',
  `seller` VARCHAR(255) NULL COMMENT '销售方',
  `invoice_name` VARCHAR(255) NULL COMMENT '发票名称/货物或服务名称',
  `category` VARCHAR(100) NULL COMMENT '用户手动填写的分类',
  `ocr_text` LONGTEXT NULL COMMENT 'OCR识别原文',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_demo_invoice_date` (`invoice_date`),
  INDEX `idx_demo_amount` (`amount`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
