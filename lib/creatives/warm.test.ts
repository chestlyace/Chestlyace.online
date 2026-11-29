import { describe, expect, it, vi } from "vitest";
import { eventImageUrls, warmEvent, warmImages } from "./warm";

const BASE = "https://res.cloudinary.com/demo/image/upload";

describe("eventImageUrls", () => {
  it("lists every size the event's pages use, once each", () => {
    const urls = eventImageUrls({
      coverUrl: `${BASE}/v1/cover.jpg`,
      images: [{ url: `${BASE}/v1/a.jpg` }],
    });
    // Cover: hero 960/1400/2000/2800 and tile 640/960/1400/2000, plus its blur.
    const cover = urls.filter((url) => url.endsWith("/cover.jpg"));
    expect(cover).toHaveLength(6);
    expect(cover).toContain(
      `${BASE}/c_limit,w_2800,f_auto,q_auto/v1/cover.jpg`,
    );
    expect(cover).toContain(`${BASE}/c_limit,w_640,f_auto,q_auto/v1/cover.jpg`);
    // Picture: tiles 480–1600 and lightbox 800–2400, plus its blur.
    const picture = urls.filter((url) => url.endsWith("/a.jpg"));
    expect(picture).toHaveLength(6);
    expect(picture).toContain(`${BASE}/c_limit,w_480,f_auto,q_auto/v1/a.jpg`);
    expect(picture).toContain(`${BASE}/c_limit,w_2400,f_auto,q_auto/v1/a.jpg`);
    expect(picture).toContain(
      `${BASE}/c_limit,w_24,e_blur:200,f_auto,q_30/v1/a.jpg`,
    );
  });

  it("leaves out images that aren't on Cloudinary", () => {
    expect(
      eventImageUrls({
        coverUrl: "https://example.com/cover.jpg",
        images: [{ url: "https://example.com/a.jpg" }],
      }),
    ).toEqual([]);
  });
});

describe("warmImages", () => {
  it("asks for each address as each browser group, with HEAD", async () => {
    const fetcher = vi.fn<typeof fetch>(
      async () => new Response(null, { status: 200 }),
    );
    const url = `${BASE}/c_limit,w_800,f_auto,q_auto/v1/warm-1.jpg`;
    expect(await warmImages([url], fetcher)).toEqual({ warmed: 3, failed: 0 });
    const accepts = fetcher.mock.calls.map(
      ([, init]) => (init?.headers as Record<string, string>).accept,
    );
    expect(accepts.some((accept) => accept.includes("image/jxl"))).toBe(true);
    expect(
      fetcher.mock.calls.every(([, init]) => init?.method === "HEAD"),
    ).toBe(true);
  });

  it("doesn't ask again for what it has already warmed", async () => {
    const fetcher = vi.fn(async () => new Response(null, { status: 200 }));
    const url = `${BASE}/c_limit,w_800,f_auto,q_auto/v1/warm-2.jpg`;
    await warmImages([url], fetcher);
    expect(await warmImages([url], fetcher)).toEqual({ warmed: 0, failed: 0 });
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it("counts failures, never throws, and tries them again next time", async () => {
    const url = `${BASE}/c_limit,w_800,f_auto,q_auto/v1/warm-3.jpg`;
    const failing = vi.fn(async (): Promise<Response> => {
      throw new Error("offline");
    });
    expect(await warmImages([url], failing)).toEqual({ warmed: 0, failed: 3 });
    const notFound = vi.fn(async () => new Response(null, { status: 404 }));
    expect(await warmImages([url], notFound)).toEqual({ warmed: 0, failed: 3 });
    const ok = vi.fn(async () => new Response(null, { status: 200 }));
    expect(await warmImages([url], ok)).toEqual({ warmed: 3, failed: 0 });
  });
});

describe("warmEvent", () => {
  it("does nothing for a row without a cover", async () => {
    expect(await warmEvent({ images: [] })).toEqual({ warmed: 0, failed: 0 });
  });
});
