ALTER TABLE `users`
  ADD COLUMN `user_type` VARCHAR(20) NOT NULL DEFAULT 'dle' AFTER `profile_image`;
