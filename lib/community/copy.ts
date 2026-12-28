import { en } from "@/content/messages/en";
import { fr } from "@/content/messages/fr";
import type { communitySettings } from "@/db/schema";
import type { Lang } from "@/lib/i18n";
import { localizeSiblings } from "@/lib/i18n/localize";
import type { PublicPicture } from "./public";

// The Community home page's opening photo and wording (admin → Community → Settings,
// design.md §14.32). A blank text uses the built-in wording; there are no built-in city
// names or photo: without them the page has no marquee and shows its pattern. Pure.

export const COMMUNITY_TEXT_FIELDS = [
  "intro",
  "wallTitle",
  "wallText",
  "certificatesTitle",
  "certificatesText",
  "inviteTitle",
  "inviteText",
  "seoDescription",
] as const;
export type CommunityTextField = (typeof COMMUNITY_TEXT_FIELDS)[number];

const BUILT_IN: Record<Lang, Record<CommunityTextField, string>> = {
  en: en.communityDefaults,
  fr: fr.communityDefaults,
};

export type CommunityCopy = Record<CommunityTextField, string> & {
  marqueeWords: string[];
  hero:
    | (PublicPicture & {
        focusX: number;
        focusY: number;
        /** Where the camera brackets lock on, 0 to 1. */
        points: { x: number; y: number }[];
      })
    | null;
};

type StoredSettings = Partial<typeof communitySettings.$inferSelect>;

const written = (value: unknown): string | null =>
  typeof value === "string" && value.trim() !== "" ? value.trim() : null;

/** French text: the owner's, else the built-in one for built-in English, else the
 * owner's English (docs/i18n.md §8). */
export function communityCopy(
  stored: StoredSettings | null | undefined,
  lang: Lang = "en",
): CommunityCopy {
  const french = lang === "fr" ? (stored?.translations?.fr ?? {}) : {};
  const texts = { ...BUILT_IN[lang] };
  for (const field of COMMUNITY_TEXT_FIELDS) {
    const english = written(stored?.[field]);
    const own =
      written(french[field]) ??
      (english === BUILT_IN.en[field] ? null : english);
    if (own !== null) texts[field] = own;
  }

  const words = french.marqueeWords;
  const image = stored?.heroImage;
  const [hero] = image ? localizeSiblings([image], lang, ["alt"]) : [];
  return {
    ...texts,
    marqueeWords:
      Array.isArray(words) && words.length > 0
        ? (words as string[])
        : (stored?.marqueeWords ?? []),
    hero: hero
      ? {
          url: hero.url,
          width: hero.width,
          height: hero.height,
          alt: hero.alt,
          focusX: hero.focusX,
          focusY: hero.focusY,
          points: (stored?.heroPoints ?? []).map(({ x, y }) => ({ x, y })),
        }
      : null,
  };
}
