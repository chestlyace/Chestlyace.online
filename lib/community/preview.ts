import { eq } from "drizzle-orm";
import { communityEvents, photoEvents } from "@/db/schema";
import type { Database } from "@/lib/db";
import type { Lang } from "@/lib/i18n";
import {
  toPublicEvent,
  toPublicPerson,
  type PublicCommunityEvent,
  type PublicPerson,
} from "./public";

// The owner's preview of an event, draft or not (docs/content-schema.md §5a,
// design.md §14.31). It holds people who have NOT agreed, marked as such, so it is read
// only by the admin's preview page, behind the session, and never cached.

export type PreviewEvent = Omit<PublicCommunityEvent, "people"> & {
  people: (PublicPerson & { agreed: boolean })[];
  isPublished: boolean;
};

export async function getCommunityPreview(
  db: Database,
  id: number,
  lang: Lang,
): Promise<PreviewEvent | null> {
  const [row] = await db
    .select({ event: communityEvents, album: photoEvents })
    .from(communityEvents)
    .leftJoin(photoEvents, eq(photoEvents.id, communityEvents.photoEventId))
    .where(eq(communityEvents.id, id));
  if (!row) return null;
  const { event, album } = row;
  return {
    ...toPublicEvent(
      event,
      lang,
      album?.isPublished
        ? { slug: album.slug, photoCount: album.images.length }
        : null,
    ),
    people: event.people.map((person) => ({
      ...toPublicPerson(person, lang),
      agreed: person.agreed === true,
    })),
    isPublished: event.isPublished,
  };
}
