CREATE TABLE `cfop_group_invites` (
	`id` int AUTO_INCREMENT NOT NULL,
	`groupId` int NOT NULL,
	`fromAccountId` int NOT NULL,
	`toAccountId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_group_invites_id` PRIMARY KEY(`id`),
	CONSTRAINT `cfop_group_invites_group_to_unique` UNIQUE(`groupId`,`toAccountId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_group_members` (
	`groupId` int NOT NULL,
	`accountId` int NOT NULL,
	`role` varchar(8) NOT NULL DEFAULT 'member',
	`joinedAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_group_members_pk` PRIMARY KEY(`groupId`,`accountId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_groups` (
	`id` int AUTO_INCREMENT NOT NULL,
	`name` varchar(60) NOT NULL,
	`description` varchar(300) NOT NULL DEFAULT '',
	`joinPolicy` varchar(8) NOT NULL DEFAULT 'open',
	`ownerId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `cfop_groups_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `cfop_feed_posts` ADD `groupId` int;--> statement-breakpoint
ALTER TABLE `cfop_group_invites` ADD CONSTRAINT `cfop_group_invites_groupId_cfop_groups_id_fk` FOREIGN KEY (`groupId`) REFERENCES `cfop_groups`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_group_invites` ADD CONSTRAINT `cfop_group_invites_fromAccountId_cfop_accounts_id_fk` FOREIGN KEY (`fromAccountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_group_invites` ADD CONSTRAINT `cfop_group_invites_toAccountId_cfop_accounts_id_fk` FOREIGN KEY (`toAccountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_group_members` ADD CONSTRAINT `cfop_group_members_groupId_cfop_groups_id_fk` FOREIGN KEY (`groupId`) REFERENCES `cfop_groups`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_group_members` ADD CONSTRAINT `cfop_group_members_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_groups` ADD CONSTRAINT `cfop_groups_ownerId_cfop_accounts_id_fk` FOREIGN KEY (`ownerId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_group_invites_to_idx` ON `cfop_group_invites` (`toAccountId`,`createdAt`);--> statement-breakpoint
CREATE INDEX `cfop_group_members_account_idx` ON `cfop_group_members` (`accountId`);--> statement-breakpoint
CREATE INDEX `cfop_groups_owner_idx` ON `cfop_groups` (`ownerId`);--> statement-breakpoint
CREATE INDEX `cfop_groups_name_idx` ON `cfop_groups` (`name`);--> statement-breakpoint
ALTER TABLE `cfop_feed_posts` ADD CONSTRAINT `cfop_feed_posts_groupId_cfop_groups_id_fk` FOREIGN KEY (`groupId`) REFERENCES `cfop_groups`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_feed_posts_group_idx` ON `cfop_feed_posts` (`groupId`,`id`);