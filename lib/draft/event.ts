import {
  newScreen,
  type CommunityForm,
  type CreativesEvent,
  type FocusedPicture,
  type ScreenForm,
  type Size,
} from "@/lib/admin/communityForm";
import { COMMUNITY_LIMITS } from "@/lib/admin/schemas";
import { fullDate } from "@/lib/community/dates";
import { ribbonOf } from "@/lib/community/ribbon";
import type { Draft, DraftCheck } from "./answer";
import { atCentre, placesFrom, type Placed } from "./client";
import type { FocusOf } from "./faces";
import { FIELD_NAMES, type DraftField } from "./limits";
import type { DraftPicture, DraftRequest } from "./request";

// "Draft with AI" in the event editor (design.md §13.89, D101), apart from React: which
// pictures it may choose from, what is sent, what an answer changes in the form, and what
// Undo puts back. An answer fills empty fields only, and has no way to the people met, the
// wall, a quote, the French, the event's own details or Published.

const MOST = COMMUNITY_LIMITS.screens;

// ---- the pictures to choose from -----------------------------------------------------

/** One picture of the grid. */
export type Choice = Size & {
  /** Its label in the request, by its place in the grid: "P07". */
  id: string;
  /** Its row in the event, when it is in it already. */
  key?: string;
  /** What came with it from Creatives, in both languages. */
  alt: string;
  altFr: string;
  line: string;
  lineFr: string;
};

const NO_WORDS = { alt: "", altFr: "", line: "", lineFr: "" };

/**
 * The event's own pictures, then the Creatives event's, then those uploaded to choose
 * from; each once. The certificate and the pictures of people met are never among them.
 */
export function choicesOf(
  form: CommunityForm,
  album: CreativesEvent | undefined,
  uploaded: readonly Size[],
): Choice[] {
  const seen = new Set(
    [form.certificate, ...form.people.map(({ photo }) => photo)].flatMap(
      (picture) => (picture ? [picture.url] : []),
    ),
  );
  return [
    ...form.screens.map(({ key, url, width, height, ...words }) => ({
      key,
      url,
      width,
      height,
      alt: words.alt,
      altFr: words.altFr,
      line: words.line,
      lineFr: words.lineFr,
    })),
    ...(album?.pictures ?? []),
    ...uploaded.map((size) => ({ ...NO_WORDS, ...size })),
  ]
    .filter(({ url }) => !seen.has(url) && seen.add(url))
    .map((picture, index) => ({
      ...picture,
      id: `P${String(index + 1).padStart(2, "0")}`,
    }));
}

/** How many more pictures the event can hold. */
export const roomIn = (form: CommunityForm) =>
  Math.max(0, MOST - form.screens.length);

const isEmpty = (screen: ScreenForm) =>
  atCentre(screen) || FIELD_NAMES.some((field) => !screen[field].trim());

/** Whether a press could fill anything. */
export function canFill(
  form: CommunityForm,
  ticked: readonly Choice[],
  story: boolean,
): boolean {
  const mine = new Set(ticked.map(({ key }) => key));
  return (
    story ||
    (roomIn(form) > 0 && ticked.some(({ key }) => !key)) ||
    form.screens.some((screen) => mine.has(screen.key) && isEmpty(screen))
  );
}

// ---- what is sent --------------------------------------------------------------------

/** The event's own fields, which the drafting is also given. */
function eventOf(form: CommunityForm) {
  const day = /^\d{4}-\d{2}-\d{2}$/;
  const date = (value: string) => (day.test(value) ? value : null);
  const dates = fullDate({
    startDate: form.undated ? null : date(form.startDate),
    endDate: form.undated ? null : date(form.endDate),
    dateLabel: form.undated ? form.dateLabel.trim() || null : null,
  });
  return {
    title: form.title.trim().slice(0, 120),
    dates: dates.slice(0, 80),
    place: form.place.trim().slice(0, 80),
    ...(form.part ? { part: form.part } : {}),
    role: form.role.trim().slice(0, 40),
  };
}

/** The same, in words, for the owner to see. */
export function eventInWords(form: CommunityForm): string {
  const { title, dates, place, role } = eventOf(form);
  const part = ribbonOf({ part: form.part }, "en")?.text;
  return [title, dates, place, part, role].filter(Boolean).join(", ");
}

/** A picture as it is sent: what is written about it stays as it is. */
function sentPicture(
  { id, key, url, width, height, alt, line }: Choice,
  form: CommunityForm,
  album: CreativesEvent | undefined,
  found?: FocusOf,
): DraftPicture {
  const screen = form.screens.find((one) => one.key === key);
  const caption = album?.pictures.find((one) => one.url === url)?.line ?? "";
  return {
    id,
    url,
    width,
    height,
    inEvent: screen !== undefined,
    ...(found ? { note: found.note } : {}),
    alt: (screen?.alt ?? alt).trim().slice(0, 200),
    heading: (screen?.heading ?? "").trim().slice(0, 80),
    line: (screen?.line ?? line).trim().slice(0, 240),
    tag: (screen?.tag ?? "").trim().slice(0, 40),
    ...(screen && caption !== screen.line
      ? { caption: caption.trim().slice(0, 200) }
      : {}),
  };
}

export function draftBody(
  form: CommunityForm,
  {
    eventId,
    album,
    ticked,
    found,
    words,
    asStory,
    keep,
  }: {
    eventId?: number;
    album?: CreativesEvent;
    ticked: readonly Choice[];
    found: readonly FocusOf[];
    words: string;
    asStory: boolean;
    keep: number;
  },
): DraftRequest {
  return {
    ...(eventId ? { eventId } : {}),
    ...eventOf(form),
    words: words.trim(),
    asStory: asStory && words.trim() !== "" && !form.story.trim(),
    keep: ticked.some(({ key }) => !key) ? Math.min(keep, roomIn(form)) : 0,
    pictures: ticked.map((choice) =>
      sentPicture(
        choice,
        form,
        album,
        found.find(({ id }) => id === choice.id),
      ),
    ),
  };
}

/** "Draft again": one picture of the event, whose words are written over. */
export function againBody(
  form: CommunityForm,
  screen: ScreenForm,
  album: CreativesEvent | undefined,
  eventId?: number,
): DraftRequest {
  const choice = { ...screen, id: "P01" };
  return {
    ...(eventId ? { eventId } : {}),
    ...eventOf(form),
    asStory: false,
    keep: 0,
    pictures: [sentPicture(choice, form, album)],
    only: "P01",
  };
}

// ---- what an answer changes ----------------------------------------------------------

type Filled = Partial<Pick<ScreenForm, DraftField> & Placed>;

/** One line of "Please check": the picture by its address, whether it is in or not. */
export type Check = Pick<DraftCheck, "field" | "text"> & {
  why: DraftCheck["why"] | "no-faces" | "faces-off";
  url?: string;
};

export type Landing = {
  /** New pictures, for the end of the event. */
  added: ScreenForm[];
  /** What goes in the pictures already there, by row, and what they held before. */
  fill: ReadonlyMap<string, Filled>;
  before: ReadonlyMap<string, Filled>;
  badge: FocusedPicture | null;
  story: string | null;
  /** The rows that were there, and which of the two parts it opens were open. */
  rows: ReadonlySet<string>;
  open: { photos: boolean; story: boolean };
  /** Everything it wrote, as `markOf` names it. */
  marks: string[];
  /** The pictures it would put on the wall. Only said: the wall is the owner's. */
  wall: string[];
  check: Check[];
};

/**
 * The name of something the AI wrote: where it is and what it says. An edited field says
 * something else, so its mark goes by itself.
 */
export const markOf = (at: string, value: string) => `${at}=${value}`;
export const placeMark = (
  at: string,
  {
    focusX,
    focusY,
    focusSize,
  }: { focusX: number; focusY: number; focusSize?: number },
) => markOf(`${at}.focus`, [focusX, focusY, focusSize].join());

const marksOf = (key: string, filled: Filled, screen: ScreenForm): string[] => [
  ...FIELD_NAMES.flatMap((field) =>
    filled[field] ? [markOf(`${key}.${field}`, filled[field])] : [],
  ),
  ...("focusX" in filled ? [placeMark(key, { ...screen, ...filled })] : []),
];

/** A picture put in the event: what came with it, where its faces are, no other words. */
function chosenScreen(choice: Choice, found?: FocusOf): [ScreenForm, Filled] {
  const { url, width, height, alt, altFr, line, lineFr } = choice;
  const screen = newScreen(
    { url, width, height },
    { alt, altFr, line, lineFr },
  );
  const place = found && placesFrom([screen], [{ ...found, id: screen.key }]);
  const placed: Filled = place?.get(screen.key) ?? {};
  return [{ ...screen, ...placed }, placed];
}

const before = (screen: ScreenForm, filled: Filled): Filled =>
  Object.fromEntries(
    Object.keys(filled).map((name) => [name, screen[name as keyof Filled]]),
  );

/** An answer, held against the form as it is now: whatever has been filled stays. */
export function landingOf(
  form: CommunityForm,
  choices: readonly Choice[],
  found: readonly FocusOf[],
  draft: Draft,
): Landing {
  const added: ScreenForm[] = [];
  const fill = new Map<string, Filled>();
  const marks: string[] = [];
  const wall: string[] = [];
  const by = (id: string | undefined) => choices.find((one) => one.id === id);
  // A picture the owner took out meanwhile stays out; one brought in by hand is there.
  const inEvent = (choice: Choice) =>
    form.screens.find(({ key, url }) =>
      choice.key ? key === choice.key : url === choice.url,
    );

  // The pictures of the event: their places, then the words they lack.
  for (const choice of choices) {
    const screen = inEvent(choice);
    const face = found.find(({ id }) => id === choice.id);
    if (!screen || !face) continue;
    const place = placesFrom([screen], [{ ...face, id: screen.key }]);
    for (const [key, placed] of place) fill.set(key, { ...placed });
  }
  for (const one of draft.pictures) {
    const choice = by(one.id);
    if (!choice) continue;
    const screen = inEvent(choice);
    if (!screen && (choice.key || added.length >= roomIn(form))) continue;
    const [target, placed] = screen
      ? [screen, fill.get(screen.key) ?? {}]
      : chosenScreen(
          choice,
          found.find(({ id }) => id === choice.id),
        );
    const filled: Filled = { ...placed };
    for (const field of FIELD_NAMES)
      if (one[field] && !target[field].trim()) filled[field] = one[field];
    if (one.wall) wall.push(target.key);
    if (screen) {
      if (Object.keys(filled).length > 0) fill.set(screen.key, filled);
    } else {
      added.push({ ...target, ...filled });
      marks.push(...marksOf(target.key, filled, target));
    }
  }
  for (const [key, filled] of fill)
    marks.push(
      ...marksOf(
        key,
        filled,
        form.screens.find((one) => one.key === key)!,
      ),
    );

  const landed = [
    ...form.screens.map((screen) => ({ ...screen, ...fill.get(screen.key) })),
    ...added,
  ];
  const onBadge = landed.find(({ url }) => url === by(draft.badge)?.url);
  const badge: FocusedPicture | null =
    onBadge && !form.badgeImage
      ? {
          url: onBadge.url,
          width: onBadge.width,
          height: onBadge.height,
          focusX: onBadge.focusX,
          focusY: onBadge.focusY,
        }
      : null;
  if (badge) marks.push(placeMark("badge", badge));
  const story = (!form.story.trim() && draft.story) || null;
  if (story) marks.push(markOf("story", story));

  return {
    added,
    fill,
    before: new Map(
      form.screens.flatMap((screen) => {
        const filled = fill.get(screen.key);
        return filled ? [[screen.key, before(screen, filled)]] : [];
      }),
    ),
    badge,
    story,
    rows: new Set(form.screens.map(({ key }) => key)),
    open: { photos: form.have.photos, story: form.have.story },
    marks,
    wall,
    check: draft.check.flatMap(({ id, why, field, text }) => {
      const url = by(id)?.url;
      const screen = landed.find((one) => one.url === url);
      // What was left empty and has been written since needs no look.
      if (field && (!screen || screen[field].trim())) return [];
      if (why === "story" && !story) return [];
      return [{ why, field, text, url }];
    }),
  };
}

export const withLanding = (
  form: CommunityForm,
  landing: Landing,
): CommunityForm => ({
  ...form,
  screens: [
    ...form.screens.map((one) => ({ ...one, ...landing.fill.get(one.key) })),
    ...landing.added,
  ],
  badgeImage: landing.badge ?? form.badgeImage,
  story: landing.story ?? form.story,
  have: {
    ...form.have,
    photos:
      form.have.photos || landing.added.length > 0 || landing.fill.size > 0,
    story: form.have.story || landing.story !== null,
  },
});

/**
 * Undo: every field it filled holds what it held before, and the pictures it brought are
 * gone, with those added from "Not picked" (`more`). What the owner did elsewhere stays.
 */
export function withoutLanding(
  form: CommunityForm,
  landing: Landing,
  more: ReadonlySet<string>,
): CommunityForm {
  const gone = new Set([...landing.added.map(({ key }) => key), ...more]);
  const screens = form.screens
    .filter(({ key }) => !gone.has(key))
    .map((one) => ({ ...one, ...landing.before.get(one.key) }));
  return {
    ...form,
    screens,
    badgeImage:
      landing.badge && form.badgeImage?.url === landing.badge.url
        ? null
        : form.badgeImage,
    story: landing.story === null ? form.story : "",
    have: {
      ...form.have,
      // Photos of the owner's own, added since, keep their section open.
      photos:
        landing.open.photos ||
        screens.some(({ key }) => !landing.rows.has(key)),
      story: landing.story === null ? form.have.story : landing.open.story,
    },
  };
}

/** One of "Not picked", put last with its focus point. */
export const chosen = (choice: Choice, found: readonly FocusOf[]) =>
  chosenScreen(
    choice,
    found.find(({ id }) => id === choice.id),
  )[0];

export const withScreen = (
  form: CommunityForm,
  screen: ScreenForm,
): CommunityForm =>
  roomIn(form) === 0
    ? form
    : {
        ...form,
        screens: [...form.screens, screen],
        have: { ...form.have, photos: true },
      };

/** "Draft again" on one picture: its words, but for those the owner changed meanwhile. */
export function againOf(
  then: ScreenForm,
  now: ScreenForm,
  draft: Draft,
): { fill: Filled; before: Filled; marks: string[]; check: Check[] } {
  const [one] = draft.pictures;
  const fill: Filled = {};
  for (const field of FIELD_NAMES)
    if (one?.[field] && now[field] === then[field]) fill[field] = one[field];
  return {
    fill,
    before: before(now, fill),
    marks: marksOf(now.key, fill, now),
    check: draft.check.map(({ why, field, text }) => ({ why, field, text })),
  };
}

export const withWords = (
  form: CommunityForm,
  key: string,
  words: Filled,
): CommunityForm => ({
  ...form,
  screens: form.screens.map((one) =>
    one.key === key ? { ...one, ...words } : one,
  ),
});
