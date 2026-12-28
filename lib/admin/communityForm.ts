import type { AdminRow } from "./config";
import {
  COMMUNITY_LIMITS,
  communityEventSchema,
  communitySettingsSchema,
} from "./schemas";
import { badgeOf, type Badge } from "@/lib/community/badge";
import { COMMUNITY_TEXT_FIELDS } from "@/lib/community/copy";
import type { Point } from "@/lib/community/focus";
import { ribbonOf } from "@/lib/community/ribbon";
import { eventProblems, type EventToCheck } from "@/lib/community/rules";
import type { Lang } from "@/lib/i18n";
import type {
  CommunityCertificate,
  CommunityPart,
  WallFace,
} from "@/db/schema";
import { slugify } from "./order";

// The Community editors' forms (design.md §14.31–14.32), apart from React: a database row
// → the form's state, the state → the body the API takes, what a Creatives event brings
// in, and the checks that say where a problem is. Safe for the browser.

export type Size = { url: string; width: number; height: number };
export type Focus = { focusX: number; focusY: number };
export type FocusedPicture = Size & Focus;

const CENTRE: Focus = { focusX: 0.5, focusY: 0.5 };

export const SCREEN_TEXTS = [
  "tag",
  "heading",
  "line",
  "quote",
  "quoteSource",
] as const;
export type ScreenText = (typeof SCREEN_TEXTS)[number];
type French<T extends string> = `${T}Fr`;

/** `key` names a row of a list while it is edited; it is never sent. */
export type ScreenForm = FocusedPicture & {
  key: string;
  /** Absent until it is set. */
  focusSize?: number;
  /** Set by the agent tools; kept, not shown. */
  viewX?: number;
  viewY?: number;
} & Record<"alt" | ScreenText, string> &
  Record<French<"alt" | ScreenText>, string> & {
    isQuote: boolean;
    wall: "" | "close" | "wide" | "faces";
    /** Sent only while the wall shows faces. */
    wallFaces: WallFace[];
  };

export type PersonForm = { key: string; id?: string } & Record<
  "name" | "who" | "how" | "link" | "whoFr" | "howFr" | "photoAlt",
  string
> & { photoAltFr: string; photo: Size | null; agreed: boolean };

export type WordPlace = NonNullable<CommunityCertificate["word"]>;
/** The circled word's width, as a share of the certificate's. */
export const WORD_SIZE = { min: 0.03, max: 0.5, usual: 0.12 } as const;

const CERTIFICATE_TEXTS = [
  "title",
  "as",
  "asFr",
  "issuer",
  "date",
  "dateFr",
] as const;
export type CertificateForm = Size &
  Record<(typeof CERTIFICATE_TEXTS)[number], string> & {
    word: WordPlace | null;
    shown: boolean;
  };

export const PARTS = [
  "photos",
  "video",
  "story",
  "people",
  "certificate",
] as const;
export type Part = (typeof PARTS)[number];

export const EVENT_TEXTS = [
  "title",
  "slug",
  "badgeName",
  "badgeNote",
  "role",
  "startDate",
  "endDate",
  "dateLabel",
  "place",
  "videoUrl",
  "videoLine",
  "story",
] as const;
export type EventText = (typeof EVENT_TEXTS)[number];

export const FRENCH_TEXTS = [
  "title",
  "badgeName",
  "badgeNote",
  "dateLabel",
  "place",
  "role",
  "videoLine",
  "story",
] as const;
export type FrenchText = (typeof FRENCH_TEXTS)[number];

export type CommunityForm = Record<EventText, string> & {
  french: Record<FrenchText, string>;
  /** How the owner took part; null has no ribbon. */
  part: CommunityPart | null;
  partFr: string;
  /** "I don't know the exact day": the date in words is used. */
  undated: boolean;
  /** What the owner has from this event. Off: hidden, and left out when saving. */
  have: Record<Part, boolean>;
  photoEventId: number | null;
  badgeStyle: number;
  badgeImage: FocusedPicture | null;
  screens: ScreenForm[];
  videoPoster: Size | null;
  people: PersonForm[];
  certificate: CertificateForm | null;
  isPublished: boolean;
};

export type Body = Record<string, unknown>;

let made = 0;
const newKey = () => `row-${++made}`;

const text = (value: unknown) => (value == null ? "" : String(value));
const list = (value: unknown) =>
  (Array.isArray(value) ? value : []) as object[];
const share = (value: unknown) => (typeof value === "number" ? value : 0.5);

const sizeOf = (value: unknown): Size | null => {
  const from = value as Partial<Size> | null | undefined;
  return from?.url
    ? {
        url: from.url,
        width: Number(from.width) || 0,
        height: Number(from.height) || 0,
      }
    : null;
};

const focusedOf = (value: unknown): FocusedPicture | null => {
  const size = sizeOf(value);
  const from = value as Partial<Focus>;
  return (
    size && { ...size, focusX: share(from.focusX), focusY: share(from.focusY) }
  );
};

const blankTexts = <T extends string>(names: readonly T[]) =>
  Object.fromEntries(names.map((name) => [name, ""])) as Record<T, string>;

const optional = <T extends string>(from: object, names: readonly T[]) =>
  Object.fromEntries(
    names.flatMap((name) => {
      const value = (from as Body)[name];
      return typeof value === "number" ? [[name, value]] : [];
    }),
  ) as Partial<Record<T, number>>;
const PLACES = ["focusSize", "viewX", "viewY"] as const;

const wallOf = (value: unknown, faces: WallFace[]): ScreenForm["wall"] => {
  if (faces.length > 0) return "faces";
  return value === "close" || value === "wide" ? value : "";
};

export function newScreen(size: Size, from: object = {}): ScreenForm {
  const given = from as Record<string, unknown>;
  const texts = {} as Record<string, string>;
  for (const name of ["alt", ...SCREEN_TEXTS]) {
    texts[name] = text(given[name]);
    texts[`${name}Fr`] = text(given[`${name}Fr`]);
  }
  const wallFaces = (list(given.wallFaces) as WallFace[]).map(
    ({ x, y, size }) => ({ x, y, size }),
  );
  return {
    key: newKey(),
    ...size,
    focusX: share(given.focusX),
    focusY: share(given.focusY),
    ...optional(given, PLACES),
    ...(texts as Record<"alt" | ScreenText, string> &
      Record<French<"alt" | ScreenText>, string>),
    isQuote: texts.quote !== "",
    wall: wallOf(given.wall, wallFaces),
    wallFaces,
  };
}

export const newPerson = (from: object = {}): PersonForm => {
  const p = from as Record<string, unknown>;
  const photo = p.photo as Record<string, unknown> | undefined;
  return {
    key: newKey(),
    ...(p.id ? { id: String(p.id) } : {}),
    name: text(p.name),
    who: text(p.who),
    whoFr: text(p.whoFr),
    how: text(p.how),
    howFr: text(p.howFr),
    link: text(p.link),
    photo: sizeOf(photo),
    photoAlt: text(photo?.alt),
    photoAltFr: text(photo?.altFr),
    agreed: p.agreed === true,
  };
};

function certificateOf(value: unknown): CertificateForm | null {
  const size = sizeOf(value);
  if (!size) return null;
  const from = value as Partial<CommunityCertificate>;
  return {
    ...size,
    ...(Object.fromEntries(
      CERTIFICATE_TEXTS.map((name) => [name, text(from[name])]),
    ) as Record<(typeof CERTIFICATE_TEXTS)[number], string>),
    word: from.word ? { ...from.word } : null,
    shown: from.shown === true,
  };
}

/**
 * A picture for the certificate: what was written stays. The circle does too when it is
 * the same paper, covered differently. A new one is shown.
 */
export function withCertificatePicture(
  now: CertificateForm | null,
  size: Size,
): CertificateForm {
  if (!now) return { ...certificateOf(size)!, shown: true };
  const ratio = (one: Size) => one.width / one.height;
  const same = Math.abs(ratio(now) / ratio(size) - 1) < 0.01;
  return { ...now, ...size, word: same ? now.word : null };
}

export const emptyCommunityEvent = (): CommunityForm => ({
  ...blankTexts(EVENT_TEXTS),
  french: blankTexts(FRENCH_TEXTS),
  part: null,
  partFr: "",
  undated: false,
  have: {
    photos: false,
    video: false,
    story: false,
    people: false,
    certificate: false,
  },
  photoEventId: null,
  badgeStyle: 1,
  badgeImage: null,
  screens: [],
  videoPoster: null,
  people: [],
  certificate: null,
  isPublished: false,
});

export function communityFormFromRow(row: AdminRow): CommunityForm {
  const fr =
    (row.translations as { fr?: Record<string, unknown> } | null)?.fr ?? {};
  const texts = Object.fromEntries(
    EVENT_TEXTS.map((name) => [name, text(row[name])]),
  ) as Record<EventText, string>;
  const screens = list(row.screens).map((s) => newScreen(sizeOf(s)!, s));
  const people = list(row.people).map(newPerson);
  const certificate = certificateOf(row.certificate);
  return {
    ...texts,
    french: Object.fromEntries(
      FRENCH_TEXTS.map((name) => [name, text(fr[name])]),
    ) as Record<FrenchText, string>,
    part: (row.part as CommunityPart | null) ?? null,
    partFr: text(row.partFr),
    undated: texts.dateLabel !== "",
    have: {
      photos: screens.length > 0,
      video: texts.videoUrl !== "",
      story: texts.story !== "",
      people: people.length > 0,
      certificate: certificate !== null,
    },
    photoEventId: (row.photoEventId as number | null) ?? null,
    badgeStyle: Number(row.badgeStyle) || 1,
    badgeImage: focusedOf(row.badgeImage),
    screens,
    videoPoster: sizeOf(row.videoPoster),
    people,
    certificate,
    isPublished: row.isPublished === true,
  };
}

/** What the server kept, in rows that keep their names, so nothing on screen jumps. */
export function keptForm(row: AdminRow, sent: CommunityForm): CommunityForm {
  const kept = communityFormFromRow(row);
  const named = <T extends { key: string }>(rows: T[], before: T[]) =>
    rows.length === before.length
      ? rows.map((item, i) => ({ ...item, key: before[i].key }))
      : rows;
  return {
    ...kept,
    screens: named(kept.screens, sent.screens),
    people: named(kept.people, sent.people),
    // A part that is on and still empty stays open.
    have: Object.fromEntries(
      PARTS.map((part) => [part, kept.have[part] || sent.have[part]]),
    ) as Record<Part, boolean>,
  };
}

/** The written ones of some texts, trimmed: a blank one is not sent. */
const written = (from: object, names: readonly string[]) =>
  Object.fromEntries(
    names
      .map((name) => [name, text((from as Body)[name]).trim()])
      .filter(([, value]) => value !== ""),
  );
const andFrench = (names: readonly string[]) =>
  names.flatMap((name) => [name, `${name}Fr`]);

const wallBody = ({ wall, wallFaces }: ScreenForm): Body => {
  if (wall !== "faces") return wall ? { wall } : {};
  return wallFaces.length > 0 ? { wallFaces } : {};
};

const screenBody = (screen: ScreenForm): Body => ({
  url: screen.url,
  width: screen.width,
  height: screen.height,
  focusX: screen.focusX,
  focusY: screen.focusY,
  ...optional(screen, PLACES),
  alt: screen.alt.trim(),
  ...written(screen, [
    "altFr",
    ...andFrench(["tag", "heading", "line"]),
    ...(screen.isQuote ? andFrench(["quote", "quoteSource"]) : []),
  ]),
  ...wallBody(screen),
});

const personBody = (person: PersonForm): Body => ({
  ...(person.id ? { id: person.id } : {}),
  name: person.name.trim(),
  ...written(person, [...andFrench(["who", "how"]), "link"]),
  ...(person.photo
    ? {
        photo: {
          ...person.photo,
          alt: person.photoAlt.trim(),
          ...(person.photoAltFr.trim()
            ? { altFr: person.photoAltFr.trim() }
            : {}),
        },
      }
    : {}),
  agreed: person.agreed,
});

const certificateBody = (certificate: CertificateForm): Body => ({
  url: certificate.url,
  width: certificate.width,
  height: certificate.height,
  title: certificate.title.trim(),
  ...written(certificate, CERTIFICATE_TEXTS.slice(1)),
  ...(certificate.word ? { word: certificate.word } : {}),
  shown: certificate.shown,
});

export function communityBody(form: CommunityForm): Body {
  const { have, undated } = form;
  const orNull = (value: string) => value.trim() || null;
  return {
    title: form.title.trim(),
    slug: form.slug.trim(),
    badgeName: form.badgeName.trim(),
    badgeNote: orNull(form.badgeNote),
    role: form.role.trim(),
    part: form.part,
    partFr: form.part ? orNull(form.partFr) : null,
    startDate: undated ? null : orNull(form.startDate),
    endDate: undated ? null : orNull(form.endDate),
    dateLabel: undated ? orNull(form.dateLabel) : null,
    place: orNull(form.place),
    photoEventId: form.photoEventId,
    badgeStyle: form.badgeStyle,
    badgeImage: form.badgeImage,
    screens: have.photos ? form.screens.map(screenBody) : [],
    videoUrl: have.video ? orNull(form.videoUrl) : null,
    videoLine: have.video ? orNull(form.videoLine) : null,
    videoPoster: have.video ? form.videoPoster : null,
    story: have.story ? orNull(form.story) : null,
    people: have.people ? form.people.map(personBody) : [],
    certificate:
      have.certificate && form.certificate
        ? certificateBody(form.certificate)
        : null,
    isPublished: form.isPublished,
    translations: {
      fr: written(
        form.french,
        FRENCH_TEXTS.filter(
          (name) =>
            (name !== "videoLine" || have.video) &&
            (name !== "story" || have.story) &&
            (name !== "dateLabel" || undated),
        ),
      ),
    },
  };
}

/** The fields of `body` that differ from what is saved: what an edit sends. */
export function changedFields(body: Body, saved: Body): Body {
  return Object.fromEntries(
    Object.entries(body).filter(
      ([name, value]) => JSON.stringify(value) !== JSON.stringify(saved[name]),
    ),
  );
}

/** What saving would remove because its part was turned off: "12 photos and the story". */
export function removedBySaving(form: CommunityForm): string | null {
  const { have } = form;
  const n = (count: number, one: string, many: string) =>
    count === 0 ? [] : [`${count} ${count === 1 ? one : many}`];
  const parts = [
    ...(have.photos ? [] : n(form.screens.length, "photo", "photos")),
    ...(!have.video && form.videoUrl.trim() ? ["the video"] : []),
    ...(!have.story && form.story.trim() ? ["the story"] : []),
    ...(have.people ? [] : n(form.people.length, "person", "people")),
    ...(!have.certificate && form.certificate ? ["the certificate"] : []),
  ];
  if (parts.length === 0) return null;
  return parts.length === 1
    ? parts[0]
    : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}

/** The badge as the form stands. */
export function formBadge(form: CommunityForm, lang: Lang): Badge {
  const own = (name: "badgeName" | "badgeNote" | "dateLabel") =>
    (lang === "fr" && form.french[name].trim()) || form[name].trim();
  const day = /^\d{4}-\d{2}-\d{2}$/;
  return badgeOf(
    {
      badgeName: own("badgeName"),
      badgeNote: own("badgeNote") || null,
      badgeStyle: form.badgeStyle,
      badgeImage: form.badgeImage,
      startDate:
        !form.undated && day.test(form.startDate) ? form.startDate : null,
      endDate: null,
      dateLabel: form.undated ? own("dateLabel") || null : null,
      screens: form.have.photos ? form.screens : [],
      ribbon: ribbonOf(form, lang),
    },
    lang,
  );
}

/** Another way of taking part. The French written for the one before goes with it. */
export const withPart = (
  form: CommunityForm,
  part: CommunityPart | null,
): CommunityForm => (part === form.part ? form : { ...form, part, partFr: "" });

// ---- the title fills the address and the badge -------------------------------------

/** As much of a title as the badge holds, whole words when there is more than one. */
export function badgeNameFrom(title: string): string {
  const name = title.trim();
  if (name.length <= 28) return name;
  const cut = name.slice(0, 29);
  const end = cut.lastIndexOf(" ");
  return (end > 0 ? cut.slice(0, end) : cut.slice(0, 28)).trim();
}

/** A new title. The address and the badge name follow it until they are typed. */
export function withTitle(
  form: CommunityForm,
  title: string,
  follow: { slug: boolean; badgeName: boolean },
): CommunityForm {
  return {
    ...form,
    title,
    ...(follow.slug ? { slug: slugify(title) } : {}),
    ...(follow.badgeName ? { badgeName: badgeNameFrom(title) } : {}),
  };
}

// ---- starting from a Creatives event -----------------------------------------------

export type CreativesEvent = {
  id: number;
  title: string;
  eventDate: string;
  place: string;
  role: string;
  isPublished: boolean;
  french: { title: string; place: string; role: string };
  /** The cover first, then the pictures, each once. */
  pictures: (Size & {
    alt: string;
    altFr: string;
    line: string;
    lineFr: string;
  })[];
};

export function creativesEventFromRow(row: AdminRow): CreativesEvent {
  const fr =
    (row.translations as { fr?: Record<string, unknown> } | null)?.fr ?? {};
  const cover = {
    url: row.coverUrl,
    width: row.coverWidth,
    height: row.coverHeight,
    alt: row.coverAlt,
    altFr: fr.coverAlt,
  };
  const seen = new Set<string>();
  const pictures: CreativesEvent["pictures"] = [];
  for (const item of [cover, ...list(row.images)] as Record<
    string,
    unknown
  >[]) {
    const size = sizeOf(item);
    if (!size || seen.has(size.url)) continue;
    seen.add(size.url);
    pictures.push({
      ...size,
      alt: text(item.alt),
      altFr: text(item.altFr),
      line: text(item.caption),
      lineFr: text(item.captionFr),
    });
  }
  return {
    id: row.id,
    title: text(row.title),
    eventDate: text(row.eventDate),
    place: text(row.place),
    role: text(row.role),
    isPublished: row.isPublished === true,
    french: {
      title: text(fr.title),
      place: text(fr.place),
      role: text(fr.role),
    },
    pictures,
  };
}

/** Links the event and fills what is empty from it. Nothing already typed changes. */
export function fromCreatives(
  form: CommunityForm,
  event: CreativesEvent,
  follow: { slug: boolean; badgeName: boolean },
): CommunityForm {
  const titled = form.title.trim()
    ? form
    : withTitle(form, event.title, follow);
  // A role longer than this one allows is left for the owner to write.
  const role = event.role.length <= 40 ? event.role : "";
  const fill = (own: string, theirs: string) => (own.trim() ? own : theirs);
  // The French goes with the English it translates, not with other words.
  const french = (name: "title" | "place" | "role", theirs: string) =>
    form[name].trim() && form[name].trim() !== theirs.trim()
      ? form.french[name]
      : fill(form.french[name], event.french[name]);
  return {
    ...titled,
    photoEventId: event.id,
    startDate: form.undated
      ? form.startDate
      : fill(form.startDate, event.eventDate),
    place: fill(form.place, event.place),
    role: fill(form.role, role),
    french: {
      ...form.french,
      title: french("title", event.title),
      place: french("place", event.place),
      role: role ? french("role", role) : form.french.role,
    },
  };
}

/** Adds the ticked pictures that are not here yet, while there is room. */
export function withPictures(
  form: CommunityForm,
  pictures: CreativesEvent["pictures"],
): CommunityForm {
  const here = new Set(form.screens.map((screen) => screen.url));
  const room = COMMUNITY_LIMITS.screens - form.screens.length;
  const added = pictures
    .filter((picture) => !here.has(picture.url))
    .slice(0, Math.max(0, room))
    .map(({ url, width, height, ...texts }) =>
      newScreen({ url, width, height }, { ...texts, ...CENTRE }),
    );
  if (added.length === 0) return form;
  return {
    ...form,
    screens: [...form.screens, ...added],
    have: { ...form.have, photos: true },
  };
}

// ---- problems ------------------------------------------------------------------------

/** `translations.fr.title` → `fr:title`; `screens.2.heading` as it is. */
const place = (path: PropertyKey[]): string =>
  path[0] === "translations"
    ? `fr:${String(path[2] ?? "")}`
    : path.map(String).join(".") || "_";

type Schema = typeof communityEventSchema | typeof communitySettingsSchema;

function schemaProblems(schema: Schema, body: Body): Record<string, string> {
  const result = schema.safeParse(body);
  const found: Record<string, string> = {};
  if (!result.success)
    for (const issue of result.error.issues)
      found[place(issue.path)] ??= issue.message;
  return found;
}

/** Every problem, by the place in the form where it shows. */
export function communityProblems(form: CommunityForm): Record<string, string> {
  const body = communityBody(form);
  const found = schemaProblems(communityEventSchema, body);
  if (form.have.photos)
    form.screens.forEach((screen, i) => {
      if (screen.isQuote && !screen.quote.trim())
        found[`screens.${i}.quote`] ??= "Write the quote, or turn this off.";
      if (form.isPublished && !screen.alt.trim())
        found[`screens.${i}.alt`] ??= "Describe the picture before publishing.";
    });
  if (form.have.people && form.isPublished)
    form.people.forEach((person, i) => {
      if (person.photo && !person.photoAlt.trim())
        found[`people.${i}.photo.alt`] ??=
          "Describe the picture before publishing.";
    });
  // The rules about the whole event; those about one picture are placed above.
  const { screens, people, startDate, ...rest } = eventProblems(
    body as EventToCheck,
  );
  void screens;
  void people;
  if (startDate) {
    if (form.undated) found.dateLabel ??= "Enter the date to show.";
    else found.startDate ??= "Enter the first day.";
  }
  return { ...rest, ...found };
}

/** Is the problem in the French half of the form? */
export const isFrenchPlace = (key: string) =>
  key === "partFr" || key.startsWith("fr:") || key.endsWith("Fr");

// ---- the settings --------------------------------------------------------------------

export type SettingsForm = Record<
  (typeof COMMUNITY_TEXT_FIELDS)[number],
  string
> & {
  hero: FocusedPicture | null;
  heroAlt: string;
  heroAltFr: string;
  points: Point[];
  marqueeWords: string[];
  french: Record<(typeof COMMUNITY_TEXT_FIELDS)[number], string> & {
    marqueeWords: string[];
  };
};

export function settingsFormFromRow(row: Body): SettingsForm {
  const fr =
    (row.translations as { fr?: Record<string, unknown> } | null)?.fr ?? {};
  const texts = (from: Body) =>
    Object.fromEntries(
      COMMUNITY_TEXT_FIELDS.map((name) => [name, text(from[name])]),
    ) as Record<(typeof COMMUNITY_TEXT_FIELDS)[number], string>;
  const hero = row.heroImage as Body | null;
  const words = (value: unknown) => (list(value) as unknown[]).map(String);
  return {
    ...texts(row),
    hero: focusedOf(hero),
    heroAlt: text(hero?.alt),
    heroAltFr: text(hero?.altFr),
    points: (list(row.heroPoints) as Point[]).map(({ x, y }) => ({ x, y })),
    marqueeWords: words(row.marqueeWords),
    french: { ...texts(fr), marqueeWords: words(fr.marqueeWords) },
  };
}

export function settingsBody(form: SettingsForm): Body {
  return {
    ...Object.fromEntries(
      COMMUNITY_TEXT_FIELDS.map((name) => [name, form[name].trim() || null]),
    ),
    heroImage: form.hero && {
      ...form.hero,
      alt: form.heroAlt.trim(),
      ...(form.heroAltFr.trim() ? { altFr: form.heroAltFr.trim() } : {}),
    },
    heroPoints: form.hero ? form.points : [],
    marqueeWords: form.marqueeWords,
    translations: {
      fr: {
        ...written(form.french, COMMUNITY_TEXT_FIELDS),
        ...(form.french.marqueeWords.length > 0
          ? { marqueeWords: form.french.marqueeWords }
          : {}),
      },
    },
  };
}

export const settingsProblems = (form: SettingsForm) =>
  schemaProblems(communitySettingsSchema, settingsBody(form));
