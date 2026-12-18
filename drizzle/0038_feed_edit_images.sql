CREATE TABLE `cfop_feed_post_images` (
	`id` int AUTO_INCREMENT NOT NULL,
	`postId` int NOT NULL,
	`position` int NOT NULL,
	`token` varchar(32) NOT NULL,
	`image` mediumtext NOT NULL,
	`width` int NOT NULL,
	`height` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_feed_post_images_id` PRIMARY KEY(`id`),
	CONSTRAINT `cfop_feed_post_images_token_unique` UNIQUE(`token`)
);
--> statement-breakpoint
ALTER TABLE `cfop_feed_comments` ADD `editedAt` timestamp;--> statement-breakpoint
ALTER TABLE `cfop_feed_posts` ADD `editedAt` timestamp;--> statement-breakpoint
ALTER TABLE `cfop_feed_post_images` ADD CONSTRAINT `cfop_feed_post_images_postId_cfop_feed_posts_id_fk` FOREIGN KEY (`postId`) REFERENCES `cfop_feed_posts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_feed_post_images_post_idx` ON `cfop_feed_post_images` (`postId`,`position`);