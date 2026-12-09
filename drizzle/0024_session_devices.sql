ALTER TABLE `cfop_account_sessions` ADD `deviceType` varchar(16) DEFAULT 'desktop' NOT NULL;--> statement-breakpoint
ALTER TABLE `cfop_account_sessions` ADD `clientKind` varchar(8) DEFAULT 'web' NOT NULL;--> statement-breakpoint
ALTER TABLE `cfop_account_sessions` ADD `os` varchar(32) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `cfop_account_sessions` ADD `browser` varchar(32) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `cfop_account_sessions` ADD `ipMasked` varchar(48) DEFAULT '' NOT NULL;