import type { Messages } from "@/content/messages";
import type { Lang } from "@/lib/i18n";
import { format } from "@/lib/i18n/format";
import { frameImage } from "./crop";
import { certificateView, type CertificateView } from "./certificate";
import { FRAME_WIDTH } from "./imageWidths";
import type { Ribbon } from "./badgeLook";
import { fullDate } from "./dates";
import type {
  PublicCommunityEvent,
  PublicPerson,
  PublicPicture,
  PublicScreen,
} from "./public";
import { albumLink } from "./rackBadge";
import { roleBeside } from "./ribbon";
import { storyScreens, type StoryPart } from "./story";
import type { Video } from "./video";

// An event's page as a list of screens, in the page's language (design.md §14.30). The
// first one carries the event: its title, its date and place, its album. Pure.

/** The event's own name and facts, on whichever screen opens it. */
export type Opening = {
  title: string;
  /** How the owner took part, and what they did there when that says more. */
  took: { ribbon: Ribbon; role: string } | null;
  facts: string;
};

type Picture = PublicPicture &
  Pick<PublicScreen, "focusX" | "focusY" | "focusSize" | "viewX" | "viewY">;

export type EventScreen = {
  /** For a screen without a heading of its own. */
  label: string;
  opening: Opening | null;
} & (
  | {
      kind: "photo";
      picture: Picture;
      tag: string | null;
      heading: string | null;
      line: string | null;
    }
  | {
      kind: "quote";
      picture: Picture;
      tag: string | null;
      quote: string;
      source: string | null;
    }
  | {
      kind: "video";
      video: Video;
      poster: { url: string } | null;
      line: string | null;
      /** "Play the video, from YouTube" */
      play: string;
    }
  /** An event that has only words opens on its name. */
  | { kind: "title"; note: string | null }
  | { kind: "story"; parts: StoryPart[]; short: boolean }
  | {
      kind: "person";
      person: PublicPerson;
      initials: string;
      /** Only ever true in the owner's preview: the site never gets such a person. */
      hidden: boolean;
    }
  /** The last one. It is no photo: not counted with them, nor on the contact sheet. */
  | { kind: "certificate"; certificate: CertificateView }
);

export type Frame = { src: string; position: string; label: string };

export type EventPage = {
  slug: string;
  title: string;
  badgeStyle: number;
  screens: EventScreen[];
  /** The contact sheet (§13.83), one for each picture and in the same order. */
  frames: Frame[];
  album: { href: string; label: string } | null;
  next: { slug: string; title: string } | null;
};

/** The first letters of the first two names. */
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => [...word][0])
    .join("");

/** The badge after this one on the rack; after the last comes the first. */
export function nextEvent(
  events: readonly { slug: string; title: string }[],
  slug: string,
): EventPage["next"] {
  if (events.length < 2) return null;
  const at = events.findIndex((event) => event.slug === slug);
  const { slug: to, title } = events[(at + 1) % events.length];
  return { slug: to, title };
}

export function eventPage(
  event: Omit<PublicCommunityEvent, "people"> & {
    people: readonly (PublicPerson & { agreed?: boolean })[];
  },
  lang: Lang,
  words: Messages["community"],
  next: EventPage["next"],
): EventPage {
  const { screens: pictures, video } = event;
  const say = words.event;
  const story = storyScreens(event.story);
  const total = pictures.length;
  const join = (...facts: (string | null)[]) =>
    facts.filter(Boolean).join(" · ");
  const when = fullDate(event, lang);
  const { ribbon } = event;
  const opening: Opening = {
    title: event.title,
    took: ribbon && { ribbon, role: roleBeside(ribbon, event.role) },
    facts: join(when, event.place),
  };
  const screens: EventScreen[] = [];

  pictures.forEach((screen, index) => {
    const { tag, heading, line, quote, quoteSource: source } = screen;
    const { url, width, height, alt } = screen;
    const { focusX, focusY, focusSize, viewX, viewY } = screen;
    const shared = {
      label: format(say.photo, { n: index + 1, total }),
      opening: index === 0 ? opening : null,
      picture: {
        url,
        width,
        height,
        alt,
        focusX,
        focusY,
        focusSize,
        viewX,
        viewY,
      },
      tag,
    };
    screens.push(
      quote
        ? { ...shared, kind: "quote", quote, source }
        : { ...shared, kind: "photo", heading, line },
    );
  });
  if (video) {
    const { line, poster, ...source } = video;
    const service = source.provider === "youtube" ? "YouTube" : "Vimeo";
    screens.push({
      kind: "video",
      label: say.video,
      opening: total === 0 ? opening : null,
      video: source,
      poster: poster && { url: poster.url },
      line,
      play: format(say.play, { service }),
    });
  }
  if (total === 0 && !video)
    screens.push({
      kind: "title",
      label: event.title,
      opening: ribbon
        ? opening
        : { ...opening, facts: join(when, event.place, event.role) },
      note: event.badgeNote,
    });
  story.forEach((screen, index) =>
    screens.push({
      kind: "story",
      label: format(say.story, { n: index + 1, total: story.length }),
      opening: null,
      ...screen,
    }),
  );
  for (const { agreed, name, who, how, photo, link } of event.people)
    screens.push({
      kind: "person",
      label: name,
      opening: null,
      person: { name, who, how, photo, link },
      initials: initials(name),
      hidden: agreed === false,
    });
  const certificate = certificateView(event, lang, words);
  if (certificate)
    screens.push({
      kind: "certificate",
      label: words.certificate.name,
      opening: null,
      certificate,
    });

  return {
    slug: event.slug,
    title: event.title,
    badgeStyle: event.badgeStyle,
    screens,
    frames: pictures.map((screen, index) => {
      const text = screen.heading ?? screen.quote ?? screen.alt;
      return {
        ...frameImage(screen, FRAME_WIDTH),
        label: format(text ? say.frame : say.frameBare, { n: index + 1, text }),
      };
    }),
    album: albumLink(event.album, lang, words.held),
    next,
  };
}
