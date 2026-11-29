ALTER TABLE `cfop_push_subscriptions` ADD `dailyReminder` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `cfop_push_subscriptions` ADD `lastDailyKey` varchar(10);