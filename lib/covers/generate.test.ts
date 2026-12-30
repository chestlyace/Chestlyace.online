import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";
import type { Database } from "@/lib/db";
import {
  dailyLimit,
  fillMissingArt,
  generateArt,
  needsArt,
  usedToday,
} from "./generate";
import { imageRequest, readImageAnswer, topicPrompt } from "./prompt";

let db: Database;
beforeAll(async () => {
  const instance = drizzle(new PGlite(), { schema });
  await migrate(instance, { migrationsFolder: "db/migrations" });
  db = instance;
}, 30_000);

beforeEach(async () => {
  await db.delete(schema.coverGenerations);
  await db.delete(schema.blogPosts);
  await db.delete(schema.projects);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

const env = {
  STABILITY_API_KEY: "sk-test",
  CLOUDINARY_CLOUD_NAME: "demo",
  CLOUDINARY_API_KEY: "key",
  CLOUDINARY_API_SECRET: "shh",
};
const now = new Date("2026-11-29T12:00:00Z");
const ART =
  "https://res.cloudinary.com/demo/image/upload/v1/portfolio/blog/generated/a.png";

/** A fake network: Stability answers `stability`, Cloudinary stores the image. */
function network(stability: () => Response) {
  return vi.fn(async (url: string | URL | Request) => {
    const address = String(url);
    if (address.includes("api.stability.ai")) return stability();
    if (address.includes("api.cloudinary.com"))
      return Response.json({ secure_url: ART, width: 1344, height: 768 });
    throw new Error(`Unexpected ${address}`);
  }) as unknown as typeof fetch;
}
const image = () =>
  Response.json({ image: "iVBOR", finish_reason: "SUCCESS", seed: 42 });

const topic = { title: "A post", description: "About it.", tags: ["web"] };
const request = {
  kind: "blog_post" as const,
  targetId: 1,
  trigger: "button" as const,
  topic,
};

const logged = () => db.select().from(schema.coverGenerations);

describe("the prompt", () => {
  it("puts the fixed style first, then the topic, as one clean sentence each", () => {
    expect(
      topicPrompt({
        title: "Giving my portfolio an MCP server",
        description: "How and why.  ",
        tags: ["mcp", "ai"],
      }),
    ).toBe(
      "The subject, suggested abstractly: Giving my portfolio an MCP server. How and why. Themes: mcp, ai.",
    );
    const body = imageRequest(topic);
    expect(body.prompt).toMatch(/^Abstract minimal composition\./);
    expect(body).toMatchObject({
      aspect_ratio: "16:9",
      output_format: "png",
      seed: 0,
    });
    expect(body.negative_prompt).toContain("text");
  });

  it("reads an image, a refusal and an error", () => {
    expect(readImageAnswer({ image: "x", finish_reason: "SUCCESS" })).toEqual({
      kind: "image",
      base64: "x",
    });
    // A filtered answer still carries a blurred image: it is never kept.
    expect(
      readImageAnswer({ image: "blurred", finish_reason: "CONTENT_FILTERED" }),
    ).toEqual({ kind: "filtered" });
    expect(readImageAnswer({ finish_reason: "ERROR" })).toEqual({
      kind: "failed",
      reason: "ERROR",
    });
    expect(readImageAnswer({})).toMatchObject({ kind: "failed" });
  });
});

describe("generateArt", () => {
  it("is off without a Stability key or Cloudinary, and logs nothing", async () => {
    const fetcher = network(image);
    expect(await generateArt(db, request, { env: {}, fetch: fetcher })).toEqual(
      { ok: false, reason: "not-configured" },
    );
    expect(
      await generateArt(db, request, {
        env: { ...env, CLOUDINARY_API_SECRET: "" },
        fetch: fetcher,
      }),
    ).toEqual({ ok: false, reason: "not-configured" });
    expect(fetcher).not.toHaveBeenCalled();
    expect(await logged()).toEqual([]);
  });

  it("makes art, uploads it to the generated folder and logs it", async () => {
    const fetcher = network(image);
    const result = await generateArt(db, request, {
      env,
      fetch: fetcher,
      now: () => now,
    });
    expect(result).toEqual({
      ok: true,
      url: ART.replace("/upload/", "/upload/f_auto,q_auto/"),
    });
    const upload = (fetcher as unknown as ReturnType<typeof vi.fn>).mock
      .calls[1] as [string, RequestInit];
    expect((upload[1].body as FormData).get("folder")).toBe(
      "portfolio/blog/generated",
    );
    expect(await logged()).toMatchObject([
      { kind: "blog_post", targetId: 1, trigger: "button", status: "ok" },
    ]);
  });

  it("logs a refusal by the model's filter, and a failure", async () => {
    expect(
      await generateArt(db, request, {
        env,
        fetch: network(() =>
          Response.json({
            image: "blurred",
            finish_reason: "CONTENT_FILTERED",
          }),
        ),
        now: () => now,
      }),
    ).toEqual({ ok: false, reason: "filtered" });
    // Stability's moderation can also refuse the prompt itself, with a 403.
    expect(
      await generateArt(db, request, {
        env,
        fetch: network(() =>
          Response.json(
            { id: "e", name: "content_moderation", errors: ["flagged"] },
            { status: 403 },
          ),
        ),
        now: () => now,
      }),
    ).toEqual({ ok: false, reason: "filtered" });
    expect(
      await generateArt(db, request, {
        env,
        fetch: network(() => new Response("boom", { status: 500 })),
        now: () => now,
      }),
    ).toEqual({ ok: false, reason: "failed" });
    expect((await logged()).map((row) => row.status).sort()).toEqual([
      "failed",
      "filtered",
      "filtered",
    ]);
  });

  it("stops at the daily limit, counting the last 24 hours", async () => {
    await db.insert(schema.coverGenerations).values([
      { kind: "project", trigger: "button", status: "failed", createdAt: now },
      {
        kind: "project",
        trigger: "button",
        status: "ok",
        createdAt: new Date(now.getTime() - 25 * 60 * 60 * 1000),
      },
    ]);
    expect(await usedToday(db, now)).toBe(1);
    const fetcher = network(image);
    expect(
      await generateArt(db, request, {
        env: { ...env, COVER_DAILY_LIMIT: "1" },
        fetch: fetcher,
        now: () => now,
      }),
    ).toEqual({ ok: false, reason: "limit", limit: 1 });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("reads the limit from the environment, 20 by default", () => {
    expect(dailyLimit({})).toBe(20);
    expect(dailyLimit({ COVER_DAILY_LIMIT: "5" })).toBe(5);
    expect(dailyLimit({ COVER_DAILY_LIMIT: "nope" })).toBe(20);
  });
});

describe("automatic art", () => {
  async function post(extra: Partial<typeof schema.blogPosts.$inferInsert>) {
    const [row] = await db
      .insert(schema.blogPosts)
      .values({
        slug: "p",
        title: "P",
        description: "d",
        status: "published",
        publishedAt: now,
        ...extra,
      })
      .returning();
    return row;
  }

  it("knows which saved entries need art", () => {
    expect(needsArt("blog_post", { status: "published", coverUrl: null })).toBe(
      true,
    );
    expect(needsArt("blog_post", { status: "draft", coverUrl: null })).toBe(
      false,
    );
    expect(
      needsArt("blog_post", { status: "published", coverUrl: "https://x" }),
    ).toBe(false);
    // Its Share card is its cover (D106).
    expect(
      needsArt("blog_post", { status: "published", coverCard: true }),
    ).toBe(false);
    expect(needsArt("project", { isPublished: true, imageUrl: " " })).toBe(
      true,
    );
    expect(needsArt("project", { isPublished: false, imageUrl: null })).toBe(
      false,
    );
  });

  it("fills a published post's empty cover and marks it generated", async () => {
    const { id } = await post({});
    expect(
      await fillMissingArt(db, "blog_post", id, {
        env,
        fetch: network(image),
        now: () => now,
      }),
    ).toBe(true);
    const [saved] = await db
      .select()
      .from(schema.blogPosts)
      .where(eq(schema.blogPosts.id, id));
    expect(saved.coverUrl).toContain("/portfolio/blog/generated/");
    expect(saved.coverGenerated).toBe(true);
    expect(await logged()).toMatchObject([{ trigger: "publish" }]);
  });

  it("leaves a cover alone, and a draft too", async () => {
    const withCover = await post({ slug: "c", coverUrl: "https://x/a.png" });
    const draft = await post({ slug: "d", status: "draft" });
    const card = await post({ slug: "k", coverCard: true });
    const fetcher = network(image);
    for (const id of [withCover.id, draft.id, card.id])
      expect(
        await fillMissingArt(db, "blog_post", id, { env, fetch: fetcher }),
      ).toBe(false);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("fills a published project's empty image", async () => {
    const [project] = await db
      .insert(schema.projects)
      .values({
        slug: "x",
        title: "X",
        summary: "s",
        techStack: ["php"],
        isPublished: true,
      })
      .returning();
    expect(
      await fillMissingArt(db, "project", project.id, {
        env,
        fetch: network(image),
        now: () => now,
      }),
    ).toBe(true);
    const [saved] = await db
      .select()
      .from(schema.projects)
      .where(eq(schema.projects.id, project.id));
    expect(saved.imageGenerated).toBe(true);
    expect(saved.imageUrl).toBeTruthy();
  });
});
