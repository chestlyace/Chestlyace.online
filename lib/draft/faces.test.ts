import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSessionToken } from "@/lib/admin/session";
import type { Face, FindFaces } from "@/lib/rekognition";
import { findFaces, readFacesRequest } from "./faces";
import { MAX_PICTURES } from "./limits";
import { copyAddress, loadPicture } from "./pictures";

// The server's side of "Centre on faces" (content-schema.md §5b): what it accepts, where
// it fetches from and what it answers. The finder is a fake one; no test calls AWS.

const SECRET = "a-long-enough-secret-for-testing-0123456789";
let signedIn = true;
let finder: FindFaces | null = null;
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === "admin_session" && signedIn
        ? { value: createSessionToken(SECRET) }
        : undefined,
  }),
}));
vi.mock("@/lib/rekognition", async (original) => ({
  ...(await original<typeof import("@/lib/rekognition")>()),
  faceFinder: () => finder,
}));
const { POST } = await import("@/app/api/admin/community/faces/route");

const env = { CLOUDINARY_CLOUD_NAME: "demo" };
const stored = (name: string) =>
  `https://res.cloudinary.com/demo/image/upload/v1/portfolio/community/${name}.webp`;
const copy = (name: string) =>
  `https://res.cloudinary.com/demo/image/upload/c_limit,w_1920,h_1920,f_jpg,q_85/v1/portfolio/community/${name}.webp`;
const picture = (id: string, url = stored(id)) => ({
  id,
  url,
  width: 1500,
  height: 1000,
});
const one: Face = {
  x: 0.2,
  y: 0.3,
  width: 0.2,
  height: 0.2,
  sharpness: 0.9,
  smiling: true,
  eyesOpen: true,
  covered: false,
};
const name = (jpeg: Uint8Array) => new TextDecoder().decode(jpeg);
/** Gives each picture's address as its bytes, so the finder knows which it is. */
const load = async (address: string) => new TextEncoder().encode(address);

beforeEach(() => {
  signedIn = true;
  finder = null;
  vi.stubEnv("SESSION_SECRET", SECRET);
  vi.stubEnv("CLOUDINARY_CLOUD_NAME", "demo");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.unstubAllGlobals());

describe("copyAddress", () => {
  it("makes a small JPEG of a stored picture, never the original", () => {
    expect(copyAddress(stored("a"), "demo", 1920)).toBe(copy("a"));
    expect(
      copyAddress(
        "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto/v1/portfolio/creatives/b.jpg",
        "demo",
        900,
      ),
    ).toBe(
      "https://res.cloudinary.com/demo/image/upload/c_limit,w_900,h_900,f_jpg,q_85/v1/portfolio/creatives/b.jpg",
    );
  });

  it("refuses every other address", () => {
    for (const url of [
      "https://res.cloudinary.com/other/image/upload/v1/a.webp",
      "https://res.cloudinary.com/demo2/image/upload/v1/a.webp",
      "http://res.cloudinary.com/demo/image/upload/v1/a.webp",
      "https://res.cloudinary.com.evil.example/demo/image/upload/v1/a.webp",
      "https://evil.example/https://res.cloudinary.com/demo/image/upload/v1/a.webp",
      "https://user@res.cloudinary.com/demo/image/upload/v1/a.webp",
      "https://res.cloudinary.com:81/demo/image/upload/v1/a.webp",
      "https://res.cloudinary.com/demo/image/fetch/https://evil.example/a.jpg",
      "https://res.cloudinary.com/demo/image/upload/l_fetch:aHR0cA==/v1/a.webp",
      "https://res.cloudinary.com/demo/image/upload/v1/../../../other/a.webp",
      "https://res.cloudinary.com/demo/image/upload/v1/%2e%2e/a.webp",
      "https://res.cloudinary.com/demo/image/upload/v1/a.webp?x=1",
      "https://res.cloudinary.com/demo/raw/upload/v1/a.pdf",
      "http://169.254.169.254/latest/meta-data/",
      "/photos/a.webp",
      "",
    ])
      expect(copyAddress(url, "demo", 900), url).toBeNull();
    expect(copyAddress(stored("a"), undefined, 900)).toBeNull();
    expect(copyAddress(stored("a"), " ", 900)).toBeNull();
  });
});

describe("loadPicture", () => {
  const answer = (body: BodyInit | null, init: ResponseInit) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(body, init)),
    );
  const jpeg = { headers: { "content-type": "image/jpeg" } };

  it("reads a JPEG, and follows no redirect", async () => {
    answer(new Uint8Array([1, 2]), jpeg);
    expect(await loadPicture(copy("a"))).toEqual(new Uint8Array([1, 2]));
    expect(vi.mocked(fetch).mock.calls[0][1]).toMatchObject({
      redirect: "error",
    });
  });

  it("gives nothing for what isn't one, or is too heavy", async () => {
    answer("no", { status: 404, ...jpeg });
    expect(await loadPicture(copy("a"))).toBeNull();
    answer("<p>", { headers: { "content-type": "text/html" } });
    expect(await loadPicture(copy("a"))).toBeNull();
    answer(new Uint8Array(5 * 1024 * 1024 + 1), jpeg);
    expect(await loadPicture(copy("a"))).toBeNull();
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("network")));
    expect(await loadPicture(copy("a"))).toBeNull();
  });
});

describe("readFacesRequest", () => {
  it("takes 1 to 60 pictures, each named once, and one for the points", () => {
    const many = (count: number) =>
      Array.from({ length: count }, (_, i) => picture(`P${i}`));
    const read = (body: unknown) => readFacesRequest(body) !== null;
    expect(read({ for: "focus", pictures: many(1) })).toBe(true);
    expect(read({ for: "focus", pictures: many(MAX_PICTURES) })).toBe(true);
    expect(read({ for: "focus", pictures: many(MAX_PICTURES + 1) })).toBe(
      false,
    );
    expect(read({ for: "focus", pictures: [] })).toBe(false);
    expect(read({ for: "focus", pictures: [picture("a"), picture("a")] })).toBe(
      false,
    );
    expect(read({ for: "points", pictures: many(1) })).toBe(true);
    expect(read({ for: "points", pictures: many(2) })).toBe(false);
    expect(read({ for: "names", pictures: many(1) })).toBe(false);
    expect(read({ for: "focus", pictures: many(1), event: 1 })).toBe(false);
    expect(read(undefined)).toBe(false);
  });
});

describe("findFaces", () => {
  const request = (...pictures: ReturnType<typeof picture>[]) => ({
    for: "focus" as const,
    pictures,
  });

  it("answers for each picture, in the order asked, with no box", async () => {
    const result = await findFaces(
      request(picture("a"), picture("b"), picture("c")),
      {
        env,
        load,
        find: async (jpeg) => {
          // The first takes longest.
          if (name(jpeg) === copy("a"))
            await new Promise((done) => setTimeout(done, 5));
          return name(jpeg) === copy("b") ? [] : [one];
        },
      },
    );
    expect(result).toEqual({
      ok: true,
      answer: {
        pictures: [
          {
            id: "a",
            focusX: 0.3,
            focusY: 0.4,
            focusSize: 0.32,
            note: { faces: 1, sharp: 1, smiling: 1, eyesClosed: 0 },
          },
          {
            id: "b",
            focusX: 0.5,
            focusY: 0.5,
            note: { faces: 0, sharp: 0, smiling: 0, eyesClosed: 0 },
          },
          {
            id: "c",
            focusX: 0.3,
            focusY: 0.4,
            focusSize: 0.32,
            note: { faces: 1, sharp: 1, smiling: 1, eyesClosed: 0 },
          },
        ],
      },
    });
  });

  it("never fetches an address that isn't this site's own", async () => {
    const fetched: string[] = [];
    const watch = async (address: string) => {
      fetched.push(address);
      return load(address);
    };
    const other = picture("x", "http://169.254.169.254/latest/meta-data/");
    const mixed = await findFaces(request(other, picture("a")), {
      env,
      load: watch,
      find: async () => [one],
    });
    expect(fetched).toEqual([copy("a")]);
    expect(mixed).toMatchObject({
      ok: true,
      answer: { pictures: [{ id: "a" }] },
    });
    expect(
      await findFaces(request(other), {
        env,
        load: watch,
        find: async () => [],
      }),
    ).toEqual({ ok: false, reason: "invalid" });
    expect(fetched).toHaveLength(1);
  });

  it("goes on without a picture that fails, and logs no address", async () => {
    const result = await findFaces(
      request(picture("a"), picture("b"), picture("c")),
      {
        env,
        load: async (address) => (address === copy("a") ? null : load(address)),
        find: async (jpeg) => {
          if (name(jpeg) === copy("b")) throw new Error("throttled");
          return [one];
        },
      },
    );
    expect(result).toMatchObject({
      ok: true,
      answer: { pictures: [{ id: "c" }] },
    });
    const logged = vi.mocked(console.error).mock.calls.flat().join(" ");
    expect(logged).toContain("throttled");
    expect(logged).not.toContain("cloudinary");
  });

  it("fails when none could be read, and stops at once without access", async () => {
    expect(
      await findFaces(request(picture("a")), {
        env,
        load: async () => null,
        find: async () => [one],
      }),
    ).toEqual({ ok: false, reason: "failed" });
    let calls = 0;
    expect(
      await findFaces(
        request(...Array.from({ length: 30 }, (_, i) => picture(`p${i}`))),
        {
          env,
          load,
          find: async () => {
            calls++;
            throw Object.assign(new Error("no"), {
              name: "AccessDeniedException",
            });
          },
        },
      ),
    ).toEqual({ ok: false, reason: "not-configured" });
    expect(calls).toBeLessThanOrEqual(5);
  });

  it("stops when the owner cancels", async () => {
    const controller = new AbortController();
    let calls = 0;
    const result = await findFaces(
      request(...Array.from({ length: 30 }, (_, i) => picture(`p${i}`))),
      {
        env,
        load,
        signal: controller.signal,
        find: async () => {
          calls++;
          controller.abort();
          return [one];
        },
      },
    );
    expect(result).toEqual({ ok: false, reason: "failed" });
    expect(calls).toBeLessThanOrEqual(5);
  });

  it("gives the opening photo's points, 40 at most", async () => {
    const result = await findFaces(
      { for: "points", pictures: [picture("a")] },
      { env, load, find: async () => Array.from({ length: 70 }, () => one) },
    );
    expect(
      result.ok && "points" in result.answer && result.answer.points,
    ).toHaveLength(40);
  });
});

describe("POST /api/admin/community/faces", () => {
  const press = { for: "focus", pictures: [picture("a")] };
  const call = (body: unknown, headers: Record<string, string> = {}) =>
    POST(
      new Request("https://admin.example/api/admin/community/faces", {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body: JSON.stringify(body),
      }),
    );

  it("needs a session, the admin's own origin and a JSON body", async () => {
    finder = async () => [one];
    vi.stubGlobal("fetch", vi.fn());
    signedIn = false;
    expect((await call(press)).status).toBe(401);
    signedIn = true;
    expect((await call(press, { origin: "https://evil.example" })).status).toBe(
      403,
    );
    expect((await call(press, { "content-type": "text/plain" })).status).toBe(
      415,
    );
    expect((await call({ pictures: [] })).status).toBe(422);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("says when it isn't set up, and when it failed", async () => {
    expect((await call(press)).status).toBe(503);
    finder = async () => [one];
    vi.stubGlobal("fetch", async () => new Response("", { status: 500 }));
    const response = await call(press);
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "failed" });
  });

  it("answers with the focus points, never cached", async () => {
    finder = async () => [one];
    vi.stubGlobal(
      "fetch",
      async () =>
        new Response(new Uint8Array([1]), {
          headers: { "content-type": "image/jpeg" },
        }),
    );
    const response = await call(press);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toMatchObject({
      pictures: [{ id: "a", focusX: 0.3, focusY: 0.4 }],
    });
  });
});
