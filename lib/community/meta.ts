import { getMessages } from "@/content/messages";
import { cropUrl } from "@/lib/cloudinary";
import { localizedPath, type Lang } from "@/lib/i18n";
import { PERSON_NAME, siteOrigin } from "@/lib/seo";
import type { CommunityCopy } from "./copy";
import { cropBox } from "./crop";
import { fullDate } from "./dates";
import { eventPath } from "./paths";
import type { PublicCommunityEvent } from "./public";
import { tookPart } from "./ribbon";
import { firstSentence } from "./story";

// What search engines and link previews get of the Community site (design.md §14.30,
// ia-content.md §4). Built from the public event alone, and nobody met there is named,
// agreed or not. Pure.

const siteName = (lang: Lang) =>
  `${PERSON_NAME} — ${getMessages(lang).chrome.siteNames.community}`;

export const eventTitle = (event: PublicCommunityEvent, lang: Lang) =>
  `${event.title} — ${getMessages(lang).chrome.siteNames.community} — ${PERSON_NAME}`;

export const eventDescription = (event: PublicCommunityEvent, lang: Lang) =>
  event.screens[0]?.line ||
  event.video?.line ||
  firstSentence(event.story) ||
  [tookPart(event), fullDate(event, lang), event.place]
    .filter(Boolean)
    .join(" · ");

export const SHARE = { width: 1200, height: 630 } as const;

/** The first screen's picture, cut for a link preview; null uses the site's own. */
export function shareImage(event: PublicCommunityEvent): string | null {
  const [screen] = event.screens;
  const poster = event.video?.poster;
  const picture =
    screen ?? (poster ? { ...poster, focusX: 0.5, focusY: 0.5 } : null);
  if (!picture) return null;
  const box = cropBox(picture, SHARE.width / SHARE.height);
  return cropUrl(picture.url, box, SHARE.width);
}

type JsonLd = Record<string, unknown>;

const address = (path: string, lang: Lang) =>
  `${siteOrigin("community")}${localizedPath(path, lang)}`;

/** The home: a collection of the events' pages. */
export const homeJsonLd = (
  events: readonly PublicCommunityEvent[],
  copy: Pick<CommunityCopy, "seoDescription">,
  lang: Lang,
): JsonLd => ({
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  name: siteName(lang),
  description: copy.seoDescription,
  url: address("/", lang),
  inLanguage: lang,
  author: { "@type": "Person", name: PERSON_NAME, url: siteOrigin("main") },
  hasPart: events.map((event) => ({
    "@type": "WebPage",
    name: event.title,
    url: address(eventPath(event.slug), lang),
  })),
});

/** An event's page. The date and the place are said only when they are known. */
export function eventJsonLd(event: PublicCommunityEvent, lang: Lang): JsonLd {
  const image = shareImage(event);
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: event.title,
    description: eventDescription(event, lang),
    url: address(eventPath(event.slug), lang),
    inLanguage: lang,
    isPartOf: {
      "@type": "CollectionPage",
      name: siteName(lang),
      url: address("/", lang),
    },
    author: { "@type": "Person", name: PERSON_NAME, url: siteOrigin("main") },
    ...(image
      ? { primaryImageOfPage: { "@type": "ImageObject", contentUrl: image } }
      : {}),
    about: {
      "@type": "Event",
      name: event.title,
      // A date in the owner's own words is not a date to a machine.
      ...(event.startDate && !event.dateLabel
        ? {
            startDate: event.startDate,
            ...(event.endDate ? { endDate: event.endDate } : {}),
          }
        : {}),
      ...(event.place
        ? { location: { "@type": "Place", name: event.place } }
        : {}),
    },
  };
}
