CREATE TABLE `cfop_social_blocks` (
	`blockerId` int NOT NULL,
	`blockedId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_social_blocks_pk` PRIMARY KEY(`blockerId`,`blockedId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_social_follows` (
	`followerId` int NOT NULL,
	`followeeId` int NOT NULL,
	`pending` boolean NOT NULL DEFAULT false,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_social_follows_pk` PRIMARY KEY(`followerId`,`followeeId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_social_friend_requests` (
	`fromId` int NOT NULL,
	`toId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_social_friend_requests_pk` PRIMARY KEY(`fromId`,`toId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_social_friendships` (
	`accountId` int NOT NULL,
	`friendId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_social_friendships_pk` PRIMARY KEY(`accountId`,`friendId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_social_reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`reporterId` int,
	`targetType` varchar(16) NOT NULL,
	`targetId` int NOT NULL,
	`reason` varchar(24) NOT NULL,
	`details` varchar(500) NOT NULL DEFAULT '',
	`status` varchar(16) NOT NULL DEFAULT 'open',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`resolvedAt` timestamp,
	CONSTRAINT `cfop_social_reports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `cfop_accounts` ADD `province` varchar(64) DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `cfop_accounts` ADD `isPrivate` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `cfop_accounts` ADD `messagePolicy` varchar(16) DEFAULT 'friends' NOT NULL;--> statement-breakpoint
ALTER TABLE `cfop_accounts` ADD `activityVisibility` varchar(16) DEFAULT 'everyone' NOT NULL;--> statement-breakpoint
ALTER TABLE `cfop_social_blocks` ADD CONSTRAINT `cfop_social_blocks_blockerId_cfop_accounts_id_fk` FOREIGN KEY (`blockerId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_social_blocks` ADD CONSTRAINT `cfop_social_blocks_blockedId_cfop_accounts_id_fk` FOREIGN KEY (`blockedId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_social_follows` ADD CONSTRAINT `cfop_social_follows_followerId_cfop_accounts_id_fk` FOREIGN KEY (`followerId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_social_follows` ADD CONSTRAINT `cfop_social_follows_followeeId_cfop_accounts_id_fk` FOREIGN KEY (`followeeId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_social_friend_requests` ADD CONSTRAINT `cfop_social_friend_requests_fromId_cfop_accounts_id_fk` FOREIGN KEY (`fromId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_social_friend_requests` ADD CONSTRAINT `cfop_social_friend_requests_toId_cfop_accounts_id_fk` FOREIGN KEY (`toId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_social_friendships` ADD CONSTRAINT `cfop_social_friendships_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_social_friendships` ADD CONSTRAINT `cfop_social_friendships_friendId_cfop_accounts_id_fk` FOREIGN KEY (`friendId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_social_reports` ADD CONSTRAINT `cfop_social_reports_reporterId_cfop_accounts_id_fk` FOREIGN KEY (`reporterId`) REFERENCES `cfop_accounts`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_social_blocks_blocked_idx` ON `cfop_social_blocks` (`blockedId`);--> statement-breakpoint
CREATE INDEX `cfop_social_follows_followee_idx` ON `cfop_social_follows` (`followeeId`,`pending`);--> statement-breakpoint
CREATE INDEX `cfop_social_friend_requests_to_idx` ON `cfop_social_friend_requests` (`toId`);--> statement-breakpoint
CREATE INDEX `cfop_social_reports_status_idx` ON `cfop_social_reports` (`status`,`createdAt`);--> statement-breakpoint
CREATE INDEX `cfop_social_reports_target_idx` ON `cfop_social_reports` (`targetType`,`targetId`);