ALTER TABLE `learning_contents` ADD CONSTRAINT `uq_learning_contents_plan_day` UNIQUE(`plan_id`,`day_number`);--> statement-breakpoint
ALTER TABLE `learning_outline` ADD CONSTRAINT `uq_learning_outline_plan_day` UNIQUE(`plan_id`,`day_number`);--> statement-breakpoint
ALTER TABLE `mastery_scores` ADD CONSTRAINT `uq_mastery_scores_plan_user_name` UNIQUE(`plan_id`,`user_id`,`knowledge_name`);--> statement-breakpoint
CREATE INDEX `idx_assessment_answers_assessment` ON `assessment_answers` (`assessment_id`);--> statement-breakpoint
CREATE INDEX `idx_assessments_plan_user` ON `assessments` (`plan_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `idx_generation_tasks_plan` ON `generation_tasks` (`plan_id`);--> statement-breakpoint
CREATE INDEX `idx_learning_plans_user` ON `learning_plans` (`user_id`);--> statement-breakpoint
CREATE INDEX `idx_qa_history_plan_user_day` ON `qa_history` (`plan_id`,`user_id`,`day_number`);--> statement-breakpoint
CREATE INDEX `idx_quiz_results_plan_user` ON `quiz_results` (`plan_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `idx_study_sessions_plan_user` ON `study_sessions` (`plan_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `idx_verification_codes_phone` ON `verification_codes` (`phone`);