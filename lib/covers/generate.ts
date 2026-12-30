import { and, count, eq, gt, isNull, or } from "drizzle-orm";
import { blogPosts, coverGenerations, projects } from "@/db/schema";
import { GENERATED_FOLDERS, uploadFromServer } from "@/lib/cloudinaryServer";
import type { Database } from "@/lib/db";
import { StabilityError, generateUltra, stabilityKey } from "@/lib/stability";
import { imageRequest, readImageAnswer, type Topic } from "./prompt";

// Makes one piece of art (design.md §13.73–13.74, D95, D96): checks it is set up and
// under the daily limit, asks Stable Image Ultra on Stability's API, uploads the PNG to
// Cloudinary and logs the request (content-schema.md §3a).

export type ArtKind = "blog_post" | "project";
export type ArtTrigger = "button" | "publish";

export type ArtResult =
  | { ok: true; url: string }
  | { ok: false; reason: "not-configured" }
  | { ok: false; reason: "limit"; limit: number }
  | { ok: false; reason: "filtered" | "failed" };

export type ArtDeps = {
  env: Record<string, string | undefined>;
  fetch?: typeof fetch;
  now?: () => Date;
};

export const DEFAULT_DAILY_LIMIT = 20;
const DAY_MS = 24 * 60 * 60 * 1000;

export function dailyLimit(env: Record<string, string | undefined>): number {
  const value = Number.parseInt(env.COVER_DAILY_LIMIT ?? "", 10);
  return Number.isFinite(value) && value >= 0 ? value : DEFAULT_DAILY_LIMIT;
}

/** Whether generation can run: a Stability key and Cloudinary are both set. */
export function artConfigured(env: Record<string, string | undefined>) {
  return Boolean(
    stabilityKey(env) &&
    env.CLOUDINARY_CLOUD_NAME &&
    env.CLOUDINARY_API_KEY &&
    env.CLOUDINARY_API_SECRET,
  );
}

/** Requests in the last 24 hours, whatever their status. */
export async function usedToday(db: Database, now: Date): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(coverGenerations)
    .where(gt(coverGenerations.createdAt, new Date(now.getTime() - DAY_MS)));
  return row?.n ?? 0;
}

export async function generateArt(
  db: Database,
  request: {
    kind: ArtKind;
    targetId: number | null;
    trigger: ArtTrigger;
    topic: Topic;
  },
  deps: ArtDeps,
): Promise<ArtResult> {
  const apiKey = stabilityKey(deps.env);
  if (!apiKey || !artConfigured(deps.env))
    return { ok: false, reason: "not-configured" };

  const now = deps.now?.() ?? new Date();
  const limit = dailyLimit(deps.env);
  if ((await usedToday(db, now)) >= limit)
    return { ok: false, reason: "limit", limit };

  const log = (status: "ok" | "filtered" | "failed", imageUrl?: string) =>
    db.insert(coverGenerations).values({
      kind: request.kind,
      targetId: request.targetId,
      trigger: request.trigger,
      status,
      imageUrl: imageUrl ?? null,
      createdAt: now,
    });

  try {
    const answer = readImageAnswer(
      await generateUltra(apiKey, imageRequest(request.topic), {
        fetch: deps.fetch,
      }),
    );
    if (answer.kind === "filtered") {
      await log("filtered");
      return { ok: false, reason: "filtered" };
    }
    if (answer.kind === "failed") throw new Error(answer.reason);

    const upload = await uploadFromServer(
      answer.base64,
      GENERATED_FOLDERS[request.kind],
      deps.env,
      { fetch: deps.fetch, now: now.getTime() },
    );
    if (!upload) throw new Error("Cloudinary is not set up");
    await log("ok", upload.url);
    return { ok: true, url: upload.url };
  } catch (error) {
    // A prompt Stability's moderation refuses comes back as a 403 `content_moderation`.
    const filtered =
      error instanceof StabilityError && error.code === "content_moderation";
    await log(filtered ? "filtered" : "failed");
    console.error("Cover generation failed:", error);
    return { ok: false, reason: filtered ? "filtered" : "failed" };
  }
}

// Automatic generation (design.md §13.73): after publishing an entry with no image.

const inFlight = new Set<string>();

/**
 * Makes art for a published post or project that has no image, and saves it only if
 * the field is still empty by then. Returns whether art was saved.
 */
export async function fillMissingArt(
  db: Database,
  kind: ArtKind,
  id: number,
  deps: ArtDeps,
): Promise<boolean> {
  const key = `${kind}:${id}`;
  if (inFlight.has(key)) return false;
  inFlight.add(key);
  try {
    const topic = await missingArtTopic(db, kind, id);
    if (!topic) return false;
    const result = await generateArt(
      db,
      { kind, targetId: id, trigger: "publish", topic },
      deps,
    );
    if (!result.ok) return false;
    const saved =
      kind === "blog_post"
        ? await db
            .update(blogPosts)
            .set({ coverUrl: result.url, coverAlt: null, coverGenerated: true })
            .where(
              and(
                eq(blogPosts.id, id),
                eq(blogPosts.coverCard, false),
                or(isNull(blogPosts.coverUrl), eq(blogPosts.coverUrl, "")),
              ),
            )
            .returning({ id: blogPosts.id })
        : await db
            .update(projects)
            .set({ imageUrl: result.url, imageGenerated: true })
            .where(
              and(
                eq(projects.id, id),
                or(isNull(projects.imageUrl), eq(projects.imageUrl, "")),
              ),
            )
            .returning({ id: projects.id });
    return saved.length > 0;
  } finally {
    inFlight.delete(key);
  }
}

/** The topic of a published entry with no image, or null when it needs no art. */
async function missingArtTopic(
  db: Database,
  kind: ArtKind,
  id: number,
): Promise<Topic | null> {
  if (kind === "blog_post") {
    const [post] = await db
      .select()
      .from(blogPosts)
      .where(eq(blogPosts.id, id))
      .limit(1);
    if (!post || !needsArt(kind, post)) return null;
    return {
      title: post.title,
      description: post.description,
      tags: post.tags,
    };
  }
  const [project] = await db
    .select()
    .from(projects)
    .where(eq(projects.id, id))
    .limit(1);
  if (!project || !project.isPublished || project.imageUrl?.trim()) return null;
  return {
    title: project.title,
    description: project.summary,
    tags: project.techStack,
  };
}

/**
 * Whether a saved entry is published with no image, so automatic art applies. A post
 * whose cover is its Share card has one (D106).
 */
export function needsArt(
  kind: ArtKind,
  row: {
    status?: string | null;
    isPublished?: boolean | null;
    coverUrl?: string | null;
    coverCard?: boolean | null;
    imageUrl?: string | null;
  },
): boolean {
  if (kind === "blog_post")
    return (
      row.status === "published" && !row.coverCard && !row.coverUrl?.trim()
    );
  return row.isPublished === true && !row.imageUrl?.trim();
}
