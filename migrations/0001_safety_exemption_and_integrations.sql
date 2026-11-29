CREATE TABLE `integration_runs` (
	`detail` text DEFAULT '' NOT NULL,
	`name` text PRIMARY KEY NOT NULL,
	`ok` integer NOT NULL,
	`ran_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `safety_changes` (
	`by_account_id` integer,
	`by_api_key_id` integer,
	`change` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch() * 1000) NOT NULL,
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`link_id` integer NOT NULL,
	`target` text NOT NULL,
	FOREIGN KEY (`by_account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`by_api_key_id`) REFERENCES `api_keys`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`link_id`) REFERENCES `links`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `safety_changes_link_idx` ON `safety_changes` (`link_id`);--> statement-breakpoint
ALTER TABLE `links` ADD `safety_exempt_target` text;--> statement-breakpoint
ALTER TABLE `organization` ADD `safety_check_enabled` integer DEFAULT true NOT NULL;