CREATE TABLE `cfop_award_seasons` (
	`month` varchar(7) NOT NULL,
	`closedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_award_seasons_month` PRIMARY KEY(`month`)
);
--> statement-breakpoint
CREATE TABLE `cfop_award_votes` (
	`month` varchar(7) NOT NULL,
	`category` varchar(16) NOT NULL,
	`voterId` int NOT NULL,
	`nomineeId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_award_votes_pk` PRIMARY KEY(`month`,`category`,`voterId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_award_winners` (
	`id` int AUTO_INCREMENT NOT NULL,
	`month` varchar(7) NOT NULL,
	`category` varchar(16) NOT NULL,
	`accountId` int NOT NULL,
	`value` int NOT NULL,
	`postId` int,
	CONSTRAINT `cfop_award_winners_id` PRIMARY KEY(`id`),
	CONSTRAINT `cfop_award_winners_month_category_account_unique` UNIQUE(`month`,`category`,`accountId`)
);
--> statement-breakpoint
ALTER TABLE `cfop_award_votes` ADD CONSTRAINT `cfop_award_votes_voterId_cfop_accounts_id_fk` FOREIGN KEY (`voterId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_award_votes` ADD CONSTRAINT `cfop_award_votes_nomineeId_cfop_accounts_id_fk` FOREIGN KEY (`nomineeId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_award_winners` ADD CONSTRAINT `cfop_award_winners_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_award_votes_voter_idx` ON `cfop_award_votes` (`voterId`);--> statement-breakpoint
CREATE INDEX `cfop_award_votes_nominee_idx` ON `cfop_award_votes` (`nomineeId`);--> statement-breakpoint
CREATE INDEX `cfop_award_winners_account_idx` ON `cfop_award_winners` (`accountId`);