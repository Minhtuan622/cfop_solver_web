ALTER TABLE `cfop_algorithm_submissions` DROP FOREIGN KEY `cfop_algorithm_submissions_accountId_cfop_accounts_id_fk`;
--> statement-breakpoint
ALTER TABLE `cfop_algorithm_submissions` MODIFY COLUMN `accountId` int;--> statement-breakpoint
ALTER TABLE `cfop_algorithm_submissions` ADD CONSTRAINT `cfop_algorithm_submissions_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE set null ON UPDATE no action;