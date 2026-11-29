ALTER TABLE "blog_posts" ADD COLUMN "card_template" text DEFAULT 'field' NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "card_template" text DEFAULT 'field' NOT NULL;