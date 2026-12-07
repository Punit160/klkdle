ALTER TABLE `portal_roles`
  ADD COLUMN `role_kind` VARCHAR(20) NOT NULL DEFAULT 'dle' AFTER `description`;
