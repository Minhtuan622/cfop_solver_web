CREATE TABLE `cfop_feed_comment_likes` (
	`commentId` int NOT NULL,
	`accountId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_feed_comment_likes_pk` PRIMARY KEY(`commentId`,`accountId`)
);
--> statement-breakpoint
ALTER TABLE `cfop_accounts` ADD `pinnedPostId` int;--> statement-breakpoint
ALTER TABLE `cfop_feed_comments` ADD `parentId` int;--> statement-breakpoint
ALTER TABLE `cfop_feed_comments` ADD `likeCount` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `cfop_feed_comment_likes` ADD CONSTRAINT `cfop_feed_comment_likes_commentId_cfop_feed_comments_id_fk` FOREIGN KEY (`commentId`) REFERENCES `cfop_feed_comments`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_feed_comment_likes` ADD CONSTRAINT `cfop_feed_comment_likes_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_feed_comment_likes_account_idx` ON `cfop_feed_comment_likes` (`accountId`);--> statement-breakpoint
ALTER TABLE `cfop_feed_comments` ADD CONSTRAINT `cfop_feed_comments_parent_fk` FOREIGN KEY (`parentId`) REFERENCES `cfop_feed_comments`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_feed_comments_parent_idx` ON `cfop_feed_comments` (`parentId`);