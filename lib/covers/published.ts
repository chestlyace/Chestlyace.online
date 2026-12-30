import { getCachedPost } from "@/lib/blog/cache";
import { getPublishedPost } from "@/lib/blog/data";
import { getDb, getProjectBySlug } from "@/lib/db";
import type { Lang } from "@/lib/i18n";
import { getCachedProject } from "@/lib/portfolio";
import { cardVersion, type CardData } from "./card";
import { postCard, projectCard } from "./data";

// A published post's or project's card, for the addresses `next/image` reads (D106,
// D107). Those carry a fingerprint, and only the current one answers, so no other
// address can fill the store of resized pictures.

type Read = (slug: string, lang: Lang) => Promise<CardData | null>;

// The cached read, then the database. Each route keeps its own cached copy, so after a
// restart one can be older than the page that gave the address: the database settles it.
const READS: Record<CardData["kind"], Read[]> = {
  post: [
    getCachedPost,
    (slug: string, lang: Lang) => getPublishedPost(getDb(), slug, lang),
  ].map((read) => async (slug, lang) => {
    const page = await read(slug, lang);
    return page && postCard(page.post);
  }),
  project: [
    getCachedProject,
    (slug: string, lang: Lang) => getProjectBySlug(slug, getDb(), lang),
  ].map((read) => async (slug, lang) => {
    const data = await read(slug, lang);
    return data && projectCard(data, lang);
  }),
};

/** The card with this fingerprint, or null when it isn't the current one. */
export async function publishedCard(
  kind: CardData["kind"],
  slug: string,
  lang: Lang,
  version: string,
  reads: Read[] = READS[kind],
): Promise<CardData | null> {
  for (const read of reads) {
    const card = await read(slug, lang);
    if (card && cardVersion(card) === version) return card;
  }
  return null;
}
