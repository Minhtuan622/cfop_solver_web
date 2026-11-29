CREATE TABLE `cfop_daily_scrambles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dateKey` varchar(10) NOT NULL,
	`eventId` varchar(16) NOT NULL,
	`scramble` text NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_daily_scrambles_id` PRIMARY KEY(`id`),
	CONSTRAINT `cfop_daily_scrambles_day_event_unique` UNIQUE(`dateKey`,`eventId`)
);
