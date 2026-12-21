-- 清理旧积分模型表（010）
-- 旧「积分申请 + 兑换发票」模型已被「充值 + 流水」模型取代，
-- 删除 point_application、point_redemption 两张已废弃的表。

DROP TABLE IF EXISTS point_application;
DROP TABLE IF EXISTS point_redemption;
