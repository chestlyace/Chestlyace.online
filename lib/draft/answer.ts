import { z } from "zod";
import { invents, knownFrom, withCapitals, type Known } from "./facts";
import type { DraftPicture, DraftRequest } from "./request";
import { markedStory } from "./story";

// The rules no draft can break (docs/content-schema.md §5b), applied to whatever the model
// answered. What is not in its shape is refused whole; the rest is checked picture by
// picture and field by field. Pure.

const CHILD = ["no", "in-the-picture", "close-up"] as const;

const drafted = z.strictObject({
  id: z.string(),
  alt: z.string(),
  heading: z.string(),
  line: z.string(),
  tag: z.string(),
  facts: z.array(z.string()),
  child: z.enum(CHILD),
  goodForWall: z.boolean(),
});
const answered = z.strictObject({
  pictures: z.array(drafted),
  badge: z.string(),
  notes: z.array(z.strictObject({ id: z.string(), text: z.string() })),
});
const answeredWithStory = answered.extend({ story: z.string() }).strict();

/** The JSON schema of the answer. It can't say how long a text or a list may be. */
export function answerSchema(withStory: boolean) {
  const text = { type: "string" };
  const object = (properties: Record<string, unknown>) => ({
    type: "object",
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  });
  return object({
    pictures: {
      type: "array",
      items: object({
        id: text,
        alt: text,
        heading: text,
        line: text,
        tag: text,
        facts: { type: "array", items: text },
        child: { type: "string", enum: [...CHILD] },
        goodForWall: { type: "boolean" },
      }),
    },
    badge: text,
    ...(withStory ? { story: text } : {}),
    notes: { type: "array", items: object({ id: text, text }) },
  });
}

/** The longest each may be, as the event's own limits (§5a). */
export const FIELDS = { alt: 200, heading: 80, line: 240, tag: 40 } as const;
export type DraftField = keyof typeof FIELDS;
const FIELD_NAMES = Object.keys(FIELDS) as DraftField[];
const MOST_NOTES = 10;
const LONGEST_NOTE = 200;

/** Whether this press also marks the story. */
export const wantsStory = (request: DraftRequest) =>
  request.only === undefined && request.asStory && !!request.words;

export type DraftedPicture = { id: string; wall?: true } & Partial<
  Record<DraftField, string>
>;

/** Why the owner should look at something. */
export type DraftCheck = {
  id?: string;
  why:
    | "child" // someone may be under 18
    | "child-close" // the same, close up: the picture was left out
    | "fact" // the field was left empty: it said something the owner didn't
    | "long" // the field was left empty: it was too long
    | "unsure" // the model's own doubt, in `text` when it can be shown
    | "unread" // the picture couldn't be read
    | "story"; // a word was changed, so the story is as it was typed
  field?: DraftField;
  text?: string;
};

export type Draft = {
  pictures: DraftedPicture[];
  badge?: string;
  story?: string;
  check: DraftCheck[];
};

// A second look at the model's own: a text that speaks of a child says there is one.
const CHILD_WORDS =
  /\b(?:child|children|kids?|boys?|girls?|bab(?:y|ies)|toddlers?|teen(?:s|agers?)?|pupils?|schoolchildren|schoolboys?|schoolgirls?)\b/i;

/** What the owner said about the event, and the texts one picture already has. */
const saidOf = (request: DraftRequest, picture?: DraftPicture): Known =>
  knownFrom([
    request.words,
    request.title,
    request.dates,
    request.place,
    request.part,
    request.role,
    ...(picture
      ? [
          picture.alt,
          picture.heading,
          picture.line,
          picture.tag,
          picture.caption,
        ]
      : []),
  ]);

const tidy = (text: string) => text.replace(/\s+/gu, " ").trim();

/** The model's answer, held to the rules; null when it isn't an answer. */
export function draftFrom(
  request: DraftRequest,
  body: unknown,
  /** The pictures the model was given; the others couldn't be read. */
  given: ReadonlySet<string>,
): Draft | null {
  const story = wantsStory(request);
  const read = (story ? answeredWithStory : answered).safeParse(body);
  if (!read.success) return null;
  const answer = read.data;

  const check: DraftCheck[] = [];
  const seen = new Set<string>();
  const picked: DraftedPicture[] = [];
  const own = new Map<string, DraftedPicture>();
  /** The pictures the draft is about, and who among them may be on the badge. */
  const kept = new Set<string>();
  const safe = new Set<string>();

  for (const one of answer.pictures) {
    const picture = request.pictures.find(({ id }) => id === one.id);
    if (!picture || !given.has(one.id) || seen.has(one.id)) continue;
    if (request.only !== undefined && one.id !== request.only) continue;
    seen.add(one.id);

    const child =
      one.child !== "no" ||
      FIELD_NAMES.some((field) => CHILD_WORDS.test(one[field]));
    const isNew = !picture.inEvent && request.only === undefined;
    if (isNew) {
      if (picked.length >= request.keep) continue;
      if (one.child === "close-up") {
        check.push({ id: one.id, why: "child-close" });
        continue;
      }
    }
    kept.add(one.id);
    if (child) check.push({ id: one.id, why: "child" });
    else safe.add(one.id);

    const known = saidOf(request, picture);
    const filled: DraftedPicture = { id: one.id };
    for (const field of FIELD_NAMES) {
      // Only empty fields, but for "Draft again", which is asked to write over them.
      if (picture[field] && request.only === undefined) continue;
      const text = withCapitals(tidy(one[field]));
      if (!text) continue;
      if (text.length > FIELDS[field])
        check.push({ id: one.id, why: "long", field, text });
      else if (invents(tidy(one[field]), known, one.facts))
        check.push({ id: one.id, why: "fact", field, text });
      else filled[field] = text;
    }
    if (one.goodForWall && !child && request.only === undefined)
      filled.wall = true;
    if (isNew) picked.push(filled);
    else if (Object.keys(filled).length > 1) own.set(one.id, filled);
  }

  for (const { id } of request.pictures)
    if (!given.has(id) && (request.only === undefined || request.only === id))
      check.push({ id, why: "unread" });

  for (const note of answer.notes.slice(0, MOST_NOTES)) {
    const picture = request.pictures.find(({ id }) => id === note.id);
    if (picture && !kept.has(picture.id)) continue;
    const text = tidy(note.text);
    if (!text) continue;
    // A doubt may not name anyone either: then only the picture is named.
    const sayable =
      text.length <= LONGEST_NOTE && !invents(text, saidOf(request, picture));
    if (!picture && !sayable) continue;
    check.push({
      ...(picture ? { id: picture.id } : {}),
      why: "unsure",
      ...(sayable ? { text: withCapitals(text) } : {}),
    });
  }

  const draft: Draft = {
    // Those already in the event keep their order; the new ones come after, in the day's.
    pictures: [
      ...request.pictures.flatMap(({ id }) => own.get(id) ?? []),
      ...picked,
    ],
    check,
  };
  if (request.only === undefined && safe.has(answer.badge))
    draft.badge = answer.badge;
  if (story && "story" in answer) {
    const marked = markedStory(request.words!, String(answer.story));
    draft.story = marked.story;
    if (marked.changed) check.push({ why: "story" });
  }
  return draft;
}
