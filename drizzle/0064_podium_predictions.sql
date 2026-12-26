CREATE TABLE `cfop_podium_contests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`competitionId` varchar(40) NOT NULL,
	`name` varchar(120) NOT NULL,
	`startDate` varchar(10) NOT NULL,
	`endDate` varchar(10) NOT NULL,
	`lockAt` bigint NOT NULL,
	`settledAt` bigint,
	CONSTRAINT `cfop_podium_contests_id` PRIMARY KEY(`id`),
	CONSTRAINT `cfop_podium_contests_competitionId_unique` UNIQUE(`competitionId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_podium_picks` (
	`contestId` int NOT NULL,
	`eventId` varchar(8) NOT NULL,
	`accountId` int NOT NULL,
	`picks` varchar(600) NOT NULL,
	`points` int,
	`perfect` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_podium_picks_pk` PRIMARY KEY(`contestId`,`eventId`,`accountId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_podium_results` (
	`contestId` int NOT NULL,
	`eventId` varchar(8) NOT NULL,
	`podium` varchar(900) NOT NULL,
	`scoredAt` bigint NOT NULL,
	CONSTRAINT `cfop_podium_results_pk` PRIMARY KEY(`contestId`,`eventId`)
);
--> statement-breakpoint
ALTER TABLE `cfop_podium_picks` ADD CONSTRAINT `cfop_podium_picks_contestId_cfop_podium_contests_id_fk` FOREIGN KEY (`contestId`) REFERENCES `cfop_podium_contests`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_podium_picks` ADD CONSTRAINT `cfop_podium_picks_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_podium_results` ADD CONSTRAINT `cfop_podium_results_contestId_cfop_podium_contests_id_fk` FOREIGN KEY (`contestId`) REFERENCES `cfop_podium_contests`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_podium_contests_open_idx` ON `cfop_podium_contests` (`settledAt`,`lockAt`);--> statement-breakpoint
CREATE INDEX `cfop_podium_picks_account_idx` ON `cfop_podium_picks` (`accountId`);