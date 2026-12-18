CREATE TABLE `cfop_message_images` (
	`id` int AUTO_INCREMENT NOT NULL,
	`messageId` int NOT NULL,
	`token` varchar(32) NOT NULL,
	`image` mediumtext NOT NULL,
	`width` int NOT NULL,
	`height` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_message_images_id` PRIMARY KEY(`id`),
	CONSTRAINT `cfop_message_images_messageId_unique` UNIQUE(`messageId`),
	CONSTRAINT `cfop_message_images_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
ALTER TABLE `cfop_messages` ADD `recalledAt` timestamp;--> statement-breakpoint
ALTER TABLE `cfop_message_images` ADD CONSTRAINT `cfop_message_images_messageId_cfop_messages_id_fk` FOREIGN KEY (`messageId`) REFERENCES `cfop_messages`(`id`) ON DELETE cascade ON UPDATE no action;