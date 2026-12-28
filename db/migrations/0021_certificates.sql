ALTER TABLE "community_events" ADD COLUMN "certificate" jsonb;--> statement-breakpoint
ALTER TABLE "community_settings" ADD COLUMN "certificates_title" text;--> statement-breakpoint
ALTER TABLE "community_settings" ADD COLUMN "certificates_text" text;