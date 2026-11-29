CREATE TABLE `cfop_daily_results` (
	`id` int AUTO_INCREMENT NOT NULL,
	`accountId` int NOT NULL,
	`dateKey` varchar(10) NOT NULL,
	`eventId` varchar(16) NOT NULL,
	`elapsedMs` int NOT NULL,
	`penalty` enum('none','+2','DNF') NOT NULL DEFAULT 'none',
	`flags` varchar(80) NOT NULL DEFAULT '',
	`submittedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_daily_results_id` PRIMARY KEY(`id`),
	CONSTRAINT `cfop_daily_results_account_day_event_unique` UNIQUE(`accountId`,`dateKey`,`eventId`)
);
--> statement-breakpoint
ALTER TABLE `cfop_daily_results` ADD CONSTRAINT `cfop_daily_results_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_daily_results_day_event_idx` ON `cfop_daily_results` (`dateKey`,`eventId`,`elapsedMs`);
