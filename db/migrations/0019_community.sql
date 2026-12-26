CREATE TABLE "community_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"badge_name" text NOT NULL,
	"badge_note" text,
	"start_date" date,
	"end_date" date,
	"date_label" text,
	"place" text,
	"role" text NOT NULL,
	"badge_style" integer DEFAULT 1 NOT NULL,
	"badge_image" jsonb,
	"photo_event_id" integer,
	"screens" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"video_url" text,
	"video_line" text,
	"video_poster" jsonb,
	"story" text,
	"people" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"order_index" integer DEFAULT 0 NOT NULL,
	"is_published" boolean DEFAULT false NOT NULL,
	"translations" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "community_events_slug_unique" UNIQUE("slug"),
	CONSTRAINT "community_events_dated" CHECK ("community_events"."start_date" IS NOT NULL OR "community_events"."date_label" IS NOT NULL),
	CONSTRAINT "community_events_end_after_start" CHECK ("community_events"."end_date" IS NULL OR ("community_events"."start_date" IS NOT NULL AND "community_events"."end_date" >= "community_events"."start_date")),
	CONSTRAINT "community_events_badge_style" CHECK ("community_events"."badge_style" BETWEEN 1 AND 9)
);
--> statement-breakpoint
CREATE TABLE "community_settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"hero_image" jsonb,
	"hero_points" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"intro" text,
	"wall_title" text,
	"wall_text" text,
	"invite_title" text,
	"invite_text" text,
	"seo_description" text,
	"marquee_words" text[] DEFAULT '{}'::text[] NOT NULL,
	"translations" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "community_settings_single_row" CHECK ("community_settings"."id" = 1)
);
--> statement-breakpoint
ALTER TABLE "community_events" ADD CONSTRAINT "community_events_photo_event_id_photo_events_id_fk" FOREIGN KEY ("photo_event_id") REFERENCES "public"."photo_events"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE TRIGGER community_events_set_updated_at BEFORE UPDATE ON "community_events" FOR EACH ROW EXECUTE FUNCTION set_updated_at();
--> statement-breakpoint
CREATE TRIGGER community_settings_set_updated_at BEFORE UPDATE ON "community_settings" FOR EACH ROW EXECUTE FUNCTION set_updated_at();
