CREATE TABLE `cfop_feed_post_tags` (
	`tag` varchar(40) NOT NULL,
	`postId` int NOT NULL,
	CONSTRAINT `cfop_feed_post_tags_pk` PRIMARY KEY(`tag`,`postId`)
);
--> statement-breakpoint
CREATE TABLE `cfop_feed_saves` (
	`accountId` int NOT NULL,
	`postId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_feed_saves_pk` PRIMARY KEY(`accountId`,`postId`)
);
--> statement-breakpoint
ALTER TABLE `cfop_feed_post_tags` ADD CONSTRAINT `cfop_feed_post_tags_postId_cfop_feed_posts_id_fk` FOREIGN KEY (`postId`) REFERENCES `cfop_feed_posts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_feed_saves` ADD CONSTRAINT `cfop_feed_saves_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_feed_saves` ADD CONSTRAINT `cfop_feed_saves_postId_cfop_feed_posts_id_fk` FOREIGN KEY (`postId`) REFERENCES `cfop_feed_posts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_feed_post_tags_post_idx` ON `cfop_feed_post_tags` (`postId`);--> statement-breakpoint
CREATE INDEX `cfop_feed_saves_post_idx` ON `cfop_feed_saves` (`postId`);