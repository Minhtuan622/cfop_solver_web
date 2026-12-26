CREATE TABLE `cfop_award_nominees` (
	`id` int AUTO_INCREMENT NOT NULL,
	`year` int NOT NULL,
	`category` varchar(16) NOT NULL,
	`name` varchar(80) NOT NULL,
	`note` varchar(200) NOT NULL DEFAULT '',
	`url` varchar(300) NOT NULL DEFAULT '',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_award_nominees_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `cfop_award_seasons` (
	`year` int NOT NULL,
	`closedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_award_seasons_year` PRIMARY KEY(`year`)
);
--> statement-breakpoint
CREATE TABLE `cfop_award_votes` (
	`year` int NOT NULL,
	`category` varchar(16) NOT NULL,
	`voterId` int NOT NULL,
	`nomineeId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_award_votes_pk` PRIMARY KEY(`year`,`category`,`voterId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_award_winners` (
	`id` int AUTO_INCREMENT NOT NULL,
	`year` int NOT NULL,
	`category` varchar(16) NOT NULL,
	`accountId` int,
	`name` varchar(80),
	`value` int NOT NULL,
	`postId` int,
	CONSTRAINT `cfop_award_winners_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `cfop_award_votes` ADD CONSTRAINT `cfop_award_votes_voterId_cfop_accounts_id_fk` FOREIGN KEY (`voterId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_award_votes` ADD CONSTRAINT `cfop_award_votes_nomineeId_cfop_award_nominees_id_fk` FOREIGN KEY (`nomineeId`) REFERENCES `cfop_award_nominees`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_award_winners` ADD CONSTRAINT `cfop_award_winners_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_award_nominees_year_idx` ON `cfop_award_nominees` (`year`,`category`);--> statement-breakpoint
CREATE INDEX `cfop_award_votes_voter_idx` ON `cfop_award_votes` (`voterId`);--> statement-breakpoint
CREATE INDEX `cfop_award_votes_nominee_idx` ON `cfop_award_votes` (`nomineeId`);--> statement-breakpoint
CREATE INDEX `cfop_award_winners_year_idx` ON `cfop_award_winners` (`year`);--> statement-breakpoint
CREATE INDEX `cfop_award_winners_account_idx` ON `cfop_award_winners` (`accountId`);