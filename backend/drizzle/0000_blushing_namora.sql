CREATE TABLE `recipes` (
	`id` bigint unsigned AUTO_INCREMENT NOT NULL,
	`last_changed` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`name` varchar(200) NOT NULL,
	`program` enum('AIRFRY','ROAST','BAKE','GRILL','REHEAT','DRY','PROOF') NOT NULL,
	`fach` enum('OBEN','UNTEN','EGAL') NOT NULL,
	`temperature_celsius` smallint unsigned NOT NULL,
	`duration_minutes` smallint unsigned NOT NULL,
	`additional_notes` varchar(4096),
	CONSTRAINT `recipes_id` PRIMARY KEY(`id`)
);
