CREATE TABLE `buses` (
	`id` text PRIMARY KEY NOT NULL,
	`number` text NOT NULL,
	`route` text NOT NULL,
	`driver` text NOT NULL,
	`phone` text NOT NULL,
	`departure` text NOT NULL,
	`effective_date` text NOT NULL,
	`status` text NOT NULL,
	`progress` real NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `nodes` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`x` real NOT NULL,
	`y` real NOT NULL,
	`kind` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `notices` (
	`id` text PRIMARY KEY NOT NULL,
	`message` text NOT NULL,
	`created_at` text NOT NULL,
	`route` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `paths` (
	`id` text PRIMARY KEY NOT NULL,
	`from_id` text NOT NULL,
	`to_id` text NOT NULL,
	`distance` real NOT NULL,
	`accessible` integer NOT NULL,
	`status` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `reports` (
	`id` text PRIMARY KEY NOT NULL,
	`path_id` text NOT NULL,
	`category` text NOT NULL,
	`detail` text NOT NULL,
	`reporter` text NOT NULL,
	`status` text NOT NULL,
	`resolution` text NOT NULL,
	`created_at` text NOT NULL
);
