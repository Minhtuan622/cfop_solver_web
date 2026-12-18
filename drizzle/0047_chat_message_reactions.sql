CREATE TABLE `cfop_message_reactions` (
	`messageId` int NOT NULL,
	`accountId` int NOT NULL,
	`reaction` varchar(8) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_message_reactions_pk` PRIMARY KEY(`messageId`,`accountId`)
);
--> statement-breakpoint
ALTER TABLE `cfop_message_reactions` ADD CONSTRAINT `cfop_message_reactions_messageId_cfop_messages_id_fk` FOREIGN KEY (`messageId`) REFERENCES `cfop_messages`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_message_reactions` ADD CONSTRAINT `cfop_message_reactions_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_message_reactions_account_idx` ON `cfop_message_reactions` (`accountId`);