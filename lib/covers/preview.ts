import { and, desc, eq, isNotNull } from "drizzle-orm";
import { z } from "zod";
import { blogPosts } from "@/db/schema";
import type { Database } from "@/lib/db";
import { localizedPath } from "@/lib/i18n";
import { siteUrl } from "@/lib/sites";
import { CARD_TEMPLATES, type CardData } from "./card";

// The admin's live preview of a Share card (design.md §13.73): the card drawn from the
// form's current, unsaved values. `POST /api/admin/share-card/preview`.

const text = (max: number) => z.string().trim().max(max);

export const previewSchema = z
  .object({
    kind: z.enum(["post", "project"]),
    template: z.enum(CARD_TEMPLATES),
    /** The post or project being edited; absent for a new one. */
    id: z.number().int().positive().optional(),
    title: text(200),
    slug: text(80),
    tags: z.array(text(40)).max(12),
    /** A post's date, `2026-10-07`, or empty for today. */
    date: text(40).optional(),
    readingMinutes: z.number().int().min(1).max(999).optional(),
    category: text(30).optional(),
  })
  .strict();

export type PreviewInput = z.infer<typeof previewSchema>;

/**
 * A post's number on its card: its place among published posts, oldest first. A post
 * that isn't published yet would be the next one.
 */
export async function postNumber(
  db: Database,
  id: number | undefined,
): Promise<number> {
  const rows = await db
    .select({ id: blogPosts.id })
    .from(blogPosts)
    .where(
      and(eq(blogPosts.status, "published"), isNotNull(blogPosts.publishedAt)),
    )
    .orderBy(desc(blogPosts.publishedAt), desc(blogPosts.id));
  const index = id === undefined ? -1 : rows.findIndex((row) => row.id === id);
  return index === -1 ? rows.length + 1 : rows.length - index;
}

const PLACEHOLDER_TITLE = "Untitled";

export function previewCard(
  input: PreviewInput,
  extra: { number?: number; today?: Date } = {},
): CardData {
  const title = input.title || PLACEHOLDER_TITLE;
  const slug = input.slug || "untitled";
  if (input.kind === "post") {
    const date = /^\d{4}-\d{2}-\d{2}/.test(input.date ?? "")
      ? input.date!
      : (extra.today ?? new Date()).toISOString();
    return {
      kind: "post",
      template: input.template,
      lang: "en",
      title,
      tags: input.tags,
      host: new URL(siteUrl("blog")).host,
      path: localizedPath(`/${slug}`, "en"),
      date,
      number: extra.number ?? null,
      readingMinutes: input.readingMinutes ?? 1,
    };
  }
  return {
    kind: "project",
    template: input.template,
    lang: "en",
    title,
    tags: input.tags,
    host: new URL(siteUrl("main")).host,
    path: localizedPath(`/projects/${slug}`, "en"),
    category: input.category || null,
  };
}
