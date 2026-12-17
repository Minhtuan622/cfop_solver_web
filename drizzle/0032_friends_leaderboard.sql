CREATE TABLE `cfop_personal_best_syncs` (
	`accountId` int NOT NULL,
	`revision` int NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `cfop_personal_best_syncs_accountId` PRIMARY KEY(`accountId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_personal_bests` (
	`accountId` int NOT NULL,
	`eventId` varchar(10) NOT NULL,
	`singleMs` int,
	`singleSourceIds` json,
	`averageMs` int,
	`averageSourceIds` json,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `cfop_personal_bests_pk` PRIMARY KEY(`accountId`,`eventId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_room_invites` (
	`id` int AUTO_INCREMENT NOT NULL,
	`roomId` int NOT NULL,
	`fromAccountId` int NOT NULL,
	`toAccountId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`dismissedAt` timestamp,
	CONSTRAINT `cfop_room_invites_id` PRIMARY KEY(`id`),
	CONSTRAINT `cfop_room_invites_room_to_unique` UNIQUE(`roomId`,`toAccountId`)
);
--> statement-breakpoint
ALTER TABLE `cfop_personal_best_syncs` ADD CONSTRAINT `cfop_personal_best_syncs_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_personal_bests` ADD CONSTRAINT `cfop_personal_bests_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_room_invites` ADD CONSTRAINT `cfop_room_invites_roomId_cfop_competition_rooms_id_fk` FOREIGN KEY (`roomId`) REFERENCES `cfop_competition_rooms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_room_invites` ADD CONSTRAINT `cfop_room_invites_fromAccountId_cfop_accounts_id_fk` FOREIGN KEY (`fromAccountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_room_invites` ADD CONSTRAINT `cfop_room_invites_toAccountId_cfop_accounts_id_fk` FOREIGN KEY (`toAccountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_personal_bests_event_idx` ON `cfop_personal_bests` (`eventId`);--> statement-breakpoint
CREATE INDEX `cfop_room_invites_to_idx` ON `cfop_room_invites` (`toAccountId`,`createdAt`);