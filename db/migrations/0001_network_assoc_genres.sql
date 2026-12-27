CREATE TABLE `book_frameworks` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`genre` varchar(30) NOT NULL,
	`title` varchar(200) NOT NULL,
	`author` varchar(100) NOT NULL,
	`kind` enum('textbook','trade') NOT NULL,
	`pattern` enum('chronological','thematic','regional','doctrinal','problem_driven','multi_viewpoint') NOT NULL,
	`structure` text NOT NULL,
	`craft` text NOT NULL,
	`source_url` varchar(500),
	`is_active` enum('true','false') NOT NULL DEFAULT 'true',
	`sort_order` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `book_frameworks_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_book_frameworks_genre_title` UNIQUE(`genre`,`title`)
);
--> statement-breakpoint
ALTER TABLE `learning_outline` ADD `chapter_form` varchar(50);--> statement-breakpoint
ALTER TABLE `learning_outline` ADD `beat` text;--> statement-breakpoint
ALTER TABLE `learning_outline` ADD `hook` text;--> statement-breakpoint
ALTER TABLE `learning_plans` ADD `genre` varchar(30);