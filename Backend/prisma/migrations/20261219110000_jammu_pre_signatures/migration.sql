CREATE TABLE `jammu_pre_signatures` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `company_id` VARCHAR(100) NOT NULL,
  `signature_image` VARCHAR(500) NOT NULL,
  `uploaded_by` VARCHAR(255) NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `jammu_pre_signatures_company_uq` (`company_id`)
);
