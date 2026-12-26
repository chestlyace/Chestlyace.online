import { arrayContains, asc, eq, sql } from "drizzle-orm";
import {
  communityEvents,
  communitySettings,
  photoEvents,
  profile,
  socials,
} from "@/db/schema";
import type { Database } from "@/lib/db";
import type { Lang } from "@/lib/i18n";
import { communityCopy, type CommunityCopy } from "./copy";
import { toPublicEvent, type PublicCommunityEvent } from "./public";

// Public reads of the Community site (docs/content-schema.md §5a). Results are cached as
// JSON (cache.ts), so they hold only what may be public.

/** Every published event, in the order set in the admin. */
export async function listPublishedCommunityEvents(
  db: Database,
  lang: Lang = "en",
): Promise<PublicCommunityEvent[]> {
  const rows = await db
    .select({
      event: communityEvents,
      albumSlug: photoEvents.slug,
      albumPublished: photoEvents.isPublished,
      // As many as the Creatives page counts for the event.
      albumPhotos: sql<number>`coalesce(jsonb_array_length(${photoEvents.images}), 0)`,
    })
    .from(communityEvents)
    .leftJoin(photoEvents, eq(photoEvents.id, communityEvents.photoEventId))
    .where(eq(communityEvents.isPublished, true))
    .orderBy(asc(communityEvents.orderIndex), asc(communityEvents.id));
  return rows.map(({ event, albumSlug, albumPublished, albumPhotos }) =>
    toPublicEvent(
      event,
      lang,
      albumSlug && albumPublished
        ? { slug: albumSlug, photoCount: Number(albumPhotos) }
        : null,
    ),
  );
}

export async function getCommunityCopy(
  db: Database,
  lang: Lang = "en",
): Promise<CommunityCopy> {
  const [row] = await db
    .select()
    .from(communitySettings)
    .where(eq(communitySettings.id, 1));
  return communityCopy(row, lang);
}

/** Where an invitation goes (design.md §13.86); one that is missing hides its button. */
export async function getCommunityContact(
  db: Database,
): Promise<{ email: string | null; whatsappNumber: string | null }> {
  const [row] = await db
    .select({ email: profile.email, whatsappNumber: profile.whatsappNumber })
    .from(profile)
    .where(eq(profile.id, 1));
  return {
    email: row?.email || null,
    whatsappNumber: row?.whatsappNumber || null,
  };
}

/** The socials shown in the Community footer. */
export async function listCommunitySocials(
  db: Database,
): Promise<{ platform: string; url: string }[]> {
  return db
    .select({ platform: socials.platform, url: socials.url })
    .from(socials)
    .where(arrayContains(socials.showOn, ["community"]))
    .orderBy(asc(socials.orderIndex), asc(socials.id));
}
