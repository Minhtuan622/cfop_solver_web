CREATE TABLE `cfop_ranked_tickets` (
	`id` varchar(36) NOT NULL,
	`intentId` varchar(36) NOT NULL,
	`offerId` varchar(64),
	`roomId` int NOT NULL,
	`accountA` int,
	`accountB` int,
	`seasonId` varchar(80) NOT NULL,
	`rules` varchar(40) NOT NULL,
	`origin` enum('matchmaker') NOT NULL,
	`createdAt` bigint NOT NULL,
	CONSTRAINT `cfop_ranked_tickets_id` PRIMARY KEY(`id`),
	CONSTRAINT `cfop_ranked_tickets_intentId_unique` UNIQUE(`intentId`),
	CONSTRAINT `cfop_ranked_tickets_offerId_unique` UNIQUE(`offerId`),
	CONSTRAINT `cfop_ranked_tickets_roomId_unique` UNIQUE(`roomId`)
) ENGINE=InnoDB;
--> statement-breakpoint
ALTER TABLE `cfop_ranked_tickets` ADD CONSTRAINT `cfop_ranked_tickets_offerId_cfop_ranked_offers_id_fk` FOREIGN KEY (`offerId`) REFERENCES `cfop_ranked_offers`(`id`) ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `cfop_ranked_tickets` ADD CONSTRAINT `cfop_ranked_tickets_roomId_cfop_competition_rooms_id_fk` FOREIGN KEY (`roomId`) REFERENCES `cfop_competition_rooms`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `cfop_ranked_tickets` ADD CONSTRAINT `cfop_ranked_tickets_accountA_cfop_accounts_id_fk` FOREIGN KEY (`accountA`) REFERENCES `cfop_accounts`(`id`) ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `cfop_ranked_tickets` ADD CONSTRAINT `cfop_ranked_tickets_accountB_cfop_accounts_id_fk` FOREIGN KEY (`accountB`) REFERENCES `cfop_accounts`(`id`) ON DELETE set null ON UPDATE no action;
