import { getMessages } from "@/content/messages";
import type { CommunityPart } from "@/db/schema";
import type { Lang } from "@/lib/i18n";
import type { Ribbon } from "./badgeLook";

// How the owner took part in an event, as the ribbon under its badge says it (design.md
// §13.77, docs/content-schema.md §5a). Pure.

export const COMMUNITY_PARTS = [
  "volunteer",
  "attendee",
  "ambassador",
  "speaker",
  "organiser",
] as const satisfies readonly CommunityPart[];

/** The French is the owner's own, then the built-in word, which may be the English one. */
export function ribbonOf(
  { part, partFr }: { part?: CommunityPart | null; partFr?: string | null },
  lang: Lang,
): Ribbon | null {
  if (!part) return null;
  const own = lang === "fr" ? partFr?.trim() : "";
  return {
    kind: part,
    text: own || getMessages(lang).community.parts[part],
  };
}

const same = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/** The role to say beside a ribbon: none when it is the ribbon's own word. */
export function roleBeside(ribbon: Ribbon | null, role: string): string {
  if (!ribbon) return role;
  const words = [ribbon.text, getMessages("en").community.parts[ribbon.kind]];
  return words.some((word) => same(word, role)) ? "" : role;
}

/** "Volunteer, Tech Photographer" */
export const tookPart = (event: { ribbon: Ribbon | null; role: string }) =>
  [event.ribbon?.text, roleBeside(event.ribbon, event.role)]
    .filter(Boolean)
    .join(", ");
