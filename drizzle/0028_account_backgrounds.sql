CREATE TABLE `cfop_account_backgrounds` (
	`accountId` int NOT NULL,
	`image` mediumtext NOT NULL,
	`updatedAt` bigint NOT NULL,
	CONSTRAINT `cfop_account_backgrounds_accountId` PRIMARY KEY(`accountId`)
);
--> statement-breakpoint
ALTER TABLE `cfop_account_backgrounds` ADD CONSTRAINT `cfop_account_backgrounds_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;