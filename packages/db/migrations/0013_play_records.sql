CREATE TABLE `play_records` (
	`child_id` text NOT NULL,
	`device` text NOT NULL,
	`key` text NOT NULL,
	`value` integer NOT NULL,
	PRIMARY KEY(`child_id`, `device`, `key`),
	FOREIGN KEY (`child_id`) REFERENCES `children`(`id`) ON UPDATE no action ON DELETE cascade
);
