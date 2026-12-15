CREATE TABLE `jammu_srt_site_assignments` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `company_id` VARCHAR(100) NOT NULL,
  `external_site_id` VARCHAR(100) NOT NULL,
  `site_code` VARCHAR(100) NULL,
  `site_name` VARCHAR(255) NULL,
  `district` VARCHAR(255) NULL,
  `state` VARCHAR(50) NULL,
  `user_id` VARCHAR(50) NOT NULL,
  `assigned_by` VARCHAR(50) NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `jammu_srt_site_assign_site_uq` (`company_id`, `external_site_id`),
  KEY `jammu_srt_site_assign_user_idx` (`company_id`, `user_id`)
);
