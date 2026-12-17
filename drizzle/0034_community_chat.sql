CREATE TABLE `cfop_conversation_reads` (
	`conversationId` int NOT NULL,
	`accountId` int NOT NULL,
	`lastReadMessageId` int NOT NULL DEFAULT 0,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `cfop_conversation_reads_conversationId_accountId_pk` PRIMARY KEY(`conversationId`,`accountId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_conversations` (
	`id` int AUTO_INCREMENT NOT NULL,
	`kind` varchar(8) NOT NULL,
	`accountA` int,
	`accountB` int,
	`groupId` int,
	`lastMessageAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_conversations_id` PRIMARY KEY(`id`),
	CONSTRAINT `cfop_conversations_pair_unique` UNIQUE(`accountA`,`accountB`),
	CONSTRAINT `cfop_conversations_group_unique` UNIQUE(`groupId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_messages` (
	`id` int AUTO_INCREMENT NOT NULL,
	`conversationId` int NOT NULL,
	`accountId` int NOT NULL,
	`content` varchar(1000) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `cfop_conversation_reads` ADD CONSTRAINT `cfop_conversation_reads_conversationId_cfop_conversations_id_fk` FOREIGN KEY (`conversationId`) REFERENCES `cfop_conversations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_conversation_reads` ADD CONSTRAINT `cfop_conversation_reads_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_conversations` ADD CONSTRAINT `cfop_conversations_accountA_cfop_accounts_id_fk` FOREIGN KEY (`accountA`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_conversations` ADD CONSTRAINT `cfop_conversations_accountB_cfop_accounts_id_fk` FOREIGN KEY (`accountB`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_conversations` ADD CONSTRAINT `cfop_conversations_groupId_cfop_groups_id_fk` FOREIGN KEY (`groupId`) REFERENCES `cfop_groups`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_messages` ADD CONSTRAINT `cfop_messages_conversationId_cfop_conversations_id_fk` FOREIGN KEY (`conversationId`) REFERENCES `cfop_conversations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_messages` ADD CONSTRAINT `cfop_messages_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_conversation_reads_account_idx` ON `cfop_conversation_reads` (`accountId`);--> statement-breakpoint
CREATE INDEX `cfop_conversations_b_idx` ON `cfop_conversations` (`accountB`);--> statement-breakpoint
CREATE INDEX `cfop_messages_conversation_idx` ON `cfop_messages` (`conversationId`,`id`);--> statement-breakpoint
CREATE INDEX `cfop_messages_account_idx` ON `cfop_messages` (`accountId`,`createdAt`);