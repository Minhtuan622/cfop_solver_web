CREATE TABLE `cfop_suggestion_dismissals` (
	`accountId` int NOT NULL,
	`targetId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_suggestion_dismissals_pk` PRIMARY KEY(`accountId`,`targetId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_wca_competition_links` (
	`accountId` int NOT NULL,
	`competitionId` varchar(48) NOT NULL,
	`name` varchar(128) NOT NULL,
	`startDate` varchar(10) NOT NULL,
	CONSTRAINT `cfop_wca_competition_links_pk` PRIMARY KEY(`accountId`,`competitionId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_wca_competition_syncs` (
	`accountId` int NOT NULL,
	`wcaId` varchar(10) NOT NULL,
	`syncedAt` bigint NOT NULL,
	CONSTRAINT `cfop_wca_competition_syncs_accountId` PRIMARY KEY(`accountId`)
);
--> statement-breakpoint
ALTER TABLE `cfop_suggestion_dismissals` ADD CONSTRAINT `cfop_suggestion_dismissals_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_suggestion_dismissals` ADD CONSTRAINT `cfop_suggestion_dismissals_targetId_cfop_accounts_id_fk` FOREIGN KEY (`targetId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_wca_competition_links` ADD CONSTRAINT `cfop_wca_competition_links_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_wca_competition_syncs` ADD CONSTRAINT `cfop_wca_competition_syncs_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_wca_competition_links_competition_idx` ON `cfop_wca_competition_links` (`competitionId`);