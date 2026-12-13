CREATE TABLE "translation_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"resource" text NOT NULL,
	"target_id" integer,
	"fields" text[] NOT NULL,
	"model" text NOT NULL,
	"input_tokens" integer DEFAULT 0 NOT NULL,
	"output_tokens" integer DEFAULT 0 NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "translation_runs_status" CHECK ("translation_runs"."status" IN ('ok', 'declined', 'too_long', 'structure', 'failed'))
);
--> statement-breakpoint
CREATE INDEX "translation_runs_created_at_idx" ON "translation_runs" USING btree ("created_at");