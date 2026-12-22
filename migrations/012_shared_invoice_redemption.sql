-- =====================================================================
-- 012_shared_invoice_redemption.sql
-- 共享发票积分兑换模型改造：
--
-- 1. 积分支持小数：发票兑换按 1 元 = 1 积分结算，金额如 42.09 元对应
--    42.09 积分，因此 point_account.balance 与 point_ledger.delta、
--    balance_after 从 INT 改为 DECIMAL(12,2)。
-- 2. point_ledger.type 增加三种流水类型：
--      USE_SHARE   用户使用共享发票扣分
--      SHARE_EARN  发起人获得 70% 收益
--      PLATFORM    平台分成 30%（user_id 记 0，在积分流水中可见）
-- 3. shared_invoice.review_status 增加 REJECTED（驳回，可重新提交）与
--    USED（已被使用，只能使用一次）；新增 used_by_user_id / used_at 记录
--    兑换人，用于兑换后开放原件查看。
-- =====================================================================

SET NAMES utf8mb4;

ALTER TABLE `point_account`
  MODIFY COLUMN `balance` DECIMAL(12,2) NOT NULL DEFAULT 0 COMMENT '当前可用积分余额';

ALTER TABLE `point_ledger`
  MODIFY COLUMN `delta` DECIMAL(12,2) NOT NULL COMMENT '本次积分变动（正数为加、负数为扣）',
  MODIFY COLUMN `balance_after` DECIMAL(12,2) NOT NULL COMMENT '变动后余额',
  MODIFY COLUMN `type` ENUM('RECHARGE','REDEEM','SHARE','SHARE_REFUND','ADJUST','USE_SHARE','SHARE_EARN','PLATFORM')
    NOT NULL COMMENT '流水类型';

ALTER TABLE `shared_invoice`
  MODIFY COLUMN `review_status`
    ENUM('PENDING','APPROVED','REJECTED','USED','REMOVED') NOT NULL DEFAULT 'PENDING'
    COMMENT '管理员审核状态：待审核/已通过/已驳回/已被使用/已下架',
  ADD COLUMN `used_by_user_id` INT NULL COMMENT '使用（兑换）该发票的用户' AFTER `review_reason`,
  ADD COLUMN `used_at` DATETIME(3) NULL COMMENT '使用（兑换）时间' AFTER `used_by_user_id`;
