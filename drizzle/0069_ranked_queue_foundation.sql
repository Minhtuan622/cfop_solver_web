CREATE TABLE `cfop_ranked_guard` (
	`id` int NOT NULL,
	CONSTRAINT `cfop_ranked_guard_id` PRIMARY KEY(`id`)
) ENGINE=InnoDB;
--> statement-breakpoint
CREATE TABLE `cfop_ranked_offers` (
	`id` varchar(64) NOT NULL,
	`accountA` int NOT NULL,
	`accountB` int NOT NULL,
	`createdAt` bigint NOT NULL,
	`acceptBy` bigint NOT NULL,
	`state` enum('pending','ticketed','cancelled','expired') NOT NULL,
	`proposal` json NOT NULL,
	`acceptances` json NOT NULL,
	`ticketIntentId` varchar(36),
	CONSTRAINT `cfop_ranked_offers_id` PRIMARY KEY(`id`),
	CONSTRAINT `cfop_ranked_offers_ticketIntentId_unique` UNIQUE(`ticketIntentId`)
) ENGINE=InnoDB;
--> statement-breakpoint
ALTER TABLE `cfop_ranked_offers` ADD CONSTRAINT `cfop_ranked_offers_accountA_cfop_accounts_id_fk` FOREIGN KEY (`accountA`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE `cfop_ranked_offers` ADD CONSTRAINT `cfop_ranked_offers_accountB_cfop_accounts_id_fk` FOREIGN KEY (`accountB`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX `cfop_ranked_offers_a_idx` ON `cfop_ranked_offers` (`accountA`,`state`,`createdAt`);
--> statement-breakpoint
CREATE INDEX `cfop_ranked_offers_b_idx` ON `cfop_ranked_offers` (`accountB`,`state`,`createdAt`);
--> statement-breakpoint
CREATE INDEX `cfop_ranked_offers_expiry_idx` ON `cfop_ranked_offers` (`state`,`acceptBy`);
--> statement-breakpoint
CREATE TABLE `cfop_ranked_queue` (
	`accountId` int NOT NULL,
	`requestId` varchar(36) NOT NULL,
	`generation` int NOT NULL,
	`seasonId` varchar(80) NOT NULL,
	`enqueuedAt` bigint NOT NULL,
	`expiresAt` bigint NOT NULL,
	`state` enum('queued','reserved','cancelled') NOT NULL,
	`reservationId` varchar(64),
	CONSTRAINT `cfop_ranked_queue_accountId` PRIMARY KEY(`accountId`),
	CONSTRAINT `cfop_ranked_queue_requestId_unique` UNIQUE(`requestId`)
) ENGINE=InnoDB;
--> statement-breakpoint
ALTER TABLE `cfop_ranked_queue` ADD CONSTRAINT `cfop_ranked_queue_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX `cfop_ranked_queue_state_age_idx` ON `cfop_ranked_queue` (`seasonId`,`state`,`enqueuedAt`,`accountId`);
--> statement-breakpoint
INSERT INTO `cfop_ranked_guard` (`id`) VALUES (1);
