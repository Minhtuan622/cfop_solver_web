ALTER TABLE `cfop_feed_posts` ADD `commentCount` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `cfop_groups` ADD `memberCount` int DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX `cfop_accounts_display_name_idx` ON `cfop_accounts` (`displayName`);--> statement-breakpoint
CREATE INDEX `cfop_groups_member_count_idx` ON `cfop_groups` (`memberCount`,`id`);--> statement-breakpoint
UPDATE `cfop_feed_posts` p SET `commentCount` = (SELECT count(*) FROM `cfop_feed_comments` c INNER JOIN `cfop_accounts` a ON a.`id` = c.`accountId` WHERE c.`postId` = p.`id` AND c.`hiddenAt` IS NULL AND a.`lockedAt` IS NULL);--> statement-breakpoint
UPDATE `cfop_groups` g SET `memberCount` = (SELECT count(*) FROM `cfop_group_members` m WHERE m.`groupId` = g.`id`);
