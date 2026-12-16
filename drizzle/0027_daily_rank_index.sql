CREATE TABLE `cfop_daily_week_bests` (
	`id` int AUTO_INCREMENT NOT NULL,
	`accountId` int NOT NULL,
	`weekStart` varchar(10) NOT NULL,
	`eventId` varchar(16) NOT NULL,
	`bestMs` int NOT NULL,
	`days` int NOT NULL DEFAULT 1,
	CONSTRAINT `cfop_daily_week_bests_id` PRIMARY KEY(`id`),
	CONSTRAINT `cfop_daily_week_bests_account_week_event_unique` UNIQUE(`accountId`,`weekStart`,`eventId`)
);
--> statement-breakpoint
DROP INDEX `cfop_daily_results_day_event_idx` ON `cfop_daily_results`;--> statement-breakpoint
ALTER TABLE `cfop_daily_results` ADD `effectiveMs` int GENERATED ALWAYS AS ((case when `penalty` = 'DNF' then 2147483647 when `penalty` = '+2' then `elapsedMs` + 2000 else `elapsedMs` end)) STORED;--> statement-breakpoint
ALTER TABLE `cfop_daily_week_bests` ADD CONSTRAINT `cfop_daily_week_bests_accountId_cfop_accounts_id_fk` FOREIGN KEY (`accountId`) REFERENCES `cfop_accounts`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `cfop_daily_week_bests_rank_idx` ON `cfop_daily_week_bests` (`weekStart`,`eventId`,`bestMs`,`accountId`);--> statement-breakpoint
CREATE INDEX `cfop_daily_results_rank_idx` ON `cfop_daily_results` (`dateKey`,`eventId`,`effectiveMs`,`accountId`);--> statement-breakpoint
INSERT INTO `cfop_daily_week_bests` (`accountId`, `weekStart`, `eventId`, `bestMs`, `days`) SELECT `accountId`, DATE_FORMAT(STR_TO_DATE(`dateKey`, '%Y-%m-%d') - INTERVAL WEEKDAY(STR_TO_DATE(`dateKey`, '%Y-%m-%d')) DAY, '%Y-%m-%d'), `eventId`, MIN(`effectiveMs`), COUNT(*) FROM `cfop_daily_results` GROUP BY `accountId`, 2, `eventId`;
