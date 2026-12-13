import type { TranslateBody } from "@/lib/translate/client";
import type { FrenchPost, PostDetails } from "./blogForm";

// The blog editor's side of the Translate button (design.md §13.75, docs/i18n.md §14):
// which French fields it would fill, what it sends, and how the answer goes into the
// form. Pure.

/** The French fields that hold text, in the panel's order. */
export const FRENCH_FIELDS = [
  "title",
  "description",
  "coverAlt",
  "series",
  "content",
] as const;
export type FrenchField = (typeof FRENCH_FIELDS)[number];
export type EnglishPost = Record<FrenchField, string>;

/** The English each French field is translated from. */
export const englishOf = (
  details: PostDetails,
  content: string,
): EnglishPost => ({
  title: details.title,
  description: details.description,
  coverAlt: details.coverAlt,
  series: details.series,
  content,
});

const has = (text: string) => text.trim() !== "";

/** What Translate from English fills: the fields with English and no French. */
export const fieldsToFill = (
  english: EnglishPost,
  french: FrenchPost,
): FrenchField[] =>
  FRENCH_FIELDS.filter((field) => has(english[field]) && !has(french[field]));

/** Why the button has nothing to do, when it has nothing to do. */
export function nothingToTranslate(
  english: EnglishPost,
  french: FrenchPost,
): "filled" | "no-english" | null {
  if (fieldsToFill(english, french).length > 0) return null;
  return FRENCH_FIELDS.some((field) => has(english[field]))
    ? "filled"
    : "no-english";
}

/** Whether a field offers Translate again: it has French, and English to redo it from. */
export const canTranslateAgain = (
  english: EnglishPost,
  french: FrenchPost,
  field: FrenchField,
) => has(french[field]) && has(english[field]);

/**
 * The request for these fields. The French of the other short fields goes along as
 * context, so the same words are used; the post's own text is too long to be context.
 */
export function translateBody(
  id: number | undefined,
  english: EnglishPost,
  french: FrenchPost,
  fields: readonly FrenchField[],
): TranslateBody {
  const context: Record<string, string> = {};
  for (const field of FRENCH_FIELDS)
    if (field !== "content" && !fields.includes(field) && has(french[field]))
      context[field] = french[field];
  return {
    resource: "blog-posts",
    ...(id ? { id } : {}),
    fields: Object.fromEntries(fields.map((field) => [field, english[field]])),
    ...(Object.keys(context).length > 0 ? { context } : {}),
  };
}

/**
 * The answer → the form. Only the fields that were asked for are touched, and
 * "Publish the French version" never is. Returns what was filled and what those
 * fields held before, for Undo.
 */
export function applyFrench(
  french: FrenchPost,
  answer: Record<string, unknown>,
  asked: readonly FrenchField[],
): { next: FrenchPost; filled: FrenchField[]; before: Partial<FrenchPost> } {
  const next = { ...french };
  const filled: FrenchField[] = [];
  const before: Partial<FrenchPost> = {};
  for (const field of asked) {
    const text = answer[field];
    if (typeof text !== "string" || !has(text)) continue;
    before[field] = french[field];
    next[field] = text;
    filled.push(field);
  }
  return { next, filled, before };
}
