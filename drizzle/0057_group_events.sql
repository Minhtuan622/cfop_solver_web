CREATE TABLE `cfop_group_event_rsvps` (
	`eventId` int NOT NULL,
	`accountId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_group_event_rsvps_pk` PRIMARY KEY(`eventId`,`accountId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_group_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`groupId` int NOT NULL,
	`creatorId` int NOT NULL,
	`title` varchar(80) NOT NULL,
	`place` varchar(120) NOT NULL DEFAULT '',
	`startsAt` timestamp NOT NULL,
	`goingCount` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_group_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `cfop_group_event_rsvps` ADD CONSTRAINT `cfop_group_event_rsvps_eventId_cfop_group_events_id_fk` FOREIGN KEY (`eventId`) REFERENCES `cfop_group_events`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_group_event_rsvps` ADD CONSTRAINT `cfop_group_event_rsvps_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_group_events` ADD CONSTRAINT `cfop_group_events_groupId_cfop_groups_id_fk` FOREIGN KEY (`groupId`) REFERENCES `cfop_groups`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_group_events` ADD CONSTRAINT `cfop_group_events_creatorId_cfop_accounts_id_fk` FOREIGN KEY (`creatorId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_group_event_rsvps_account_idx` ON `cfop_group_event_rsvps` (`accountId`);--> statement-breakpoint
CREATE INDEX `cfop_group_events_group_starts_idx` ON `cfop_group_events` (`groupId`,`startsAt`);--> statement-breakpoint
CREATE INDEX `cfop_group_events_creator_idx` ON `cfop_group_events` (`creatorId`);