CREATE TABLE `cfop_conversation_mutes` (
	`conversationId` int NOT NULL,
	`accountId` int NOT NULL,
	`mutedUntil` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_conversation_mutes_conversationId_accountId_pk` PRIMARY KEY(`conversationId`,`accountId`)
);
--> statement-breakpoint
ALTER TABLE `cfop_conversation_mutes` ADD CONSTRAINT `cfop_conversation_mutes_conversationId_cfop_conversations_id_fk` FOREIGN KEY (`conversationId`) REFERENCES `cfop_conversations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_conversation_mutes` ADD CONSTRAINT `cfop_conversation_mutes_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_conversation_mutes_account_idx` ON `cfop_conversation_mutes` (`accountId`);