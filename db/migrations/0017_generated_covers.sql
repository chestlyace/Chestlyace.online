CREATE TABLE "cover_generations" (
	"id" serial PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"target_id" integer,
	"trigger" text NOT NULL,
	"status" text NOT NULL,
	"image_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cover_generations_kind" CHECK ("cover_generations"."kind" IN ('blog_post', 'project')),
	CONSTRAINT "cover_generations_trigger" CHECK ("cover_generations"."trigger" IN ('button', 'publish')),
	CONSTRAINT "cover_generations_status" CHECK ("cover_generations"."status" IN ('ok', 'filtered', 'failed'))
);
--> statement-breakpoint
ALTER TABLE "blog_posts" ADD COLUMN "cover_generated" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "image_generated" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX "cover_generations_created_at_idx" ON "cover_generations" USING btree ("created_at");