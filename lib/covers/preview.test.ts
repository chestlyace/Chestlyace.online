import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import type { Database } from "@/lib/db";
import { cardVersion, type CardData } from "./card";
import { postNumber, previewCard, previewSchema } from "./preview";
import { cardResponse } from "./response";

let db: Database;
const ids: Record<string, number> = {};
beforeAll(async () => {
  const instance = drizzle(new PGlite(), { schema });
  await migrate(instance, { migrationsFolder: "db/migrations" });
  db = instance;
  const rows = await db
    .insert(schema.blogPosts)
    .values([
      {
        slug: "first",
        title: "First",
        description: "d",
        status: "published",
        publishedAt: new Date("2026-01-01T00:00:00Z"),
      },
      {
        slug: "second",
        title: "Second",
        description: "d",
        status: "published",
        publishedAt: new Date("2026-02-01T00:00:00Z"),
      },
      { slug: "draft", title: "Draft", description: "d" },
    ])
    .returning({ id: schema.blogPosts.id, slug: schema.blogPosts.slug });
  for (const row of rows) ids[row.slug] = row.id;
}, 30_000);

describe("postNumber", () => {
  it("numbers published posts oldest first; anything else would be next", async () => {
    expect(await postNumber(db, ids.first)).toBe(1);
    expect(await postNumber(db, ids.second)).toBe(2);
    expect(await postNumber(db, ids.draft)).toBe(3);
    expect(await postNumber(db, undefined)).toBe(3);
  });
});

describe("previewSchema", () => {
  it("takes the editor's values and refuses anything else", () => {
    const ok = previewSchema.safeParse({
      kind: "post",
      template: "light",
      title: "A post",
      slug: "a-post",
      tags: ["web"],
      date: "2026-10-07",
      readingMinutes: 4,
    });
    expect(ok.success).toBe(true);
    expect(
      previewSchema.safeParse({
        kind: "post",
        template: "poster",
        title: "",
        slug: "",
        tags: [],
      }).success,
    ).toBe(false);
    expect(
      previewSchema.safeParse({
        kind: "project",
        template: "field",
        title: "",
        slug: "",
        tags: [],
        extra: 1,
      }).success,
    ).toBe(false);
  });
});

describe("previewCard", () => {
  it("draws an unsaved post with today's date and a placeholder title", () => {
    const card = previewCard(
      { kind: "post", template: "pills", title: "", slug: "", tags: [] },
      { number: 3, today: new Date("2026-11-29T12:00:00Z") },
    );
    expect(card).toMatchObject({
      kind: "post",
      template: "pills",
      title: "Untitled",
      path: "/untitled",
      date: "2026-11-29T12:00:00.000Z",
      number: 3,
      readingMinutes: 1,
    });
  });

  it("draws a project with its category", () => {
    const card = previewCard({
      kind: "project",
      template: "light",
      title: "Alexdy",
      slug: "alexdy",
      tags: ["PHP"],
      category: "Full Stack",
    });
    expect(card).toMatchObject({
      kind: "project",
      path: "/projects/alexdy",
      category: "Full Stack",
    });
  });
});

describe("cardResponse", () => {
  const data: CardData = {
    kind: "project",
    template: "field",
    lang: "en",
    title: "Alexdy",
    tags: [],
    host: "chestlyace.me",
    path: "/projects/alexdy",
  };

  it("answers 404 when there is no card", async () => {
    const response = await cardResponse(new Request("https://x/og.png"), null);
    expect(response.status).toBe(404);
  });

  it("keeps the current address for good, any other for five minutes", async () => {
    const current = await cardResponse(
      new Request(
        `https://chestlyace.me/projects/alexdy/og.png?v=${cardVersion(data)}`,
      ),
      data,
    );
    expect(current.headers.get("cache-control")).toBe(
      "public, max-age=31536000, immutable",
    );
    const old = await cardResponse(
      new Request("https://chestlyace.me/projects/alexdy/og.png?v=old"),
      data,
    );
    expect(old.headers.get("cache-control")).toBe("public, max-age=300");
  }, 20_000);
});
