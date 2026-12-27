import type { TranslateBody } from "@/lib/translate/client";
import type { ListName, Translated } from "@/lib/translate/request";
import {
  TRANSLATABLE,
  TRANSLATION_LIMITS,
  isTranslatable,
  type TranslationKind,
} from "@/lib/i18n/translatable";
import type { Values } from "./config";
import type { Credit, FrenchValues, Picture } from "./creativesForm";

// The Translate button in the editors other than a post's (design.md §13.75,
// docs/i18n.md §14): each piece of French as a line beside its English, what a press
// asks for, and where the answer goes. Pure.

export type Text = string | string[];
export type Filled = Record<string, Text>;

export type Line = {
  /** Its name in the editor: a field's own, or `pictureKey` / `creditKey`. */
  key: string;
  english: Text;
  french: Text;
  at:
    | { field: string }
    /** A part of an item of one of the entry's lists: a picture's description. */
    | { list: ListName; item: string; part: string };
};

// A picture is known by its address: pictures move and go while the model writes.
export const pictureKey = (url: string, part: "alt" | "caption") =>
  `picture:${part}:${url}`;
export const creditKey = (index: number) => `credit:${index}`;

const has = (text: Text) =>
  Array.isArray(text)
    ? text.some((item) => item.trim() !== "")
    : text.trim() !== "";

const kindsOf = (resource: string): Record<string, TranslationKind> =>
  isTranslatable(resource) ? TRANSLATABLE[resource] : {};

const asText = (value: Values[string] | undefined): Text =>
  typeof value === "string" || Array.isArray(value) ? value : "";

/** The lines of an entry's own fields. A file (the résumé) is not text to translate. */
export function fieldLines(
  resource: string,
  names: readonly string[],
  english: (name: string) => Values[string] | undefined,
  french: (name: string) => Values[string] | undefined,
): Line[] {
  const kinds = kindsOf(resource);
  return names
    .filter((name) => kinds[name] && kinds[name] !== "file")
    .map((name) => ({
      key: name,
      english: asText(english(name)),
      french: asText(french(name)),
      at: { field: name },
    }));
}

/** The lines of a creatives entry's pictures (captions for an event only) and credits. */
export const pictureLines = (
  images: readonly Picture[],
  captions: boolean,
): Line[] =>
  images.flatMap((picture): Line[] => [
    {
      key: pictureKey(picture.url, "alt"),
      english: picture.alt,
      french: picture.altFr ?? "",
      at: { list: "images", item: picture.url, part: "alt" },
    },
    ...(captions
      ? [
          {
            key: pictureKey(picture.url, "caption"),
            english: picture.caption ?? "",
            french: picture.captionFr ?? "",
            at: { list: "images" as const, item: picture.url, part: "caption" },
          },
        ]
      : []),
  ]);

export const creditLines = (credits: readonly Credit[]): Line[] =>
  credits.map((credit, index) => ({
    key: creditKey(index),
    english: credit.role,
    french: credit.roleFr ?? "",
    at: { list: "credits", item: String(index), part: "role" },
  }));

/** What Translate from English fills: the lines with English and no French. */
export const keysToFill = (lines: readonly Line[]) =>
  lines
    .filter((line) => has(line.english) && !has(line.french))
    .map((line) => line.key);

/** Why the button has nothing to do, when it has nothing to do. */
export function nothingToFill(
  lines: readonly Line[],
): "filled" | "no-english" | null {
  if (keysToFill(lines).length > 0) return null;
  return lines.some((line) => has(line.english)) ? "filled" : "no-english";
}

/** Whether a line offers Translate again: it has French, and English to redo it from. */
export const canRedo = (line: Line) => has(line.french) && has(line.english);

/** French over its limit is not sent as context: it would refuse the whole press. */
const fits = (text: Text, kind: TranslationKind) =>
  Array.isArray(text)
    ? text.length <= 20 &&
      text.every((item) => item.length <= TRANSLATION_LIMITS.list)
    : text.length <= TRANSLATION_LIMITS[kind];

/** A list of chips holds each word once, and none blank. */
const chips = (items: readonly string[]) => {
  const seen = new Set<string>();
  return items
    .map((item) => item.trim())
    .filter((item) => {
      const word = item.toLowerCase();
      if (!word || seen.has(word)) return false;
      seen.add(word);
      return true;
    });
};

/**
 * The request for these lines, and the way back: the answer → French by key. The
 * French of the entry's other fields goes along, so the same words are used.
 */
export function pressOf(
  resource: string,
  id: number | undefined,
  lines: readonly Line[],
  keys: readonly string[],
): { body: TranslateBody; read: (answer: Translated) => Filled } {
  const kinds = kindsOf(resource);
  const fields: Record<string, Text> = {};
  const context: Record<string, Text> = {};
  // Only the items something is asked of are sent; the answer keeps their order.
  const lists: Partial<
    Record<ListName, { item: string; parts: Record<string, string> }[]>
  > = {};
  const from: ((answer: Translated) => [string, Text | undefined])[] = [];

  for (const { key, english, french, at } of lines) {
    const asked = keys.includes(key);
    if ("field" in at) {
      const { field } = at;
      if (asked) {
        fields[field] = english;
        from.push((answer) => [key, answer.fr[field]]);
      } else if (has(french) && fits(french, kinds[field]))
        context[field] = french;
    } else if (asked && typeof english === "string") {
      const { list, item, part } = at;
      const items = (lists[list] ??= []);
      let index = items.findIndex((sent) => sent.item === item);
      if (index < 0) index = items.push({ item, parts: {} }) - 1;
      items[index].parts[part] = english;
      from.push((answer) => {
        const found: Record<string, string | undefined> | undefined =
          answer[list]?.[index];
        return [key, found?.[part]];
      });
    }
  }

  return {
    body: {
      resource,
      ...(id ? { id } : {}),
      fields,
      ...(Object.keys(context).length > 0 ? { context } : {}),
      ...Object.fromEntries(
        Object.entries(lists).map(([list, items]) => [
          list,
          items.map(({ parts }) => parts),
        ]),
      ),
    },
    read: (answer) => {
      const filled: Filled = {};
      for (const find of from) {
        const [key, text] = find(answer);
        if (text !== undefined && has(text))
          filled[key] = Array.isArray(text) ? chips(text) : text;
      }
      return filled;
    },
  };
}

/**
 * What of an answer still has a place when it comes: a picture may have been removed
 * meanwhile, and a credit is known by its place, so its English must be the one sent.
 */
export function landing(
  filled: Filled,
  sent: readonly Line[],
  now: readonly Line[],
): Filled {
  const before = new Map(sent.map((line) => [line.key, line]));
  const kept: Filled = {};
  for (const line of now) {
    if (!Object.hasOwn(filled, line.key)) continue;
    if (
      "list" in line.at &&
      line.at.list === "credits" &&
      before.get(line.key)?.english !== line.english
    )
      continue;
    kept[line.key] = filled[line.key];
  }
  return kept;
}

/** Puts French by key into a creatives entry's form. Other keys are left alone. */
export function fillCreative<
  Form extends { french: FrenchValues; images: Picture[]; credits?: Credit[] },
>(form: Form, filled: Filled): Form {
  const own = (key: string) =>
    Object.hasOwn(filled, key) ? String(filled[key]) : undefined;
  const french = { ...form.french };
  for (const [key, text] of Object.entries(filled))
    if (!key.startsWith("picture:") && !key.startsWith("credit:"))
      french[key] = text;
  return {
    ...form,
    french,
    images: form.images.map((picture) => {
      const altFr = own(pictureKey(picture.url, "alt"));
      const captionFr = own(pictureKey(picture.url, "caption"));
      return {
        ...picture,
        ...(altFr === undefined ? {} : { altFr }),
        ...(captionFr === undefined ? {} : { captionFr }),
      };
    }),
    ...(form.credits
      ? {
          credits: form.credits.map((credit, index) => {
            const roleFr = own(creditKey(index));
            return roleFr === undefined ? credit : { ...credit, roleFr };
          }),
        }
      : {}),
  };
}
