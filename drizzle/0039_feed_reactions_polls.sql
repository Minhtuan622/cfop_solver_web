CREATE TABLE `cfop_feed_poll_options` (
	`id` int AUTO_INCREMENT NOT NULL,
	`postId` int NOT NULL,
	`position` int NOT NULL,
	`label` varchar(80) NOT NULL,
	`voteCount` int NOT NULL DEFAULT 0,
	CONSTRAINT `cfop_feed_poll_options_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `cfop_feed_poll_votes` (
	`postId` int NOT NULL,
	`accountId` int NOT NULL,
	`optionId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_feed_poll_votes_pk` PRIMARY KEY(`postId`,`accountId`)
);
--> statement-breakpoint
ALTER TABLE `cfop_feed_likes` ADD `reaction` varchar(8) DEFAULT 'like' NOT NULL;--> statement-breakpoint
ALTER TABLE `cfop_feed_posts` ADD `likeCount` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `cfop_feed_posts` ADD `hahaCount` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `cfop_feed_posts` ADD `wowCount` int DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `cfop_feed_poll_options` ADD CONSTRAINT `cfop_feed_poll_options_postId_cfop_feed_posts_id_fk` FOREIGN KEY (`postId`) REFERENCES `cfop_feed_posts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_feed_poll_votes` ADD CONSTRAINT `cfop_feed_poll_votes_postId_cfop_feed_posts_id_fk` FOREIGN KEY (`postId`) REFERENCES `cfop_feed_posts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_feed_poll_votes` ADD CONSTRAINT `cfop_feed_poll_votes_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `cfop_feed_poll_votes` ADD CONSTRAINT `cfop_feed_poll_votes_optionId_cfop_feed_poll_options_id_fk` FOREIGN KEY (`optionId`) REFERENCES `cfop_feed_poll_options`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_feed_poll_options_post_idx` ON `cfop_feed_poll_options` (`postId`,`position`);--> statement-breakpoint
CREATE INDEX `cfop_feed_poll_votes_account_idx` ON `cfop_feed_poll_votes` (`accountId`);--> statement-breakpoint
UPDATE `cfop_feed_posts` SET `likeCount` = (SELECT count(*) FROM `cfop_feed_likes` WHERE `cfop_feed_likes`.`postId` = `cfop_feed_posts`.`id`);