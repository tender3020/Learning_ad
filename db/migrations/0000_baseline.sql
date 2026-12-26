CREATE TABLE `ai_generation_logs` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned,
	`plan_id` bigint unsigned,
	`task_type` enum('detect','assessment','outline','content','qa') NOT NULL,
	`type_key` varchar(50),
	`template_id` bigint unsigned,
	`template_version` int,
	`input_vars` json,
	`output_raw` text,
	`output_parsed` json,
	`parse_success` enum('true','false'),
	`retry_count` int NOT NULL DEFAULT 0,
	`status` enum('success','failed') NOT NULL,
	`error_message` text,
	`prompt_tokens` int,
	`completion_tokens` int,
	`duration_ms` int,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ai_generation_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `assessment_answers` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`assessment_id` bigint unsigned NOT NULL,
	`question_index` int NOT NULL,
	`question` text NOT NULL,
	`options_a` text NOT NULL,
	`options_b` text NOT NULL,
	`options_c` text NOT NULL,
	`options_d` text NOT NULL,
	`correct_answer` varchar(10) NOT NULL,
	`user_answer` varchar(10),
	`explanation` text,
	`difficulty` enum('basic','intermediate','advanced','expert') NOT NULL DEFAULT 'basic',
	`is_correct` enum('true','false'),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `assessment_answers_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `assessments` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`plan_id` bigint unsigned NOT NULL,
	`goal` text NOT NULL,
	`skill_level` enum('l1','l2','l3','l4','l5') NOT NULL DEFAULT 'l1',
	`score` int NOT NULL DEFAULT 0,
	`total_questions` int NOT NULL DEFAULT 0,
	`correct_count` int NOT NULL DEFAULT 0,
	`summary` text,
	`status` enum('pending','completed') NOT NULL DEFAULT 'pending',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `assessments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `generation_tasks` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`plan_id` bigint unsigned NOT NULL,
	`task_type` varchar(100) NOT NULL,
	`status` enum('pending','analyzing','generating_outline','generating_content','completed','failed') NOT NULL DEFAULT 'pending',
	`progress` int NOT NULL DEFAULT 0,
	`current_stage` varchar(255),
	`result_id` bigint unsigned,
	`error_message` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `generation_tasks_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `learning_contents` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`plan_id` bigint unsigned NOT NULL,
	`outline_id` bigint unsigned NOT NULL,
	`day_number` int NOT NULL,
	`markdown_content` text,
	`is_generated` enum('pending','generating','completed','failed') NOT NULL DEFAULT 'pending',
	`generated_at` timestamp,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `learning_contents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `learning_outline` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`plan_id` bigint unsigned NOT NULL,
	`day_number` int NOT NULL,
	`title` varchar(255) NOT NULL,
	`goal` text,
	`keywords` text,
	`estimated_minutes` int DEFAULT 30,
	`phase_name` varchar(255),
	`phase_order` int,
	`difficulty` enum('basic','intermediate','advanced'),
	`prerequisites` text,
	`learning_objective` text,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `learning_outline_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `learning_plans` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`goal` text NOT NULL,
	`subject` varchar(255),
	`total_days` int NOT NULL DEFAULT 30,
	`status` enum('active','completed','paused') NOT NULL DEFAULT 'active',
	`learning_type` varchar(30) NOT NULL DEFAULT 'abstract_logic',
	`skill_level` varchar(10) NOT NULL DEFAULT 'l1',
	`current_day` int NOT NULL DEFAULT 1,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `learning_plans_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `learning_types` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`type_key` varchar(50) NOT NULL,
	`name` varchar(100) NOT NULL,
	`description` text,
	`icon` varchar(50),
	`color` varchar(20),
	`detect_keywords` json,
	`phase_strategy` json,
	`sort_order` int NOT NULL DEFAULT 0,
	`is_active` enum('true','false') NOT NULL DEFAULT 'true',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `learning_types_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_learning_types_key` UNIQUE(`type_key`)
);
--> statement-breakpoint
CREATE TABLE `mastery_scores` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`plan_id` bigint unsigned NOT NULL,
	`knowledge_name` varchar(255) NOT NULL,
	`mastery_score` float NOT NULL DEFAULT 0,
	`questions_asked` int NOT NULL DEFAULT 0,
	`correct_answers` int NOT NULL DEFAULT 0,
	`study_minutes` int NOT NULL DEFAULT 0,
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `mastery_scores_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `prompt_components` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`component_key` varchar(100) NOT NULL,
	`category` enum('role','rule','constraint','format','example','context') NOT NULL,
	`scope` enum('common','type','purpose') NOT NULL,
	`type_key` varchar(50),
	`purpose` enum('detect','assessment','outline','content','qa'),
	`title` varchar(100) NOT NULL,
	`content` text NOT NULL,
	`variables` json,
	`is_active` enum('true','false') NOT NULL DEFAULT 'true',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `prompt_components_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_prompt_components_key` UNIQUE(`component_key`)
);
--> statement-breakpoint
CREATE TABLE `prompt_template_items` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`template_id` bigint unsigned NOT NULL,
	`component_id` bigint unsigned NOT NULL,
	`sort_order` int NOT NULL DEFAULT 0,
	`slot` enum('system','user') NOT NULL DEFAULT 'system',
	`override_content` text,
	`is_active` enum('true','false') NOT NULL DEFAULT 'true',
	CONSTRAINT `prompt_template_items_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_template_items_order` UNIQUE(`template_id`,`slot`,`sort_order`)
);
--> statement-breakpoint
CREATE TABLE `prompt_templates` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`template_key` varchar(100) NOT NULL,
	`type_key` varchar(50),
	`purpose` enum('detect','assessment','outline','content','qa') NOT NULL,
	`name` varchar(100) NOT NULL,
	`description` varchar(255),
	`temperature` float NOT NULL DEFAULT 0.3,
	`max_tokens` int NOT NULL DEFAULT 2000,
	`response_format` enum('json_object','text','stream') NOT NULL DEFAULT 'text',
	`is_active` enum('true','false') NOT NULL DEFAULT 'true',
	`current_version` int NOT NULL DEFAULT 1,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `prompt_templates_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_prompt_templates_key` UNIQUE(`template_key`),
	CONSTRAINT `uq_prompt_templates_type_purpose` UNIQUE(`type_key`,`purpose`)
);
--> statement-breakpoint
CREATE TABLE `prompt_versions` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`template_id` bigint unsigned NOT NULL,
	`version` int NOT NULL,
	`assembled_system` text,
	`assembled_user` text,
	`temperature` float,
	`max_tokens` int,
	`change_note` varchar(255),
	`created_by` bigint unsigned,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `prompt_versions_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_prompt_versions_tv` UNIQUE(`template_id`,`version`)
);
--> statement-breakpoint
CREATE TABLE `qa_history` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`plan_id` bigint unsigned NOT NULL,
	`day_number` int NOT NULL DEFAULT 0,
	`question` text NOT NULL,
	`answer` text,
	`context` text,
	`is_ai_generated` enum('true','false') NOT NULL DEFAULT 'true',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `qa_history_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `quiz_results` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`plan_id` bigint unsigned NOT NULL,
	`day_number` int NOT NULL,
	`knowledge_name` varchar(255) NOT NULL,
	`question` text NOT NULL,
	`user_answer` varchar(10) NOT NULL,
	`correct_answer` varchar(10) NOT NULL,
	`is_correct` enum('true','false') NOT NULL,
	`attempt_number` int NOT NULL DEFAULT 1,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `quiz_results_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `study_sessions` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`plan_id` bigint unsigned NOT NULL,
	`day_number` int NOT NULL,
	`duration_minutes` int NOT NULL DEFAULT 0,
	`content_accessed` enum('true','false') NOT NULL DEFAULT 'false',
	`qa_interactions` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `study_sessions_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`phone` varchar(20) NOT NULL,
	`name` varchar(255),
	`avatar` text,
	`role` enum('user','admin') NOT NULL DEFAULT 'user',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()),
	`lastSignInAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_phone_unique` UNIQUE(`phone`)
);
--> statement-breakpoint
CREATE TABLE `verification_codes` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`phone` varchar(20) NOT NULL,
	`code` varchar(10) NOT NULL,
	`purpose` varchar(50) NOT NULL DEFAULT 'login',
	`expires_at` timestamp NOT NULL,
	`used` enum('true','false') NOT NULL DEFAULT 'false',
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `verification_codes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE INDEX `idx_ai_logs_user` ON `ai_generation_logs` (`user_id`);--> statement-breakpoint
CREATE INDEX `idx_ai_logs_task` ON `ai_generation_logs` (`task_type`,`type_key`);--> statement-breakpoint
CREATE INDEX `idx_ai_logs_created` ON `ai_generation_logs` (`created_at`);--> statement-breakpoint
CREATE INDEX `idx_template_items_template` ON `prompt_template_items` (`template_id`);