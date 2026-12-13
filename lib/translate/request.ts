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

const body = z
  .object({
    resource: z.string(),
    id: z.number().int().positive().optional(),
    fields: z.record(z.string(), value).default({}),
    context: z.record(z.string(), value).default({}),
    images: z
      .array(
        z
          .object({
            alt: text(TRANSLATION_LIMITS.text).optional(),
            caption: text(TRANSLATION_LIMITS.long).optional(),
          })
          .strict(),
      )
      .max(500)
      .optional(),
    credits: z
      .array(
        z.object({ role: text(TRANSLATION_LIMITS.text).optional() }).strict(),
      )
      .max(100)
      .optional(),
  })
  .strict();

type Picture = { alt?: string; caption?: string };
type Credit = { role?: string };

export type TranslateRequest = {
  resource: TranslatableResource;
  id: number | null;
  /** The English to translate. */
  fields: Record<string, string | string[]>;
  /** French already written, for consistent terms. */
  context: Record<string, string | string[]>;
  images: Picture[];
  credits: Credit[];
};

/** The resources whose pictures and credits carry French of their own. */
const WITH_IMAGES: readonly string[] = ["design-pieces", "photo-events"];
const WITH_CREDITS: readonly string[] = ["photo-events"];

const kindsOf = (resource: TranslatableResource) =>
  TRANSLATABLE[resource] as Record<string, TranslationKind>;

/** A request body → a checked request, or null when it is not one. */
export function readTranslateRequest(input: unknown): TranslateRequest | null {
  const parsed = body.safeParse(input);
  if (!parsed.success) return null;
  const { resource, id, fields, context, images, credits } = parsed.data;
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
  if (images && !WITH_IMAGES.includes(resource)) return null;
  if (credits && !WITH_CREDITS.includes(resource)) return null;

  return {
    resource,
    id: id ?? null,
    fields,
    context,
    images: images ?? [],
    credits: credits ?? [],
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

  const before = entries.length;
  request.images.forEach((picture, index) => {
    if (filled(picture.alt))
      entries.push({
        key: `images_${index}_alt`,
        english: picture.alt,
        label: `picture ${index + 1}: its description for people who cannot see it (a short line)`,
      });
    if (filled(picture.caption))
      entries.push({
        key: `images_${index}_caption`,
        english: picture.caption,
        label: `picture ${index + 1}: its caption`,
      });
  });
  if (entries.length > before) asked.push("images");
  const beforeCredits = entries.length;
  request.credits.forEach((credit, index) => {
    if (filled(credit.role))
      entries.push({
        key: `credits_${index}_role`,
        english: credit.role,
        label: `credit ${index + 1}: what the person did (a short line)`,
      });
  });
  if (entries.length > beforeCredits) asked.push("credits");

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
  images?: Picture[];
  credits?: Credit[];
};

/**
 * The model's lines → the answer in the request's own shape. A list keeps its length
 * (a blank item stays blank), and so do the pictures and credits.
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
  if (request.images.length > 0)
    out.images = request.images.map((_, index) => {
      const picture: Picture = {};
      const alt = french[`images_${index}_alt`];
      const caption = french[`images_${index}_caption`];
      if (alt !== undefined) picture.alt = alt;
      if (caption !== undefined) picture.caption = caption;
      return picture;
    });
  if (request.credits.length > 0)
    out.credits = request.credits.map((_, index) => {
      const role = french[`credits_${index}_role`];
      return role === undefined ? {} : { role };
    });
  return out;
}
