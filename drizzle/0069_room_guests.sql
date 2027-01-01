CREATE TABLE `cfop_competition_guests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`roomId` int NOT NULL,
	`tokenHash` varchar(64) NOT NULL,
	`nickname` varchar(24) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_competition_guests_id` PRIMARY KEY(`id`),
	CONSTRAINT `cfop_competition_guests_room_token_unique` UNIQUE(`roomId`,`tokenHash`)
);
--> statement-breakpoint
ALTER TABLE `cfop_competition_rooms` ADD `allowGuests` boolean DEFAULT true NOT NULL;
--> statement-breakpoint
ALTER TABLE `cfop_competition_members` MODIFY COLUMN `accountId` int;
--> statement-breakpoint
ALTER TABLE `cfop_competition_members` ADD `guestId` int;
--> statement-breakpoint
ALTER TABLE `cfop_competition_results` MODIFY COLUMN `accountId` int;
--> statement-breakpoint
ALTER TABLE `cfop_competition_results` ADD `guestId` int;
--> statement-breakpoint
ALTER TABLE `cfop_competition_messages` MODIFY COLUMN `accountId` int;
--> statement-breakpoint
ALTER TABLE `cfop_competition_messages` ADD `guestId` int;
--> statement-breakpoint
ALTER TABLE `cfop_competition_members` ADD CONSTRAINT `cfop_competition_members_room_guest_unique` UNIQUE(`roomId`,`guestId`);
--> statement-breakpoint
ALTER TABLE `cfop_competition_results` ADD CONSTRAINT `cfop_competition_results_round_guest_unique` UNIQUE(`roundId`,`guestId`);
--> statement-breakpoint
ALTER TABLE `cfop_competition_guests` ADD CONSTRAINT `cfop_competition_guests_roomId_cfop_competition_rooms_id_fk` FOREIGN KEY (`roomId`) REFERENCES `cfop_competition_rooms`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `cfop_competition_members` ADD CONSTRAINT `cfop_competition_members_guestId_cfop_competition_guests_id_fk` FOREIGN KEY (`guestId`) REFERENCES `cfop_competition_guests`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `cfop_competition_results` ADD CONSTRAINT `cfop_competition_results_guestId_cfop_competition_guests_id_fk` FOREIGN KEY (`guestId`) REFERENCES `cfop_competition_guests`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `cfop_competition_messages` ADD CONSTRAINT `cfop_competition_messages_guestId_cfop_competition_guests_id_fk` FOREIGN KEY (`guestId`) REFERENCES `cfop_competition_guests`(`id`) ON DELETE cascade ON UPDATE no action;
