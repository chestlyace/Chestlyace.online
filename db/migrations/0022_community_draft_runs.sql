CREATE TABLE "community_draft_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"event_id" integer,
	"kind" text NOT NULL,
	"pictures" integer NOT NULL,
	"faces_calls" integer DEFAULT 0 NOT NULL,
	"model" text NOT NULL,
	"input_tokens" integer DEFAULT 0 NOT NULL,
	"output_tokens" integer DEFAULT 0 NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "community_draft_runs_kind" CHECK ("community_draft_runs"."kind" IN ('event', 'picture')),
	CONSTRAINT "community_draft_runs_status" CHECK ("community_draft_runs"."status" IN ('ok', 'declined', 'too_long', 'failed'))
);
--> statement-breakpoint
CREATE INDEX "community_draft_runs_created_at_idx" ON "community_draft_runs" USING btree ("created_at");