CREATE TABLE `availabilities` (
	`id` text PRIMARY KEY NOT NULL,
	`schedule_id` text NOT NULL,
	`mentor_name` text NOT NULL,
	`starts_at` integer NOT NULL,
	`ends_at` integer NOT NULL,
	FOREIGN KEY (`schedule_id`) REFERENCES `schedules`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "availabilities_starts_before_ends" CHECK("availabilities"."starts_at" < "availabilities"."ends_at")
);
--> statement-breakpoint
CREATE INDEX `availabilities_schedule_mentor` ON `availabilities` (`schedule_id`,`mentor_name`);--> statement-breakpoint
CREATE TABLE `preferences` (
	`response_id` text NOT NULL,
	`rank` integer NOT NULL,
	`starts_at` integer NOT NULL,
	PRIMARY KEY(`response_id`, `rank`),
	FOREIGN KEY (`response_id`) REFERENCES `responses`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "preferences_rank" CHECK("preferences"."rank" IN (1, 2, 3))
);
--> statement-breakpoint
CREATE TABLE `responses` (
	`id` text PRIMARY KEY NOT NULL,
	`schedule_id` text NOT NULL,
	`student_name` text NOT NULL,
	`submitted_at` integer NOT NULL,
	FOREIGN KEY (`schedule_id`) REFERENCES `schedules`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `responses_schedule_submitted` ON `responses` (`schedule_id`,`submitted_at`);--> statement-breakpoint
CREATE TABLE `schedules` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`interval_minutes` integer NOT NULL,
	`passphrase_hash` text NOT NULL,
	`mentor_token` text NOT NULL,
	`student_token` text NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT "schedules_interval_minutes" CHECK("schedules"."interval_minutes" IN (30, 60))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `schedules_mentor_token_unique` ON `schedules` (`mentor_token`);--> statement-breakpoint
CREATE UNIQUE INDEX `schedules_student_token_unique` ON `schedules` (`student_token`);