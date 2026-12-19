ALTER TABLE `cfop_feed_posts` ADD `mentions` json;--> statement-breakpoint
ALTER TABLE `cfop_group_events` ADD `remindedAt` timestamp;--> statement-breakpoint
CREATE INDEX `cfop_group_events_remind_idx` ON `cfop_group_events` (`remindedAt`,`startsAt`);