DROP TABLE IF EXISTS `cfop_algorithm_adoptions`;--> statement-breakpoint
DROP TABLE IF EXISTS `cfop_algorithm_submissions`;--> statement-breakpoint
CREATE TABLE `cfop_algorithm_adoptions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`accountId` int NOT NULL,
	`caseId` varchar(64) NOT NULL,
	`submissionId` int NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `cfop_algorithm_adoptions_id` PRIMARY KEY(`id`),
	CONSTRAINT `cfop_algorithm_adoptions_account_case_unique` UNIQUE(`accountId`,`caseId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_algorithm_submissions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`caseId` varchar(64) NOT NULL,
	`algorithm` varchar(600) NOT NULL,
	`algorithmKey` varchar(64) NOT NULL,
	`accountId` int NOT NULL,
	`status` enum('approved','hidden') NOT NULL DEFAULT 'approved',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_algorithm_submissions_id` PRIMARY KEY(`id`),
	CONSTRAINT `cfop_algorithm_submissions_case_key_unique` UNIQUE(`caseId`,`algorithmKey`)
);
--> statement-breakpoint
ALTER TABLE `cfop_algorithm_adoptions` ADD CONSTRAINT `cfop_algorithm_adoptions_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_algorithm_adoptions` ADD CONSTRAINT `cfop_algo_adoptions_submission_fk` FOREIGN KEY (`submissionId`) REFERENCES `cfop_algorithm_submissions`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_algorithm_submissions` ADD CONSTRAINT `cfop_algorithm_submissions_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_algorithm_adoptions_submission_idx` ON `cfop_algorithm_adoptions` (`submissionId`);--> statement-breakpoint
CREATE INDEX `cfop_algorithm_submissions_account_idx` ON `cfop_algorithm_submissions` (`accountId`,`createdAt`);