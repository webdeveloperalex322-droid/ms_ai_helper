ALTER TABLE "admin_rules" ADD COLUMN "min_answer_groups" integer DEFAULT 4;--> statement-breakpoint
ALTER TABLE "admin_rules" ADD COLUMN "max_answer_groups" integer DEFAULT 5;--> statement-breakpoint
ALTER TABLE "admin_rules" ADD COLUMN "max_cards_per_group" integer DEFAULT 6;