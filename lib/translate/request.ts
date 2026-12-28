import { z } from "zod";
import {
  TRANSLATABLE,
  TRANSLATION_LIMITS,
  isTranslatable,
  type TranslatableResource,
  type TranslationKind,
} from "@/lib/i18n/translatable";
import { fieldLabel, type Entry } from "./prompt";

// What a Translate button sends (content-schema.md §2, "Translate"), checked against
// the one list of translatable fields, and turned into the lines the model translates.
// Pure, and safe for the browser.

const text = (max: number) => z.string().max(max);
const value = z.union([
  text(TRANSLATION_LIMITS.article),
  z.array(text(TRANSLATION_LIMITS.long)).max(20),
]);

// The lists inside an entry whose items carry French of their own (`altFr` beside `alt`):
// each part, how long it may be and what it is, for the model.
type Part = { max: number; label: string };
const short = (label: string, max: number = TRANSLATION_LIMITS.text): Part => ({
  max,
  label,
});
const ALT = short(
  "its description for people who cannot see it (a short line)",
);

export const LISTS = {
  images: {
    item: "picture",
    most: 500,
    of: ["design-pieces", "photo-events", "community-settings"],
    parts: { alt: ALT, caption: short("its caption", TRANSLATION_LIMITS.long) },
  },
  credits: {
    item: "credit",
    most: 100,
    of: ["photo-events"],
    parts: { role: short("what the person did (a short line)") },
  },
  screens: {
    item: "photo",
    most: 30,
    of: ["community-events"],
    parts: {
      alt: ALT,
      tag: short("its tag (a word or two, at most 40 characters)"),
      heading: short("its heading (at most 80 characters)"),
      line: short("the line under it (at most 240 characters)"),
      quote: short("a quote shown on it (at most 240 characters)"),
      quoteSource: short("who said the quote (at most 80 characters)"),
    },
  },
  // One at most: the word on the event's badge, whose French is a column of its own.
  ribbon: {
    item: "badge",
    most: 1,
    of: ["community-events"],
    parts: {
      part: short(
        "how Chestly took part in the event, the word on the ribbon under the badge (at most 16 characters). Volunteer is Bénévole",
      ),
    },
  },
  // One at most too: what the event's certificate says.
  certificate: {
    item: "certificate",
    most: 1,
    of: ["community-events"],
    parts: {
      as: short(
        "what the certificate says Chestly was there, in lower case, after « En tant que » (at most 30 characters). Volunteer is bénévole",
      ),
      date: short("its date in words (at most 30 characters)"),
    },
  },
  people: {
    item: "person",
    most: 12,
    of: ["community-events"],
    parts: {
      who: short("who they are to Chestly (at most 80 characters)"),
      how: short("how Chestly met them (at most 600 characters)", 1000),
      alt: short("the description of their picture (a short line)"),
    },
  },
} as const satisfies Record<
  string,
  { item: string; most: number; of: string[]; parts: Record<string, Part> }
>;

export type ListName = keyof typeof LISTS;
export const LIST_NAMES = Object.keys(LISTS) as ListName[];
type Item<L extends ListName> = {
  [P in keyof (typeof LISTS)[L]["parts"]]?: string;
};
/** The lists of a request or an answer, each in the entry's order. */
export type Lists = { [L in ListName]: Item<L>[] };
type AnyItem = Record<string, string | undefined>;

const partsOf = (list: ListName): [string, Part][] =>
  Object.entries(LISTS[list].parts);

const lists = Object.fromEntries(
  LIST_NAMES.map((list) => [
    list,
    z
      .array(
        z
          .object(
            Object.fromEntries(
              partsOf(list).map(([part, { max }]) => [
                part,
                text(max).optional(),
              ]),
            ),
          )
          .strict(),
      )
      .max(LISTS[list].most)
      .optional(),
  ]),
) as unknown as Record<ListName, z.ZodOptional<z.ZodArray<z.ZodType<AnyItem>>>>;

const body = z
  .object({
    resource: z.string(),
    id: z.number().int().positive().optional(),
    fields: z.record(z.string(), value).default({}),
    context: z.record(z.string(), value).default({}),
    ...lists,
  })
  .strict();

export type TranslateRequest = {
  resource: TranslatableResource;
  id: number | null;
  /** The English to translate. */
  fields: Record<string, string | string[]>;
  /** French already written, for consistent terms. */
  context: Record<string, string | string[]>;
  lists: Partial<Lists>;
};

const kindsOf = (resource: TranslatableResource) =>
  TRANSLATABLE[resource] as Record<string, TranslationKind>;

/** A request body → a checked request, or null when it is not one. */
export function readTranslateRequest(input: unknown): TranslateRequest | null {
  const parsed = body.safeParse(input);
  if (!parsed.success) return null;
  const { resource, id, fields, context, ...sent } = parsed.data;
  if (!isTranslatable(resource)) return null;
  const kinds = kindsOf(resource);

  // A field can be asked for only if it is translatable text, in its own shape and size.
  for (const group of [fields, context])
    for (const [name, content] of Object.entries(group)) {
      const kind = Object.hasOwn(kinds, name) ? kinds[name] : undefined;
      if (!kind || kind === "file") return null;
      if (kind === "list") {
        if (!Array.isArray(content)) return null;
        if (content.some((item) => item.length > TRANSLATION_LIMITS.list))
          return null;
      } else if (
        typeof content !== "string" ||
        content.length > TRANSLATION_LIMITS[kind]
      )
        return null;
    }
  for (const list of LIST_NAMES)
    if (sent[list] && !(LISTS[list].of as readonly string[]).includes(resource))
      return null;

  return {
    resource,
    id: id ?? null,
    fields,
    context,
    lists: sent as Partial<Lists>,
  };
}

export type Work = {
  /** The short lines, each under the key its French comes back under. */
  entries: Entry[];
  /** A post's text, when it was asked for. */
  article: { field: string; english: string } | null;
  /** The French already written, as short lines. */
  context: Record<string, string>;
  /** The names of what was asked for, for the log. */
  asked: string[];
};

const filled = (value: string | undefined): value is string =>
  typeof value === "string" && value.trim() !== "";

/** A request → the lines to translate. Blank values are not sent. */
export function workOf(request: TranslateRequest): Work {
  const kinds = kindsOf(request.resource);
  const entries: Entry[] = [];
  let article: Work["article"] = null;
  const asked: string[] = [];

  // In the list's own order, whatever order the request used.
  for (const [name, kind] of Object.entries(kinds)) {
    const content = request.fields[name];
    if (content === undefined) continue;
    const label = fieldLabel(request.resource, name);
    if (Array.isArray(content)) {
      const before = entries.length;
      content.forEach((item, index) => {
        if (filled(item))
          entries.push({
            key: `${name}_${index}`,
            english: item,
            label: `${label}, item ${index + 1}`,
          });
      });
      if (entries.length > before) asked.push(name);
    } else if (filled(content)) {
      if (kind === "article") article = { field: name, english: content };
      else entries.push({ key: name, english: content, label });
      asked.push(name);
    }
  }

  for (const list of LIST_NAMES) {
    const before = entries.length;
    (request.lists[list] ?? []).forEach((item: AnyItem, index) => {
      for (const [part, { label }] of partsOf(list)) {
        const english = item[part];
        if (filled(english))
          entries.push({
            key: `${list}_${index}_${part}`,
            english,
            label: `${LISTS[list].item} ${index + 1}: ${label}`,
          });
      }
    });
    if (entries.length > before) asked.push(list);
  }

  // A post's own text is too long to be context; the rest shows the terms in use.
  const context: Record<string, string> = {};
  for (const [name, content] of Object.entries(request.context)) {
    if (kinds[name] === "article") continue;
    const line = Array.isArray(content) ? content.join(" · ") : content;
    if (line.trim()) context[name] = line;
  }
  return { entries, article, context, asked };
}

export type Translated = {
  fr: Record<string, string | string[]>;
} & Partial<Lists>;

/**
 * The model's lines → the answer in the request's own shape. A list keeps its length
 * (a blank item stays blank), and so do the pictures, credits, screens and people.
 */
export function answerOf(
  request: TranslateRequest,
  french: Record<string, string>,
  article: string | null,
): Translated {
  const fr: Translated["fr"] = {};
  for (const [name, content] of Object.entries(request.fields)) {
    if (Array.isArray(content)) {
      const items = content.map((_, index) => french[`${name}_${index}`] ?? "");
      if (items.some((item) => item !== "")) fr[name] = items;
    } else if (kindsOf(request.resource)[name] === "article") {
      if (article !== null) fr[name] = article;
    } else if (french[name] !== undefined) fr[name] = french[name];
  }
  const out: Translated = { fr };
  for (const list of LIST_NAMES) {
    const sent = request.lists[list];
    if (!sent?.length) continue;
    const items = sent.map((_: unknown, index: number) => {
      const item: AnyItem = {};
      for (const [part] of partsOf(list)) {
        const line = french[`${list}_${index}_${part}`];
        if (line !== undefined) item[part] = line;
      }
      return item;
    });
    Object.assign(out, { [list]: items });
  }
  return out;
}
