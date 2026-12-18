CREATE TABLE `cfop_oh_weekly_results` (
	`id` int AUTO_INCREMENT NOT NULL,
	`accountId` int NOT NULL,
	`weekStart` varchar(10) NOT NULL,
	`attempts` json NOT NULL,
	`averageMs` int NOT NULL,
	`bestMs` int NOT NULL,
	`submittedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_oh_weekly_results_id` PRIMARY KEY(`id`),
	CONSTRAINT `cfop_oh_weekly_results_week_account_unique` UNIQUE(`weekStart`,`accountId`)
);
--> statement-breakpoint
ALTER TABLE `cfop_oh_weekly_results` ADD CONSTRAINT `cfop_oh_weekly_results_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_oh_weekly_results_rank_idx` ON `cfop_oh_weekly_results` (`weekStart`,`averageMs`,`bestMs`,`accountId`);