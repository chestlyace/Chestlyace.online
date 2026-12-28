ALTER TABLE "community_events" ADD COLUMN "part" text;--> statement-breakpoint
ALTER TABLE "community_events" ADD COLUMN "part_fr" text;--> statement-breakpoint
ALTER TABLE "community_events" ADD CONSTRAINT "community_events_part" CHECK ("community_events"."part" IN ('volunteer', 'attendee', 'ambassador', 'speaker', 'organiser'));