import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";
import { createSessionToken } from "@/lib/admin/session";
import type { Database } from "@/lib/db";
import { getDarkroomPage, getPrint, listMessages } from "./data";
import { SENDER_LIMIT, Senders } from "./senders";

// The routes against a real (in-process) database, as lib/admin/route.test.ts does.
const SECRET = "a-long-enough-secret-for-testing-0123456789";
const PHOTO = "https://res.cloudinary.com/me/image/upload/v1/a.jpg";
let db: Database;
let signedIn = true;
const revalidate = vi.fn();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "admin_session" && signedIn
        ? { value: createSessionToken(SECRET) }
        : undefined,
  }),
}));
vi.mock("next/cache", () => ({
  revalidateTag: (...args: unknown[]) => revalidate(...args),
  unstable_cache: (fn: unknown) => fn,
}));
vi.mock("@/lib/db", async (original) => ({
  ...(await original<typeof import("@/lib/db")>()),
  getDb: () => db,
}));

beforeEach(async () => {
  vi.stubEnv("SESSION_SECRET", SECRET);
  revalidate.mockClear();
  signedIn = true;
  (globalThis as { chestlyaceSenders?: Senders }).chestlyaceSenders =
    new Senders();
  const fresh = drizzle(new PGlite(), { schema });
  await migrate(fresh, { migrationsFolder: "db/migrations" });
  db = fresh;
});

const post = async (
  body: unknown,
  { ip = "203.0.113.7", ...headers }: Record<string, string> = {},
) => {
  const { POST } = await import("@/app/api/darkroom/messages/route");
  return POST(
    new Request("https://darkroom.example/api/darkroom/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": ip,
        ...headers,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
};
const message = (text: string) => ({ text, website: "", elapsedMs: 9000 });

const admin = (path: string, method: string, body?: unknown) =>
  new Request(`https://admin.example/api/admin/darkroom/${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const ctx = (id: number | string) =>
  ({ params: Promise.resolve({ id: String(id) }) }) as never;
const patch = async (id: number | string, body: unknown) => {
  const { PATCH } =
    await import("@/app/api/admin/darkroom/messages/[id]/route");
  return PATCH(admin(`messages/${id}`, "PATCH", body), ctx(id));
};
const remove = async (id: number) => {
  const { DELETE } =
    await import("@/app/api/admin/darkroom/messages/[id]/route");
  return DELETE(admin(`messages/${id}`, "DELETE"), ctx(id));
};
const block = async (id: number) => {
  const { POST } =
    await import("@/app/api/admin/darkroom/messages/[id]/block/route");
  return POST(admin(`messages/${id}/block`, "POST"), ctx(id));
};
const settings = async (body: unknown) => {
  const { PATCH } = await import("@/app/api/admin/darkroom/settings/route");
  return PATCH(admin("settings", "PATCH", body));
};
const answer = {
  do: "answer",
  answer: "Yes!",
  photoUrl: PHOTO,
  isPublic: true,
};

describe("POST /api/darkroom/messages", () => {
  it("keeps the words and nothing about who sent them", async () => {
    expect((await post(message(" Do you cook? "))).status).toBe(200);
    const [row] = await db.select().from(schema.darkroomMessages);
    expect(row).toMatchObject({
      body: "Do you cook?",
      status: "new",
      isPublic: false,
    });
    expect(JSON.stringify(row)).not.toContain("203.0.113.7");
    expect(Object.keys(row).sort()).toEqual([
      "answer",
      "answeredAt",
      "body",
      "code",
      "createdAt",
      "heldReason",
      "id",
      "isPublic",
      "photoUrl",
      "status",
      "updatedAt",
    ]);
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("turns away what isn't a message, and keeps none of it", async () => {
    expect((await post(message(""))).status).toBe(422);
    expect((await post(message("a".repeat(301)))).status).toBe(422);
    expect((await post("not json")).status).toBe(400);
    expect((await post("x".repeat(9000))).status).toBe(413);
    expect(
      (await post(message("a"), { "content-type": "text/plain" })).status,
    ).toBe(415);
    expect(
      (await post(message("a"), { origin: "https://evil.test" })).status,
    ).toBe(403);
    expect((await post({ text: "a", elapsedMs: 100 })).status).toBe(400);
    // A bot that fills the hidden field is told it worked.
    expect((await post({ ...message("a"), website: "x" })).status).toBe(200);
    expect(await listMessages(db)).toEqual([]);
  });

  it("holds back links and the owner's words without telling the sender", async () => {
    await settings({ heldWords: ["Idiot"] });
    const plain = await post(message("hello"));
    const link = await post(message("see https://x.test"));
    const word = await post(message("You idiot."));
    expect(await link.json()).toEqual(await plain.json());
    expect(await word.json()).toEqual({ ok: true });
    expect(
      (await listMessages(db)).map(({ status, heldReason }) => [
        status,
        heldReason,
      ]),
    ).toEqual([
      ["held", "word"],
      ["held", "link"],
      ["new", null],
    ]);
  });

  it("takes nothing while the page is closed", async () => {
    await settings({ isOpen: false });
    const response = await post(message("hello"));
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "closed" });
    expect(await listMessages(db)).toEqual([]);
  });

  it("limits one connection, and a block stops it", async () => {
    for (let i = 0; i < SENDER_LIMIT; i++)
      expect((await post(message(`m${i}`))).status).toBe(200);
    expect((await post(message("more"))).status).toBe(429);
    expect((await post(message("other"), { ip: "198.51.100.1" })).status).toBe(
      200,
    );
    const [other] = await listMessages(db);
    expect((await block(other.id)).status).toBe(200);
    expect((await post(message("again"), { ip: "198.51.100.1" })).status).toBe(
      429,
    );
  });
});

describe("the owner's side", () => {
  const send = async (text = "Do you cook?") => {
    await post(message(text));
    return (await listMessages(db))[0];
  };

  it("needs a session for every change", async () => {
    const { id } = await send();
    signedIn = false;
    for (const response of [
      await patch(id, answer),
      await remove(id),
      await block(id),
      await settings({ isOpen: false }),
    ])
      expect(response.status).toBe(401);
    expect(await listMessages(db)).toMatchObject([{ status: "new" }]);
  });

  it("puts an answer on the page only when asked to", async () => {
    const { id, code } = await send();
    expect((await patch(id, { ...answer, isPublic: false })).status).toBe(200);
    expect((await getDarkroomPage(db)).prints).toEqual([]);
    expect(await getPrint(db, code)).toBeNull();
    expect(revalidate).not.toHaveBeenCalled();

    await patch(id, { do: "public", isPublic: true });
    const print = {
      code,
      text: "Do you cook?",
      answer: "Yes!",
      photoUrl: PHOTO,
    };
    expect(await getPrint(db, code)).toEqual(print);
    expect((await getDarkroomPage(db)).prints).toEqual([print]);
    expect(revalidate).toHaveBeenCalledWith("darkroom", { expire: 0 });
  });

  it("takes a hidden or deleted answer off the page", async () => {
    const { id, code } = await send();
    await patch(id, answer);
    revalidate.mockClear();
    await patch(id, { do: "hide" });
    expect(await getPrint(db, code)).toBeNull();
    expect(revalidate).toHaveBeenCalled();
    // Back with its answer, but not back on the page by itself.
    expect(
      (await (await patch(id, { do: "restore" })).json()).item,
    ).toMatchObject({ status: "answered", answer: "Yes!", isPublic: false });
    await patch(id, { do: "public", isPublic: true });
    expect((await remove(id)).status).toBe(200);
    expect(await getPrint(db, code)).toBeNull();
    expect((await remove(id)).status).toBe(404);
  });

  it("never puts an unanswered message on the page", async () => {
    const { id } = await send();
    expect((await patch(id, { do: "public", isPublic: true })).status).toBe(
      404,
    );
    expect((await getDarkroomPage(db)).prints).toEqual([]);
  });

  it("keeps an edited answer in its place on the line", async () => {
    const first = await send("one");
    await patch(first.id, answer);
    const second = await send("two");
    await patch(second.id, answer);
    await patch(first.id, { ...answer, answer: "Changed" });
    expect((await getDarkroomPage(db)).prints.map(({ text }) => text)).toEqual([
      "two",
      "one",
    ]);
  });

  it("refuses what isn't a change", async () => {
    const { id } = await send();
    for (const bad of [
      {},
      { do: "publish" },
      { ...answer, answer: " " },
      { ...answer, answer: "a".repeat(281) },
      { ...answer, photoUrl: "https://evil.test/a.jpg" },
      { ...answer, isPublic: "yes" },
    ])
      expect((await patch(id, bad)).status).toBe(422);
    expect((await patch("0", answer)).status).toBe(404);
    expect((await patch(999, answer)).status).toBe(404);
  });

  it("says when a sender is already forgotten", async () => {
    const { id } = await send();
    (globalThis as { chestlyaceSenders?: Senders }).chestlyaceSenders =
      new Senders();
    expect((await block(id)).status).toBe(409);
  });

  it("keeps the settings, with an empty line for the built-in one", async () => {
    expect(
      await (await settings({ line: " Ask  me ", lineFr: "" })).json(),
    ).toMatchObject({ item: { isOpen: true, line: "Ask me", lineFr: null } });
    await settings({ heldWords: ["Bad", "bad ", ""], isOpen: false });
    expect(await (await settings({ isOpen: true })).json()).toEqual({
      item: {
        isOpen: true,
        line: "Ask me",
        lineFr: null,
        heldWords: ["bad"],
      },
    });
    for (const bad of [
      {},
      { isOpen: 1 },
      { line: "a".repeat(71) },
      { heldWords: "a" },
      { heldWords: ["a".repeat(41)] },
    ])
      expect((await settings(bad)).status).toBe(422);
  });
});
