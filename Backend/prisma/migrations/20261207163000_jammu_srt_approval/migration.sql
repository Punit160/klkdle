ALTER TABLE `jammu_srt_surveys`
  ADD COLUMN `approval_status` TINYINT NOT NULL DEFAULT 0 AFTER `longitude`,
  ADD COLUMN `approval_date` TIMESTAMP(0) NULL AFTER `approval_status`,
  ADD COLUMN `approval_remarks` TEXT NULL AFTER `approval_date`,
  ADD COLUMN `approval_by` VARCHAR(255) NULL AFTER `approval_remarks`,
  ADD INDEX `jammu_srt_surveys_approval_idx` (`approval_status`);
