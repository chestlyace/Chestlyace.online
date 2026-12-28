import type {
  BadgeImage,
  CommunityCertificate,
  CommunityPerson,
  CommunityPicture,
  VideoPoster,
  WallFace,
  communityEvents,
} from "@/db/schema";
import type { Lang } from "@/lib/i18n";
import { localize, localizeSiblings } from "@/lib/i18n/localize";
import type { Ribbon } from "./badgeLook";
import { ribbonOf } from "./ribbon";
import { parseVideoUrl, type Video } from "./video";

// What the public Community site may know about an event (docs/content-schema.md §5a,
// rule 3). `toPublicEvent` is the only way a row gets there: it names every field it lets
// through, so a new column or a new key in the stored JSON is private until it is added
// here, and it leaves out everyone who has not agreed to be shown and a certificate that
// is not shown.

export type PublicPicture = {
  url: string;
  width: number;
  height: number;
  alt: string;
};

export type PublicScreen = PublicPicture & {
  focusX: number;
  focusY: number;
  focusSize: number | null;
  /** Where the picture is placed, when that isn't its focus point. */
  viewX: number | null;
  viewY: number | null;
  tag: string | null;
  heading: string | null;
  line: string | null;
  quote: string | null;
  quoteSource: string | null;
  wall: "close" | "wide" | null;
  /** The faces it gives the wall instead; often none. */
  wallFaces: WallFace[];
};

/** Someone who agreed. Nothing here says so, because nobody else is ever here. */
export type PublicPerson = {
  name: string;
  who: string | null;
  how: string | null;
  photo: PublicPicture | null;
  link: string | null;
};

/** The event's certificate. Nothing here says it is shown, because no other ever is here. */
export type PublicCertificate = {
  url: string;
  width: number;
  height: number;
  title: string;
  as: string | null;
  issuer: string | null;
  date: string | null;
  word: { x: number; y: number; width: number; height: number } | null;
};

/** The linked Creatives event, while it is published there. */
export type PublicAlbum = { slug: string; photoCount: number };

export type PublicCommunityEvent = {
  slug: string;
  title: string;
  badgeName: string;
  badgeNote: string | null;
  badgeStyle: number;
  badgeImage: BadgeImage | null;
  startDate: string | null;
  endDate: string | null;
  dateLabel: string | null;
  place: string | null;
  role: string;
  ribbon: Ribbon | null;
  screens: PublicScreen[];
  video: (Video & { line: string | null; poster: VideoPoster | null }) | null;
  story: string | null;
  people: PublicPerson[];
  certificate: PublicCertificate | null;
  album: PublicAlbum | null;
};

export type CommunityEventRow = typeof communityEvents.$inferSelect;

const EVENT_FIELDS = [
  "title",
  "badgeName",
  "badgeNote",
  "dateLabel",
  "place",
  "role",
  "videoLine",
  "story",
] as const;

const picture = (from: CommunityPicture): PublicPicture => ({
  url: from.url,
  width: from.width,
  height: from.height,
  alt: from.alt,
});

/** What may be shown of a person. Whether they may be shown at all is asked before. */
export function toPublicPerson(
  english: CommunityPerson,
  lang: Lang,
): PublicPerson {
  const [person] = localizeSiblings([english], lang, ["who", "how"]);
  return {
    name: person.name,
    who: person.who ?? null,
    how: person.how ?? null,
    photo: person.photo
      ? picture(localizeSiblings([person.photo], lang, ["alt"])[0])
      : null,
    link: person.link ?? null,
  };
}

/** Only `shown === true` is a yes; one that is not shown leaves no trace. */
function toPublicCertificate(
  english: CommunityCertificate | null,
  lang: Lang,
): PublicCertificate | null {
  if (english?.shown !== true) return null;
  const [certificate] = localizeSiblings([english], lang, ["as", "date"]);
  const { word } = certificate;
  return {
    url: certificate.url,
    width: certificate.width,
    height: certificate.height,
    title: certificate.title,
    as: certificate.as ?? null,
    issuer: certificate.issuer ?? null,
    date: certificate.date ?? null,
    word: word
      ? { x: word.x, y: word.y, width: word.width, height: word.height }
      : null,
  };
}

export function toPublicEvent(
  english: CommunityEventRow,
  lang: Lang,
  album: PublicAlbum | null,
): PublicCommunityEvent {
  const row = localize(english, lang, EVENT_FIELDS);
  const video = row.videoUrl ? parseVideoUrl(row.videoUrl) : null;
  const { badgeImage, videoPoster } = row;
  return {
    slug: row.slug,
    title: row.title,
    badgeName: row.badgeName,
    badgeNote: row.badgeNote,
    badgeStyle: row.badgeStyle,
    badgeImage: badgeImage && {
      url: badgeImage.url,
      width: badgeImage.width,
      height: badgeImage.height,
      focusX: badgeImage.focusX,
      focusY: badgeImage.focusY,
    },
    startDate: row.startDate,
    endDate: row.endDate,
    dateLabel: row.dateLabel,
    place: row.place,
    role: row.role,
    ribbon: ribbonOf(row, lang),
    screens: localizeSiblings(row.screens, lang, [
      "alt",
      "tag",
      "heading",
      "line",
      "quote",
      "quoteSource",
    ]).map((screen) => ({
      ...picture(screen),
      focusX: screen.focusX,
      focusY: screen.focusY,
      focusSize: screen.focusSize ?? null,
      viewX: screen.viewX ?? null,
      viewY: screen.viewY ?? null,
      tag: screen.tag ?? null,
      heading: screen.heading ?? null,
      line: screen.line ?? null,
      quote: screen.quote ?? null,
      quoteSource: screen.quoteSource ?? null,
      wall: screen.wall ?? null,
      wallFaces: (screen.wallFaces ?? []).map(({ x, y, size }) => ({
        x,
        y,
        size,
      })),
    })),
    video: video && {
      ...video,
      line: row.videoLine,
      poster: videoPoster && {
        url: videoPoster.url,
        width: videoPoster.width,
        height: videoPoster.height,
      },
    },
    story: row.story,
    // `=== true`: anything else the database might hold is not a yes.
    people: row.people
      .filter((person) => person.agreed === true)
      .map((person) => toPublicPerson(person, lang)),
    certificate: toPublicCertificate(row.certificate, lang),
    album,
  };
}
