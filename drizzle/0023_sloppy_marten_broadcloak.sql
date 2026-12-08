CREATE TABLE `cfop_wca_export` (
	`key` varchar(80) NOT NULL,
	`exportDate` varchar(40) NOT NULL,
	`payload` mediumtext NOT NULL,
	`updatedAt` bigint NOT NULL,
	CONSTRAINT `cfop_wca_export_key` PRIMARY KEY(`key`)
);
