ALTER TABLE `buses` ADD `direction` text DEFAULT 'unspecified' NOT NULL;--> statement-breakpoint
ALTER TABLE `buses` ADD `shift` text DEFAULT 'unspecified' NOT NULL;--> statement-breakpoint
ALTER TABLE `buses` ADD `terminal` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `buses` ADD `terminal_latitude` real;--> statement-breakpoint
ALTER TABLE `buses` ADD `terminal_longitude` real;