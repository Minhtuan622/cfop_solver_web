CREATE TABLE `cfop_feed_comments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`postId` int NOT NULL,
	`accountId` int NOT NULL,
	`content` varchar(500) NOT NULL,
	`hiddenAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_feed_comments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `cfop_feed_likes` (
	`postId` int NOT NULL,
	`accountId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_feed_likes_pk` PRIMARY KEY(`postId`,`accountId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_feed_posts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`accountId` int NOT NULL,
	`kind` varchar(16) NOT NULL,
	`details` json,
	`text` varchar(500) NOT NULL DEFAULT '',
	`dedupeKey` varchar(80),
	`hiddenAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_feed_posts_id` PRIMARY KEY(`id`),
	CONSTRAINT `cfop_feed_posts_dedupe_unique` UNIQUE(`accountId`,`dedupeKey`)
);
--> statement-breakpoint
ALTER TABLE `cfop_accounts` ADD `autoPostAchievements` boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `cfop_feed_comments` ADD CONSTRAINT `cfop_feed_comments_postId_cfop_feed_posts_id_fk` FOREIGN KEY (`postId`) REFERENCES `cfop_feed_posts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_feed_comments` ADD CONSTRAINT `cfop_feed_comments_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_feed_likes` ADD CONSTRAINT `cfop_feed_likes_postId_cfop_feed_posts_id_fk` FOREIGN KEY (`postId`) REFERENCES `cfop_feed_posts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_feed_likes` ADD CONSTRAINT `cfop_feed_likes_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_feed_posts` ADD CONSTRAINT `cfop_feed_posts_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_feed_comments_post_idx` ON `cfop_feed_comments` (`postId`,`id`);--> statement-breakpoint
CREATE INDEX `cfop_feed_comments_account_idx` ON `cfop_feed_comments` (`accountId`);--> statement-breakpoint
CREATE INDEX `cfop_feed_likes_account_idx` ON `cfop_feed_likes` (`accountId`);--> statement-breakpoint
CREATE INDEX `cfop_feed_posts_account_idx` ON `cfop_feed_posts` (`accountId`,`id`);