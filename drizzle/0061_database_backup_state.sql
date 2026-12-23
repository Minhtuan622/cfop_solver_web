CREATE TABLE `cfop_backup_state` (
	`id` int NOT NULL,
	`publicKey` text,
	`keyCreatedAt` bigint,
	`lastAttemptAt` bigint,
	`lastSuccessAt` bigint,
	`lastSizeBytes` int,
	`lastError` varchar(200),
	CONSTRAINT `cfop_backup_state_id` PRIMARY KEY(`id`)
);
