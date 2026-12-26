CREATE TABLE `cfop_club_people` (
	`id` int AUTO_INCREMENT NOT NULL,
	`compId` int NOT NULL,
	`name` varchar(40) NOT NULL,
	CONSTRAINT `cfop_club_people_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `cfop_club_results` (
	`compId` int NOT NULL,
	`competitorId` int NOT NULL,
	`eventId` varchar(8) NOT NULL,
	`attempts` varchar(200) NOT NULL,
	CONSTRAINT `cfop_club_results_pk` PRIMARY KEY(`competitorId`,`eventId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_club_comps` (
	`id` int AUTO_INCREMENT NOT NULL,
	`groupId` int NOT NULL,
	`name` varchar(80) NOT NULL,
	`heldOn` varchar(10) NOT NULL,
	`events` varchar(800) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_club_comps_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `cfop_club_people` ADD CONSTRAINT `cfop_club_people_compId_cfop_club_comps_id_fk` FOREIGN KEY (`compId`) REFERENCES `cfop_club_comps`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_club_results` ADD CONSTRAINT `cfop_club_results_compId_cfop_club_comps_id_fk` FOREIGN KEY (`compId`) REFERENCES `cfop_club_comps`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_club_results` ADD CONSTRAINT `cfop_club_results_competitorId_cfop_club_people_id_fk` FOREIGN KEY (`competitorId`) REFERENCES `cfop_club_people`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_club_comps` ADD CONSTRAINT `cfop_club_comps_groupId_cfop_groups_id_fk` FOREIGN KEY (`groupId`) REFERENCES `cfop_groups`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_club_people_comp_idx` ON `cfop_club_people` (`compId`);--> statement-breakpoint
CREATE INDEX `cfop_club_results_comp_idx` ON `cfop_club_results` (`compId`);--> statement-breakpoint
CREATE INDEX `cfop_club_comps_group_idx` ON `cfop_club_comps` (`groupId`,`heldOn`);