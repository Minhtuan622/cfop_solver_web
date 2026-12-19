CREATE TABLE `cfop_feed_hidden_posts` (
	`accountId` int NOT NULL,
	`postId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_feed_hidden_posts_pk` PRIMARY KEY(`accountId`,`postId`)
);
--> statement-breakpoint
ALTER TABLE `cfop_feed_hidden_posts` ADD CONSTRAINT `cfop_feed_hidden_posts_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_feed_hidden_posts` ADD CONSTRAINT `cfop_feed_hidden_posts_postId_cfop_feed_posts_id_fk` FOREIGN KEY (`postId`) REFERENCES `cfop_feed_posts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_feed_hidden_posts_post_idx` ON `cfop_feed_hidden_posts` (`postId`);