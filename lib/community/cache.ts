import { unstable_cache } from "next/cache";
import { getDb } from "@/lib/db";
import type { Lang } from "@/lib/i18n";
import { CREATIVES_TAG } from "@/lib/creatives/cache";
import { PORTFOLIO_TAG } from "@/lib/portfolio";
import {
  getCommunityContact,
  getCommunityCopy,
  listCommunitySocials,
  listPublishedCommunityEvents,
} from "./data";

// The Community site's cache tag and cached reads, like `creatives` (D74). What is read
// from another site's tables carries that site's tag as well, so every write to them, by
// the admin or an agent, refreshes this site too: the album button follows its Creatives
// event, the invitation and the footer follow the profile and the socials.
export const COMMUNITY_TAG = "community";

const deployment =
  process.env.GIT_COMMIT_SHA ?? process.env.VERCEL_GIT_COMMIT_SHA ?? "local";

// In `next dev` reads are never cached, so edits show on the next refresh.
function cached<Args extends unknown[], Result>(
  name: string,
  alsoRefreshedBy: string[],
  read: (...args: Args) => Promise<Result>,
) {
  if (process.env.NODE_ENV === "development") return read;
  return unstable_cache(read, ["community", name, deployment], {
    tags: [COMMUNITY_TAG, ...alsoRefreshedBy],
  });
}

export const getCachedCommunityEvents = cached(
  "events",
  [CREATIVES_TAG],
  (lang: Lang) => listPublishedCommunityEvents(getDb(), lang),
);
export const getCachedCommunityCopy = cached("copy", [], (lang: Lang) =>
  getCommunityCopy(getDb(), lang),
);
export const getCachedCommunityContact = cached(
  "contact",
  [PORTFOLIO_TAG],
  () => getCommunityContact(getDb()),
);
export const getCachedCommunitySocials = cached(
  "socials",
  [PORTFOLIO_TAG],
  () => listCommunitySocials(getDb()),
);
