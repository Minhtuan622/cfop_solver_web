CREATE TABLE `cfop_notification_settings` (
	`accountId` int NOT NULL,
	`disabled` varchar(255) NOT NULL DEFAULT '',
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `cfop_notification_settings_accountId` PRIMARY KEY(`accountId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_notifications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`accountId` int NOT NULL,
	`kind` varchar(16) NOT NULL,
	`groupKey` varchar(48) NOT NULL,
	`actorId` int NOT NULL,
	`refId` int,
	`count` int NOT NULL DEFAULT 1,
	`snippet` varchar(160) NOT NULL DEFAULT '',
	`readAt` bigint,
	`updatedAt` bigint NOT NULL,
	CONSTRAINT `cfop_notifications_id` PRIMARY KEY(`id`),
	CONSTRAINT `cfop_notifications_group_unique` UNIQUE(`accountId`,`groupKey`)
);
--> statement-breakpoint
ALTER TABLE `cfop_alert_subscriptions` ADD `accountId` int;--> statement-breakpoint
ALTER TABLE `cfop_notification_settings` ADD CONSTRAINT `cfop_notification_settings_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_notifications` ADD CONSTRAINT `cfop_notifications_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_notifications` ADD CONSTRAINT `cfop_notifications_actorId_cfop_accounts_id_fk` FOREIGN KEY (`actorId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_notifications_recent_idx` ON `cfop_notifications` (`accountId`,`updatedAt`);--> statement-breakpoint
CREATE INDEX `cfop_notifications_actor_idx` ON `cfop_notifications` (`actorId`);--> statement-breakpoint
ALTER TABLE `cfop_alert_subscriptions` ADD CONSTRAINT `cfop_alert_subscriptions_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_alert_subscriptions_account_idx` ON `cfop_alert_subscriptions` (`accountId`);