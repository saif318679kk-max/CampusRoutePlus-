CREATE TABLE `user_accounts` (
	`user_id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`display_name` text NOT NULL,
	`first_seen_at` text,
	`last_seen_at` text,
	`suspended` integer DEFAULT 0 NOT NULL,
	`status_changed_at` text
);
