import { cardTemplateOf, type CardTemplate } from "@/lib/covers/templates";

// What the blog editor keeps for a post and how it becomes an API request
// (design.md §13.48). Safe for the browser: no database in here.

export type PostDetails = {
  title: string;
  slug: string;
  description: string;
  tags: string[];
  coverUrl: string;
  coverAlt: string;
  /** The Share card is the cover, in place of `coverUrl` (design.md §13.73, D106). */
  coverCard: boolean;
  /** The Share card's template (design.md §13.72). */
  cardTemplate: CardTemplate;
  /** A date, `2026-10-07`, or empty. */
  publishedAt: string;
  commentsEnabled: boolean;
  canonicalUrl: string;
  series: string;
};

export type PostStatus = "draft" | "published";

/** The French version of a post (docs/i18n.md §5): optional, with its own switch. */
export type FrenchPost = {
  title: string;
  description: string;
  coverAlt: string;
  series: string;
  /** The post's markdown, in French. */
  content: string;
  /** Whether the French version is live (it also needs its text). */
  published: boolean;
};

export const EMPTY_FRENCH: FrenchPost = {
  title: "",
  description: "",
  coverAlt: "",
  series: "",
  content: "",
  published: false,
};

export type PostSnapshot = {
  details: PostDetails;
  content: string;
  status: PostStatus;
  french: FrenchPost;
};

export const EMPTY_DETAILS: PostDetails = {
  title: "",
  slug: "",
  description: "",
  tags: [],
  coverUrl: "",
  coverAlt: "",
  coverCard: false,
  cardTemplate: "field",
  publishedAt: "",
  commentsEnabled: true,
  canonicalUrl: "",
  series: "",
};

type Row = {
  title: string;
  slug: string;
  description: string;
  content: string;
  tags: string[];
  coverUrl: string | null;
  coverAlt: string | null;
  coverCard?: boolean | null;
  cardTemplate?: string | null;
  status: string;
  publishedAt: string | Date | null;
  commentsEnabled: boolean;
  canonicalUrl: string | null;
  series: string | null;
  translations?: { fr?: Record<string, unknown> } | null;
};

const str = (value: unknown) => (typeof value === "string" ? value : "");

export function snapshotOf(row: Row): PostSnapshot {
  const published = row.publishedAt
    ? new Date(row.publishedAt).toISOString().slice(0, 10)
    : "";
  return {
    details: {
      title: row.title,
      slug: row.slug,
      description: row.description,
      tags: row.tags,
      coverUrl: row.coverUrl ?? "",
      coverAlt: row.coverAlt ?? "",
      coverCard: row.coverCard === true,
      cardTemplate: cardTemplateOf(row.cardTemplate),
      publishedAt: published,
      commentsEnabled: row.commentsEnabled,
      canonicalUrl: row.canonicalUrl ?? "",
      series: row.series ?? "",
    },
    content: row.content,
    status: row.status === "published" ? "published" : "draft",
    french: frenchOf(row.translations?.fr),
  };
}

function frenchOf(fr: Record<string, unknown> | undefined): FrenchPost {
  if (!fr) return EMPTY_FRENCH;
  return {
    title: str(fr.title),
    description: str(fr.description),
    coverAlt: str(fr.coverAlt),
    series: str(fr.series),
    content: str(fr.content),
    published: fr.published === true,
  };
}

/** The `translations` value to store: only what has been written. */
export function translationsOf(french: FrenchPost): Record<string, unknown> {
  const fr: Record<string, unknown> = {};
  for (const field of [
    "title",
    "description",
    "coverAlt",
    "series",
    "content",
  ] as const)
    if (french[field].trim() !== "") fr[field] = french[field];
  if (Object.keys(fr).length === 0 && !french.published) return {};
  return { fr: { ...fr, published: french.published } };
}

/** Reading time, as the blog computes it: words ÷ 200, rounded up, at least 1. */
export function readingMinutesOf(markdown: string): number {
  const words = markdown.trim() ? markdown.trim().split(/\s+/).length : 0;
  return Math.max(1, Math.ceil(words / 200));
}

const blankToNull = (value: string) => (value.trim() === "" ? null : value);

// The request body for everything the editor holds.
export function bodyOf(snapshot: PostSnapshot): Record<string, unknown> {
  const { details } = snapshot;
  return {
    title: details.title,
    slug: details.slug,
    description: details.description,
    tags: details.tags,
    coverUrl: blankToNull(details.coverUrl),
    coverAlt: blankToNull(details.coverAlt),
    coverCard: details.coverCard,
    cardTemplate: details.cardTemplate,
    publishedAt: blankToNull(details.publishedAt),
    commentsEnabled: details.commentsEnabled,
    canonicalUrl: blankToNull(details.canonicalUrl),
    series: blankToNull(details.series),
    content: snapshot.content,
    status: snapshot.status,
    translations: translationsOf(snapshot.french),
  };
}

// Editing an existing post sends only what changed.
export function changesOf(
  saved: PostSnapshot,
  now: PostSnapshot,
): Record<string, unknown> {
  const before = bodyOf(saved);
  const after = bodyOf(now);
  return Object.fromEntries(
    Object.entries(after).filter(
      ([key, value]) => JSON.stringify(value) !== JSON.stringify(before[key]),
    ),
  );
}

export const sameSnapshot = (a: PostSnapshot, b: PostSnapshot) =>
  JSON.stringify(a) === JSON.stringify(b);

// What stops a post from being published, as far as the details go.
export function detailProblems(
  details: PostDetails,
): { field: "title" | "description"; message: string }[] {
  const problems: { field: "title" | "description"; message: string }[] = [];
  if (!details.title.trim())
    problems.push({ field: "title", message: "Add a title." });
  if (!details.description.trim())
    problems.push({ field: "description", message: "Add a description." });
  return problems;
}

// A draft can be saved by itself once it has a title and a valid address.
export const canAutosave = (details: PostDetails) =>
  details.title.trim() !== "" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(details.slug);
