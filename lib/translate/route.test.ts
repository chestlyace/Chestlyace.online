import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";
import { createSessionToken } from "@/lib/admin/session";
import type { ModelRequest } from "@/lib/bedrock";
import type { Database } from "@/lib/db";

// /api/admin/translate (content-schema.md §2): its guards and its answers, against an
// in-process database, with the session cookie and Bedrock stood in for.

const SECRET = "a-long-enough-secret-for-testing-0123456789";
let db: Database;
let signedIn = true;
let stop: "done" | "declined" = "done";
const asked: ModelRequest[] = [];

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "admin_session" && signedIn
        ? { value: createSessionToken(SECRET) }
        : undefined,
  }),
}));
vi.mock("@/lib/db", async (original) => ({
  ...(await original<typeof import("@/lib/db")>()),
  getDb: () => db,
}));
vi.mock("@/lib/bedrock", async (original) => {
  const real = await original<typeof import("@/lib/bedrock")>();
  return {
    ...real,
    bedrockModel: (env: Record<string, string | undefined>) =>
      real.bedrockRegion(env)
        ? async (request: ModelRequest) => {
            asked.push(request);
            return {
              text: JSON.stringify({ title: "Deux comptes" }),
              stop,
              inputTokens: 9,
              outputTokens: 4,
            };
          }
        : null,
  };
});

const { GET, POST } = await import("@/app/api/admin/translate/route");

const call = (
  method: string,
  body?: unknown,
  headers: Record<string, string> = {},
) =>
  new Request("https://admin.example/api/admin/translate", {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const press = {
  resource: "blog-posts",
  id: 7,
  fields: { title: "Two accounts" },
};

beforeAll(async () => {
  const instance = drizzle(new PGlite(), { schema });
  await migrate(instance, { migrationsFolder: "db/migrations" });
  db = instance;
}, 30_000);

beforeEach(async () => {
  await db.delete(schema.translationRuns);
  vi.stubEnv("SESSION_SECRET", SECRET);
  vi.stubEnv("BEDROCK_REGION", "us-east-1");
  vi.stubEnv("TRANSLATION_DAILY_LIMIT", "");
  signedIn = true;
  stop = "done";
  asked.length = 0;
});

describe("/api/admin/translate", () => {
  it("needs a session, the admin's own origin and a JSON body", async () => {
    signedIn = false;
    expect((await GET(call("GET"))).status).toBe(401);
    expect((await POST(call("POST", press))).status).toBe(401);
    signedIn = true;
    expect(
      (await POST(call("POST", press, { origin: "https://evil.example" })))
        .status,
    ).toBe(403);
    expect(
      (await POST(call("POST", press, { "content-type": "text/plain" })))
        .status,
    ).toBe(415);
    expect(asked).toEqual([]);
    expect(await db.select().from(schema.translationRuns)).toEqual([]);
  });

  it("refuses a body that is not a translate request, before the model", async () => {
    for (const body of [
      undefined,
      { resource: "users", fields: { name: "A" } },
      { resource: "blog-posts", fields: { slug: "a" } },
      { resource: "blog-posts", fields: {} },
    ]) {
      const response = await POST(call("POST", body));
      expect(response.status).toBe(422);
      expect(await response.json()).toEqual({ error: "invalid" });
    }
    expect(asked).toEqual([]);
  });

  it("answers with the French, saves nothing to the post, and is never cached", async () => {
    const response = await POST(call("POST", press));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ fr: { title: "Deux comptes" } });
    expect(await db.select().from(schema.blogPosts)).toEqual([]);
    expect(await db.select().from(schema.translationRuns)).toHaveLength(1);
  });

  it("says what is left of the day's limit", async () => {
    expect(await (await GET(call("GET"))).json()).toEqual({
      configured: true,
      limit: 50,
      left: 50,
    });
    await POST(call("POST", press));
    expect(await (await GET(call("GET"))).json()).toEqual({
      configured: true,
      limit: 50,
      left: 49,
    });
  });

  it("answers 429 with the limit once it is used up", async () => {
    vi.stubEnv("TRANSLATION_DAILY_LIMIT", "1");
    expect((await POST(call("POST", press))).status).toBe(200);
    const response = await POST(call("POST", press));
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: "limit", limit: 1 });
    expect(await (await GET(call("GET"))).json()).toEqual({
      configured: true,
      limit: 1,
      left: 0,
    });
  });

  it("answers 422 when the model declines", async () => {
    stop = "declined";
    const response = await POST(call("POST", press));
    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({ error: "declined" });
  });

  it("is off without a Bedrock region", async () => {
    vi.stubEnv("BEDROCK_REGION", "");
    expect(await (await GET(call("GET"))).json()).toEqual({
      configured: false,
    });
    const response = await POST(call("POST", press));
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "not-configured" });
  });
});
