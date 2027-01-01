CREATE TABLE `cfop_site_features` (
	`feature` varchar(32) NOT NULL,
	`enabled` boolean NOT NULL,
	`updatedAt` bigint NOT NULL,
	`updatedBy` int NOT NULL,
	CONSTRAINT `cfop_site_features_feature` PRIMARY KEY(`feature`)
);
