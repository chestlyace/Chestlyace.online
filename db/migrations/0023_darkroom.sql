CREATE TABLE "darkroom_messages" (
	"id" serial PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"body" text NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"held_reason" text,
	"answer" text,
	"answered_at" timestamp with time zone,
	"photo_url" text,
	"is_public" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "darkroom_messages_code_unique" UNIQUE("code"),
	CONSTRAINT "darkroom_messages_status" CHECK ("darkroom_messages"."status" IN ('new', 'held', 'answered', 'hidden')),
	CONSTRAINT "darkroom_messages_held_reason" CHECK ("darkroom_messages"."held_reason" IN ('link', 'word')),
	CONSTRAINT "darkroom_messages_public" CHECK (NOT "darkroom_messages"."is_public" OR ("darkroom_messages"."status" = 'answered' AND "darkroom_messages"."answer" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "darkroom_settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"is_open" boolean DEFAULT true NOT NULL,
	"line" text,
	"line_fr" text,
	"held_words" text[] DEFAULT '{}'::text[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "darkroom_settings_single_row" CHECK ("darkroom_settings"."id" = 1)
);
--> statement-breakpoint
CREATE INDEX "darkroom_messages_status_idx" ON "darkroom_messages" USING btree ("status","id");--> statement-breakpoint
CREATE TRIGGER darkroom_messages_set_updated_at BEFORE UPDATE ON "darkroom_messages" FOR EACH ROW EXECUTE FUNCTION set_updated_at();
--> statement-breakpoint
CREATE TRIGGER darkroom_settings_set_updated_at BEFORE UPDATE ON "darkroom_settings" FOR EACH ROW EXECUTE FUNCTION set_updated_at();
