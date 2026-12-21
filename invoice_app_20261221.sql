-- MySQL dump 10.13  Distrib 8.0.45, for Win64 (x86_64)
--
-- Host: localhost    Database: invoice_app
-- ------------------------------------------------------
-- Server version	8.0.45

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Current Database: `invoice_app`
--

CREATE DATABASE /*!32312 IF NOT EXISTS*/ `invoice_app` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;

USE `invoice_app`;

--
-- Table structure for table `account_application`
--

DROP TABLE IF EXISTS `account_application`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `account_application` (
  `application_id` bigint unsigned NOT NULL AUTO_INCREMENT COMMENT '申请ID',
  `applicant_user_id` int NOT NULL COMMENT '申请人 → login_user.id',
  `reviewer_user_id` int DEFAULT NULL COMMENT '审核人 → login_user.id（待审时为空）',
  `status` enum('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING' COMMENT '审批状态',
  `reason` varchar(1000) DEFAULT NULL COMMENT '申请理由',
  `submitted_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '提交时间',
  `reviewed_at` datetime(3) DEFAULT NULL COMMENT '审批时间',
  `review_reason` varchar(1000) DEFAULT NULL COMMENT '审批说明/拒绝原因',
  PRIMARY KEY (`application_id`),
  KEY `idx_aa_status_time` (`status`,`submitted_at`),
  KEY `idx_aa_applicant_time` (`applicant_user_id`,`submitted_at`),
  KEY `idx_aa_reviewer` (`reviewer_user_id`),
  CONSTRAINT `fk_aa_applicant` FOREIGN KEY (`applicant_user_id`) REFERENCES `login_user` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_aa_reviewer` FOREIGN KEY (`reviewer_user_id`) REFERENCES `admin_user` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=19 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='账号开通申请：申请与审批留痕';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `account_application`
--

LOCK TABLES `account_application` WRITE;
/*!40000 ALTER TABLE `account_application` DISABLE KEYS */;
/*!40000 ALTER TABLE `account_application` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `admin_audit_log`
--

DROP TABLE IF EXISTS `admin_audit_log`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `admin_audit_log` (
  `log_id` bigint unsigned NOT NULL AUTO_INCREMENT COMMENT '日志ID',
  `operator_user_id` int DEFAULT NULL COMMENT '操作人 → admin_user.id（系统操作为空）',
  `operator_name` varchar(100) NOT NULL COMMENT '操作人显示名称',
  `action` varchar(50) NOT NULL COMMENT '操作类型：账号审批/用户管理/发票管理等',
  `target` varchar(255) NOT NULL COMMENT '操作对象（申请人或发票号）',
  `detail` varchar(1000) NOT NULL COMMENT '操作说明',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '操作时间',
  PRIMARY KEY (`log_id`),
  KEY `idx_audit_time` (`created_at`,`log_id`)
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='管理后台审计日志';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `admin_audit_log`
--

LOCK TABLES `admin_audit_log` WRITE;
/*!40000 ALTER TABLE `admin_audit_log` DISABLE KEYS */;
/*!40000 ALTER TABLE `admin_audit_log` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `admin_user`
--

DROP TABLE IF EXISTS `admin_user`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `admin_user` (
  `id` int NOT NULL AUTO_INCREMENT COMMENT '管理员ID',
  `username` varchar(45) NOT NULL COMMENT '管理员用户名',
  `password` varchar(255) NOT NULL COMMENT '密码哈希（scrypt）',
  `display_name` varchar(100) DEFAULT NULL COMMENT '显示名称',
  `account_status` enum('ACTIVE','DISABLED') NOT NULL DEFAULT 'ACTIVE' COMMENT '账号状态',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_admin_user_username` (`username`)
) ENGINE=InnoDB AUTO_INCREMENT=36 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='管理员账号（与普通用户 login_user 完全隔离）';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `admin_user`
--

LOCK TABLES `admin_user` WRITE;
/*!40000 ALTER TABLE `admin_user` DISABLE KEYS */;
INSERT INTO `admin_user` VALUES (31,'君醇','scrypt:32768:8:1$m7Pzsg43Qfy5fD6E$9c9a03cb2f764135915dd2d5047a781d87d22ea8cc0e8682a4525a831268f79d3573e80644558e666f11db62ef075b9a61853f35e81ab140e18327ee0f49b832','君醇','ACTIVE','2026-12-20 23:51:26.801');
/*!40000 ALTER TABLE `admin_user` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `invoice_attachment`
--

DROP TABLE IF EXISTS `invoice_attachment`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `invoice_attachment` (
  `id` char(32) NOT NULL,
  `invoice_id` char(32) NOT NULL,
  `original_name` varchar(255) NOT NULL,
  `stored_name` varchar(64) NOT NULL,
  `uploaded_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `stored_name` (`stored_name`),
  KEY `invoice_id` (`invoice_id`),
  CONSTRAINT `invoice_attachment_ibfk_1` FOREIGN KEY (`invoice_id`) REFERENCES `user_invoice` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `invoice_attachment`
--

LOCK TABLES `invoice_attachment` WRITE;
/*!40000 ALTER TABLE `invoice_attachment` DISABLE KEYS */;
/*!40000 ALTER TABLE `invoice_attachment` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `invoice_category`
--

DROP TABLE IF EXISTS `invoice_category`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `invoice_category` (
  `id` char(32) NOT NULL,
  `owner_user_id` int NOT NULL,
  `name` varchar(80) NOT NULL,
  `rule` varchar(200) NOT NULL DEFAULT '',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_category_owner_name` (`owner_user_id`,`name`),
  CONSTRAINT `invoice_category_ibfk_1` FOREIGN KEY (`owner_user_id`) REFERENCES `login_user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `invoice_category`
--

LOCK TABLES `invoice_category` WRITE;
/*!40000 ALTER TABLE `invoice_category` DISABLE KEYS */;
/*!40000 ALTER TABLE `invoice_category` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `invoice_claim`
--

DROP TABLE IF EXISTS `invoice_claim`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `invoice_claim` (
  `id` char(32) NOT NULL,
  `owner_user_id` int NOT NULL,
  `name` varchar(100) NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `owner_user_id` (`owner_user_id`),
  CONSTRAINT `invoice_claim_ibfk_1` FOREIGN KEY (`owner_user_id`) REFERENCES `login_user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `invoice_claim`
--

LOCK TABLES `invoice_claim` WRITE;
/*!40000 ALTER TABLE `invoice_claim` DISABLE KEYS */;
/*!40000 ALTER TABLE `invoice_claim` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `invoice_folder`
--

DROP TABLE IF EXISTS `invoice_folder`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `invoice_folder` (
  `id` char(32) NOT NULL,
  `owner_user_id` int NOT NULL,
  `name` varchar(60) NOT NULL,
  `icon` varchar(32) NOT NULL DEFAULT 'folder',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_folder_owner_name` (`owner_user_id`,`name`),
  CONSTRAINT `invoice_folder_ibfk_1` FOREIGN KEY (`owner_user_id`) REFERENCES `login_user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `invoice_folder`
--

LOCK TABLES `invoice_folder` WRITE;
/*!40000 ALTER TABLE `invoice_folder` DISABLE KEYS */;
/*!40000 ALTER TABLE `invoice_folder` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `invoice_verification_record`
--

DROP TABLE IF EXISTS `invoice_verification_record`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `invoice_verification_record` (
  `id` char(32) NOT NULL,
  `owner_user_id` int NOT NULL,
  `invoice_number` varchar(32) NOT NULL,
  `invoice_code` varchar(20) NOT NULL DEFAULT '',
  `invoice_date` date NOT NULL,
  `amount` decimal(12,2) DEFAULT NULL,
  `check_code` varchar(6) NOT NULL DEFAULT '',
  `result` varchar(16) NOT NULL,
  `issues` json NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_verify_owner_number_time` (`owner_user_id`,`invoice_number`,`created_at`),
  CONSTRAINT `fk_verify_owner` FOREIGN KEY (`owner_user_id`) REFERENCES `login_user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `invoice_verification_record`
--

LOCK TABLES `invoice_verification_record` WRITE;
/*!40000 ALTER TABLE `invoice_verification_record` DISABLE KEYS */;
/*!40000 ALTER TABLE `invoice_verification_record` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `login_attempt`
--

DROP TABLE IF EXISTS `login_attempt`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `login_attempt` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `username` varchar(45) NOT NULL,
  `ip` varchar(45) NOT NULL,
  `success` tinyint(1) NOT NULL DEFAULT '0',
  `attempted_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_login_attempt` (`username`,`ip`,`attempted_at`)
) ENGINE=InnoDB AUTO_INCREMENT=69 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `login_attempt`
--

LOCK TABLES `login_attempt` WRITE;
/*!40000 ALTER TABLE `login_attempt` DISABLE KEYS */;
INSERT INTO `login_attempt` VALUES (6,'张三','127.0.0.1',1,'2026-12-20 16:00:00'),(7,'张三','127.0.0.1',1,'2026-12-20 16:11:16'),(8,'张三','127.0.0.1',1,'2026-12-20 17:12:04'),(9,'张三','127.0.0.1',1,'2026-12-20 17:58:46'),(10,'张三','127.0.0.1',1,'2026-12-20 18:21:32'),(11,'张三','127.0.0.1',1,'2026-12-20 19:59:28'),(12,'张三','127.0.0.1',1,'2026-12-20 20:05:18'),(13,'张三','127.0.0.1',1,'2026-12-20 20:22:19'),(14,'张三','127.0.0.1',1,'2026-12-20 20:30:33'),(15,'张三','127.0.0.1',1,'2026-12-20 20:48:27'),(16,'张三','127.0.0.1',1,'2026-12-20 21:13:56'),(17,'张三','127.0.0.1',1,'2026-12-20 21:21:26'),(18,'张三','127.0.0.1',1,'2026-12-20 21:24:11'),(19,'张三','127.0.0.1',1,'2026-12-20 22:18:56'),(20,'alice','127.0.0.1',0,'2026-12-20 23:17:45'),(21,'张三','127.0.0.1',1,'2026-12-20 23:19:59'),(22,'李四','127.0.0.1',1,'2026-12-20 23:20:14'),(26,'张三','127.0.0.1',1,'2026-12-20 23:34:54'),(27,'君醇','127.0.0.1',1,'2026-12-20 23:51:58'),(28,'君醇','127.0.0.1',1,'2026-12-20 23:56:05'),(29,'张三','127.0.0.1',1,'2026-12-20 23:58:21'),(30,'君醇','127.0.0.1',1,'2026-12-21 00:00:44'),(31,'君醇','127.0.0.1',1,'2026-12-21 00:00:49'),(32,'君醇','127.0.0.1',1,'2026-12-21 00:01:19'),(33,'君醇','127.0.0.1',1,'2026-12-21 00:04:56'),(34,'张三','127.0.0.1',1,'2026-12-21 00:07:22'),(35,'君醇','127.0.0.1',1,'2026-12-21 00:10:07'),(36,'君醇','127.0.0.1',1,'2026-12-21 00:11:51'),(37,'张三','127.0.0.1',1,'2026-12-21 00:14:07'),(38,'李四','127.0.0.1',1,'2026-12-21 00:31:09'),(39,'张三','127.0.0.1',1,'2026-12-21 00:40:24'),(40,'君醇','127.0.0.1',1,'2026-12-21 12:58:45'),(41,'张三','127.0.0.1',1,'2026-12-21 13:07:32'),(42,'张三','127.0.0.1',1,'2026-12-21 13:25:09'),(43,'张三','127.0.0.1',1,'2026-12-21 13:27:19'),(44,'李四','127.0.0.1',1,'2026-12-21 13:30:33'),(45,'君醇','127.0.0.1',1,'2026-12-21 14:38:54'),(46,'张三','127.0.0.1',1,'2026-12-21 14:44:06'),(47,'张三','127.0.0.1',1,'2026-12-21 14:56:48'),(48,'张三','127.0.0.1',1,'2026-12-21 14:57:30'),(49,'张三','127.0.0.1',1,'2026-12-21 15:15:37'),(50,'君醇','127.0.0.1',1,'2026-12-21 16:27:59'),(51,'tadmin_313e86','127.0.0.1',1,'2026-12-21 16:35:20'),(52,'admin_499a9353','127.0.0.1',1,'2026-12-21 16:36:49'),(53,'张三','127.0.0.1',1,'2026-12-21 16:39:40'),(54,'君醇','127.0.0.1',1,'2026-12-21 16:46:45'),(55,'张三','127.0.0.1',1,'2026-12-21 16:59:29'),(56,'君醇','127.0.0.1',1,'2026-12-21 17:04:40'),(58,'李四','127.0.0.1',1,'2026-12-21 17:09:30'),(59,'张三','127.0.0.1',1,'2026-12-21 17:11:13'),(60,'李四','127.0.0.1',1,'2026-12-21 17:16:13'),(61,'君醇','127.0.0.1',0,'2026-12-21 17:16:52'),(62,'君醇','127.0.0.1',0,'2026-12-21 17:19:15'),(63,'张三','127.0.0.1',1,'2026-12-21 17:19:28'),(64,'张三','127.0.0.1',1,'2026-12-21 17:28:09'),(65,'张三','127.0.0.1',1,'2026-12-21 19:19:13'),(66,'君醇','127.0.0.1',0,'2026-12-21 19:29:42'),(67,'君醇','127.0.0.1',0,'2026-12-21 19:35:51'),(68,'张三','127.0.0.1',1,'2026-12-21 19:36:05');
/*!40000 ALTER TABLE `login_attempt` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `login_user`
--

DROP TABLE IF EXISTS `login_user`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `login_user` (
  `id` int NOT NULL AUTO_INCREMENT,
  `username` varchar(45) NOT NULL,
  `password` varchar(255) NOT NULL,
  `display_name` varchar(100) DEFAULT NULL COMMENT '显示姓名',
  `account_status` enum('PENDING','ACTIVE','DISABLED','DELETED') NOT NULL DEFAULT 'ACTIVE' COMMENT '账号状态',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `idlogin_user_UNIQUE` (`id`),
  UNIQUE KEY `username_UNIQUE` (`username`)
) ENGINE=InnoDB AUTO_INCREMENT=9006 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `login_user`
--

LOCK TABLES `login_user` WRITE;
/*!40000 ALTER TABLE `login_user` DISABLE KEYS */;
INSERT INTO `login_user` VALUES (1,'张三','scrypt:32768:8:1$5XFSEalJC65oMBlS$abb4a596f9a419776b26eba0ee1674751c97597867e90dbd6d34f9d4d0b13de8b302d22c9bffb45b12d431c3f345f1778c62953bef61f8d5086e19a8bf6666e8',NULL,'ACTIVE','2026-12-20 17:09:15.560'),(18,'李四','scrypt:32768:8:1$inihDqb5pjafs3bu$f54ab27640ec0277698638ad2468622837ee2fb6196c3dc49abaa84a057766d3baa0fb3e93c29a649564c067faad2b22e2acf7cade1f8e6e268a8e1bc317b6f4',NULL,'ACTIVE','2026-12-20 17:09:15.560');
/*!40000 ALTER TABLE `login_user` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `notification`
--

DROP TABLE IF EXISTS `notification`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `notification` (
  `notification_id` bigint unsigned NOT NULL AUTO_INCREMENT COMMENT '消息ID',
  `recipient_user_id` int NOT NULL COMMENT '接收人 → login_user.id',
  `message_type` enum('ACCOUNT_REVIEW','INVOICE_REVIEW','POINT_APPLICATION','POINT_RESULT','INVOICE_REDEEMED') NOT NULL COMMENT '消息类型',
  `content` varchar(1000) NOT NULL COMMENT '消息内容',
  `account_application_id` bigint unsigned DEFAULT NULL COMMENT '目标：账号申请 → account_application',
  `is_read` tinyint(1) NOT NULL DEFAULT '0' COMMENT '是否已读',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT '创建时间',
  PRIMARY KEY (`notification_id`),
  KEY `idx_noti_unread` (`recipient_user_id`,`is_read`,`created_at`),
  KEY `idx_noti_account_app` (`account_application_id`),
  CONSTRAINT `fk_noti_account_app` FOREIGN KEY (`account_application_id`) REFERENCES `account_application` (`application_id`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `fk_noti_recipient` FOREIGN KEY (`recipient_user_id`) REFERENCES `login_user` (`id`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=37 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='站内消息（账号审批通知用）';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `notification`
--

LOCK TABLES `notification` WRITE;
/*!40000 ALTER TABLE `notification` DISABLE KEYS */;
/*!40000 ALTER TABLE `notification` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `point_account`
--

DROP TABLE IF EXISTS `point_account`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `point_account` (
  `user_id` int NOT NULL,
  `balance` int NOT NULL DEFAULT '0',
  `updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='积分账户余额';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `point_account`
--

LOCK TABLES `point_account` WRITE;
/*!40000 ALTER TABLE `point_account` DISABLE KEYS */;
INSERT INTO `point_account` VALUES (1,40,'2026-12-21 17:12:10.917'),(18,0,'2026-12-21 17:08:51.645'),(31,0,'2026-12-21 16:59:03.637');
/*!40000 ALTER TABLE `point_account` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `point_ledger`
--

DROP TABLE IF EXISTS `point_ledger`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `point_ledger` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `delta` int NOT NULL,
  `balance_after` int NOT NULL,
  `type` enum('RECHARGE','REDEEM','SHARE','SHARE_REFUND','ADJUST') NOT NULL,
  `ref_id` varchar(64) DEFAULT NULL,
  `note` varchar(255) NOT NULL DEFAULT '',
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_point_ledger_user` (`user_id`,`id`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='积分流水';
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `point_ledger`
--

LOCK TABLES `point_ledger` WRITE;
/*!40000 ALTER TABLE `point_ledger` DISABLE KEYS */;
INSERT INTO `point_ledger` VALUES (1,1,10,10,'SHARE_REFUND','6fe0e3125ed64879bfeb5636edaf371e','取消共享退款','2026-12-21 17:12:06.904'),(2,1,10,20,'SHARE_REFUND','601a7b946d3a40108f4fd7b7773854e7','取消共享退款','2026-12-21 17:12:08.485'),(3,1,10,30,'SHARE_REFUND','00a5033c28d44e73bb8ea1154eb1e137','取消共享退款','2026-12-21 17:12:09.834'),(4,1,10,40,'SHARE_REFUND','a0aa1ca2fa824a3cb54f3ef0e5f75b2a','取消共享退款','2026-12-21 17:12:10.917');
/*!40000 ALTER TABLE `point_ledger` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `shared_invoice`
--

DROP TABLE IF EXISTS `shared_invoice`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `shared_invoice` (
  `id` char(32) NOT NULL,
  `original_name` varchar(255) NOT NULL,
  `stored_name` varchar(64) NOT NULL,
  `mime_type` varchar(127) NOT NULL,
  `invoice_date` date NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `seller` varchar(120) NOT NULL,
  `buyer` varchar(120) NOT NULL DEFAULT '',
  `goods` varchar(160) NOT NULL DEFAULT '',
  `category` varchar(80) NOT NULL,
  `uploaded_by` varchar(50) NOT NULL,
  `uploaded_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `owner_user_id` int DEFAULT NULL,
  `scope` enum('selected','all') NOT NULL DEFAULT 'selected',
  `origin_id` char(32) DEFAULT NULL,
  `invoice_number` varchar(32) NOT NULL DEFAULT '',
  `details` json DEFAULT NULL,
  `review_status` enum('PENDING','APPROVED','REMOVED') NOT NULL DEFAULT 'APPROVED' COMMENT '管理员审核状态',
  `review_reason` varchar(1000) DEFAULT NULL COMMENT '审核/下架原因',
  `reviewed_by` varchar(100) DEFAULT NULL COMMENT '审核管理员名称',
  `reviewed_at` datetime(3) DEFAULT NULL COMMENT '审核时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `stored_name` (`stored_name`),
  KEY `idx_shared_invoice_uploaded_at` (`uploaded_at`),
  KEY `idx_shared_owner` (`owner_user_id`,`uploaded_at`),
  CONSTRAINT `shared_invoice_ibfk_1` FOREIGN KEY (`owner_user_id`) REFERENCES `login_user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `shared_invoice`
--

LOCK TABLES `shared_invoice` WRITE;
/*!40000 ALTER TABLE `shared_invoice` DISABLE KEYS */;
/*!40000 ALTER TABLE `shared_invoice` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `shared_invoice_recipient`
--

DROP TABLE IF EXISTS `shared_invoice_recipient`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `shared_invoice_recipient` (
  `invoice_id` char(32) NOT NULL,
  `user_id` int NOT NULL,
  PRIMARY KEY (`invoice_id`,`user_id`),
  KEY `idx_recipient_invoices` (`user_id`,`invoice_id`),
  CONSTRAINT `shared_invoice_recipient_ibfk_1` FOREIGN KEY (`invoice_id`) REFERENCES `shared_invoice` (`id`) ON DELETE CASCADE,
  CONSTRAINT `shared_invoice_recipient_ibfk_2` FOREIGN KEY (`user_id`) REFERENCES `login_user` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `shared_invoice_recipient`
--

LOCK TABLES `shared_invoice_recipient` WRITE;
/*!40000 ALTER TABLE `shared_invoice_recipient` DISABLE KEYS */;
/*!40000 ALTER TABLE `shared_invoice_recipient` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `user_invoice`
--

DROP TABLE IF EXISTS `user_invoice`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_invoice` (
  `id` char(32) NOT NULL,
  `owner_user_id` int NOT NULL,
  `original_name` varchar(255) NOT NULL,
  `stored_name` varchar(64) NOT NULL,
  `mime_type` varchar(127) NOT NULL,
  `file_size_bytes` bigint NOT NULL,
  `invoice_date` date NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `seller` varchar(120) NOT NULL,
  `buyer` varchar(120) NOT NULL DEFAULT '',
  `goods` varchar(160) NOT NULL DEFAULT '',
  `category` varchar(80) NOT NULL,
  `uploaded_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `invoice_number` varchar(32) NOT NULL DEFAULT '',
  `invoice_type` varchar(8) NOT NULL DEFAULT '',
  `title` varchar(120) NOT NULL DEFAULT '',
  `seller_tax_id` varchar(32) NOT NULL DEFAULT '',
  `pre_tax_amount` decimal(12,2) DEFAULT NULL,
  `tax_amount` decimal(12,2) DEFAULT NULL,
  `issuer` varchar(60) NOT NULL DEFAULT '',
  `items` json DEFAULT NULL,
  `note` varchar(100) NOT NULL DEFAULT '',
  `folder_id` char(32) DEFAULT NULL,
  `claim_id` char(32) DEFAULT NULL,
  `claimed_at` datetime DEFAULT NULL,
  `claim_seq` int NOT NULL DEFAULT '0',
  `deleted_at` datetime DEFAULT NULL,
  `source_share_id` char(32) DEFAULT NULL,
  `source_shared_by` varchar(50) DEFAULT NULL,
  `claimed_origin` char(32) GENERATED ALWAYS AS (if((`claim_id` is null),NULL,coalesce(`source_share_id`,`id`))) VIRTUAL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `stored_name` (`stored_name`),
  UNIQUE KEY `uq_saved_origin` (`owner_user_id`,`source_share_id`),
  UNIQUE KEY `uq_claimed_origin` (`claimed_origin`),
  KEY `idx_user_invoice_owner_uploaded` (`owner_user_id`,`uploaded_at`),
  KEY `idx_invoice_owner_date` (`owner_user_id`,`deleted_at`,`invoice_date`),
  KEY `idx_invoice_owner_number` (`owner_user_id`,`invoice_number`),
  KEY `folder_id` (`folder_id`),
  KEY `idx_invoice_claim` (`claim_id`),
  CONSTRAINT `fk_user_invoice_owner` FOREIGN KEY (`owner_user_id`) REFERENCES `login_user` (`id`) ON DELETE CASCADE,
  CONSTRAINT `user_invoice_ibfk_1` FOREIGN KEY (`folder_id`) REFERENCES `invoice_folder` (`id`) ON DELETE SET NULL,
  CONSTRAINT `user_invoice_ibfk_2` FOREIGN KEY (`claim_id`) REFERENCES `invoice_claim` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `user_invoice`
--

LOCK TABLES `user_invoice` WRITE;
/*!40000 ALTER TABLE `user_invoice` DISABLE KEYS */;
INSERT INTO `user_invoice` (`id`, `owner_user_id`, `original_name`, `stored_name`, `mime_type`, `file_size_bytes`, `invoice_date`, `amount`, `seller`, `buyer`, `goods`, `category`, `uploaded_at`, `invoice_number`, `invoice_type`, `title`, `seller_tax_id`, `pre_tax_amount`, `tax_amount`, `issuer`, `items`, `note`, `folder_id`, `claim_id`, `claimed_at`, `claim_seq`, `deleted_at`, `source_share_id`, `source_shared_by`) VALUES ('8136d450d1d74bdc8553d24fc6a31c8d',1,'【享道出行-42.09元-3个行程】高德打车电子发票.pdf','8136d450d1d74bdc8553d24fc6a31c8d.pdf','application/pdf',175679,'2026-11-10',42.09,'享道出行（上海）科技股份有限公司','长沙回声宇宙科技有限公司','','其他','2026-12-21 19:36:19','26317000004119373549','普票','电子发票（普通发票）','91310115MA1K427762',40.86,1.23,'黄一一','[{\"name\": \"*交通运输服务*客运服务费\", \"spec\": \"\", \"unit\": \"40.86\", \"amount\": \"40.86\", \"quantity\": \"1.23\", \"tax_rate\": \"3%\", \"tax_amount\": \"\", \"unit_price\": \"1\"}]','',NULL,NULL,NULL,0,NULL,NULL,NULL),('d44e286b0fbb47229cc26c7008307fdb',1,'【喜行约车特选-41.90元-3个行程】高德打车电子发票.pdf','d44e286b0fbb47229cc26c7008307fdb.pdf','application/pdf',182584,'2026-11-10',41.90,'重庆喜行网络科技有限公司','长沙回声宇宙科技有限公司','','其他','2026-12-21 19:36:16','26507000000337659309','普票','电子发票（普通发票）','91500107MAAC44NA78',40.68,1.22,'梁毕','[{\"name\": \"*交通运输服务*客运服务费\", \"spec\": \"\", \"unit\": \"\", \"amount\": \"40.68\", \"quantity\": \"40.6796116504854\", \"tax_rate\": \"3%\", \"tax_amount\": \"1.22\", \"unit_price\": \"1\"}]','',NULL,NULL,NULL,0,NULL,NULL,NULL),('d8f9d9af2b7e41b09df63d91d3f1bc3d',18,'发票案例3.jpg','d8f9d9af2b7e41b09df63d91d3f1bc3d.jpg','image/jpeg',165012,'2026-09-08',1438.60,'周大福珠宝金行（深圳）有限公司','李莎','珠宝首饰*足金饰品','其他','2026-12-21 00:31:30','','','','',NULL,NULL,'',NULL,'',NULL,NULL,NULL,0,'2026-12-21 00:31:42','a0aa1ca2fa824a3cb54f3ef0e5f75b2a','张三');
/*!40000 ALTER TABLE `user_invoice` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-21 20:16:10
