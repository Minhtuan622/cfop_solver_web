CREATE TABLE `cfop_message_pins` (
	`messageId` int NOT NULL,
	`conversationId` int NOT NULL,
	`pinnedBy` int NOT NULL,
	`pinnedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_message_pins_messageId` PRIMARY KEY(`messageId`)
);
--> statement-breakpoint
ALTER TABLE `cfop_message_pins` ADD CONSTRAINT `cfop_message_pins_messageId_cfop_messages_id_fk` FOREIGN KEY (`messageId`) REFERENCES `cfop_messages`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_message_pins` ADD CONSTRAINT `cfop_message_pins_conversationId_cfop_conversations_id_fk` FOREIGN KEY (`conversationId`) REFERENCES `cfop_conversations`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_message_pins` ADD CONSTRAINT `cfop_message_pins_pinnedBy_cfop_accounts_id_fk` FOREIGN KEY (`pinnedBy`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_message_pins_conversation_idx` ON `cfop_message_pins` (`conversationId`,`pinnedAt`);