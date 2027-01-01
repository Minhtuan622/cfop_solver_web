CREATE TABLE `cfop_daily_comments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`accountId` int NOT NULL,
	`dateKey` varchar(10) NOT NULL,
	`eventId` varchar(16) NOT NULL,
	`content` varchar(500) NOT NULL,
	`hiddenAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_daily_comments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `cfop_feed_comments` ADD `solve` json;--> statement-breakpoint
ALTER TABLE `cfop_daily_comments` ADD CONSTRAINT `cfop_daily_comments_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_daily_comments_day_idx` ON `cfop_daily_comments` (`dateKey`,`eventId`,`id`);--> statement-breakpoint
CREATE INDEX `cfop_daily_comments_account_idx` ON `cfop_daily_comments` (`accountId`);