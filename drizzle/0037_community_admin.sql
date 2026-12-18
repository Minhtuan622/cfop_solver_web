ALTER TABLE `cfop_accounts` ADD `lockedAt` timestamp;--> statement-breakpoint
ALTER TABLE `cfop_accounts` ADD `lockReason` varchar(200) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `cfop_social_reports` ADD `resolvedBy` int;--> statement-breakpoint
ALTER TABLE `cfop_social_reports` ADD `resolution` varchar(16) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `cfop_social_reports` ADD CONSTRAINT `cfop_social_reports_resolvedBy_cfop_accounts_id_fk` FOREIGN KEY (`resolvedBy`) REFERENCES `cfop_accounts`(`id`) ON DELETE set null ON UPDATE no action;