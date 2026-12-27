-- =====================================================================
-- 014_admin_point_grant.sql
-- 管理员赠送积分与撤销：
--   point_ledger.type 增加两种流水类型：
--     ADMIN_GRANT        管理员赠送（delta 正数为增加、负数为减少）
--     ADMIN_GRANT_REVOKE 赠送撤销（按原变动反向冲回，ref_id 记录被撤销的 ADMIN_GRANT 流水 ID）
-- =====================================================================

SET NAMES utf8mb4;

ALTER TABLE `point_ledger`
  MODIFY COLUMN `type`
    ENUM('RECHARGE','REDEEM','SHARE','SHARE_REFUND','ADJUST','USE_SHARE','SHARE_EARN','PLATFORM','ADMIN_GRANT','ADMIN_GRANT_REVOKE')
    NOT NULL COMMENT '流水类型';