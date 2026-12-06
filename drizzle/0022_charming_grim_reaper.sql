CREATE TABLE `cfop_alert_events` (
	`id` int AUTO_INCREMENT NOT NULL,
	`dedupeKey` varchar(160) NOT NULL,
	`kind` varchar(16) NOT NULL,
	`payload` text NOT NULL,
	`silent` boolean NOT NULL DEFAULT false,
	`createdAt` bigint NOT NULL,
	CONSTRAINT `cfop_alert_events_id` PRIMARY KEY(`id`),
	CONSTRAINT `cfop_alert_events_dedupe_idx` UNIQUE(`dedupeKey`)
);
--> statement-breakpoint
CREATE TABLE `cfop_alert_subscriptions` (
	`id` int AUTO_INCREMENT NOT NULL,
	`endpoint` varchar(512) NOT NULL,
	`p256dh` varchar(160) NOT NULL,
	`auth` varchar(64) NOT NULL,
	`tzOffsetMinutes` int NOT NULL DEFAULT 0,
	`locale` varchar(5) NOT NULL DEFAULT 'vi',
	`prefs` text NOT NULL,
	`lastEventId` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `cfop_alert_subscriptions_id` PRIMARY KEY(`id`),
	CONSTRAINT `cfop_alert_subscriptions_endpoint_idx` UNIQUE(`endpoint`)
);
--> statement-breakpoint
CREATE INDEX `cfop_alert_events_created_idx` ON `cfop_alert_events` (`createdAt`);