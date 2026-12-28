import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CommunityEventRow } from "@/lib/community/public";
import { heroSrcSet } from "@/lib/community/crop";
import { screenImage } from "@/lib/community/frames";
import { warmAfterSave } from "./afterSave";
import { warmImages } from "./images";
import {
  communityEventUrls,
  communitySettingsUrls,
  photoEventUrls,
} from "./urls";

const later = vi.hoisted(() => [] as (() => Promise<void>)[]);
vi.mock("next/server", () => ({
  after: (work: () => Promise<void>) => later.push(work),
}));

const BASE = "https://res.cloudinary.com/demo/image/upload";
const picture = (name: string, more = {}) => ({
  url: `${BASE}/v1/${name}.jpg`,
  width: 2400,
  height: 1600,
  alt: name,
  focusX: 0.3,
  focusY: 0.6,
  ...more,
});
const of = (urls: string[], name: string) =>
  urls.filter((url) => url.endsWith(`/${name}.jpg`));

const event = (more = {}) =>
  ({
    slug: "example",
    title: "Example Meetup",
    badgeName: "Example",
    badgeStyle: 1,
    badgeImage: null,
    role: "Attendee",
    screens: [],
    people: [],
    videoUrl: null,
    videoPoster: null,
    translations: {},
    ...more,
  }) as unknown as CommunityEventRow;

describe("a Creatives event's pictures", () => {
  const cover = { coverUrl: `${BASE}/v1/cover.jpg`, images: [] };

  it("are listed in every size its pages use, once each", () => {
    const urls = photoEventUrls({ ...cover, images: [picture("a")] });
    // Hero 960–2800 and tile 640–2000, three of them the same, and the blur.
    expect(of(urls, "cover")).toHaveLength(6);
    expect(urls).toContain(`${BASE}/c_limit,w_2800,f_auto,q_auto/v1/cover.jpg`);
    expect(urls).toContain(`${BASE}/c_limit,w_640,f_auto,q_auto/v1/cover.jpg`);
    // Tiles 480–1600, lightbox 800–2400, two of them the same, and the blur.
    expect(of(urls, "a")).toHaveLength(6);
    expect(urls).toContain(
      `${BASE}/c_limit,w_24,e_blur:200,f_auto,q_30/v1/a.jpg`,
    );
  });

  it("are left out when they aren't on Cloudinary", () => {
    const url = "https://example.com/a.jpg";
    const elsewhere = { coverUrl: url, images: [{ ...picture("a"), url }] };
    expect(photoEventUrls(elsewhere)).toEqual([]);
  });
});

describe("a Community event's pictures", () => {
  it("are listed as its screens, badge, contact sheet, wall and preview ask", () => {
    const first = picture("a", { wall: "close" });
    const urls = communityEventUrls(event({ screens: [first, picture("b")] }));
    // Three screen widths (the badge's two are among them), blur, frame; the wall's two
    // and the preview.
    expect(of(urls, "b")).toHaveLength(5);
    expect(of(urls, "a")).toHaveLength(8);
    const { srcSet } = screenImage(first, { small: false, share: 1 });
    for (const one of srcSet!.split(", "))
      expect(urls).toContain(one.split(" ")[0]);
  });

  it("include both sizes of each of the wall's faces", () => {
    const wallFaces = [
      { x: 0.2, y: 0.4, size: 0.4 },
      { x: 0.8, y: 0.4, size: 0.4 },
    ];
    const urls = communityEventUrls(
      event({ screens: [picture("a"), picture("b", { wallFaces })] }),
    );
    expect(of(urls, "b")).toHaveLength(5 + 4);
  });

  it("include a badge picture of its own and a video's still", () => {
    const urls = communityEventUrls(
      event({
        badgeImage: picture("badge"),
        videoUrl: "https://youtu.be/abcdefghijk",
        videoPoster: picture("still"),
      }),
    );
    // On the rack and in the hand.
    expect(of(urls, "badge")).toHaveLength(2);
    // Before it plays, and the link preview.
    expect(of(urls, "still")).toHaveLength(2);
  });

  it("include a certificate that is shown, in the three sizes it is asked in", () => {
    const certificate = { ...picture("paper"), title: "Certificate" };
    const urls = (shown: boolean) =>
      of(
        communityEventUrls(event({ certificate: { ...certificate, shown } })),
        "paper",
      );
    expect(urls(true)).toHaveLength(3);
    expect(urls(false)).toEqual([]);
  });

  it("never include someone who has not agreed to be shown", () => {
    const met = (name: string, agreed: unknown) => ({
      id: name,
      name,
      agreed,
      photo: picture(name),
    });
    const urls = communityEventUrls(
      event({ people: [met("yes", true), met("no", false), met("odd", 1)] }),
    );
    expect(urls).toEqual([`${BASE}/c_limit,w_480,f_auto,q_auto/v1/yes.jpg`]);
  });
});

describe("the Community home's opening photo", () => {
  it("is listed in both shapes", () => {
    const hero = picture("hero");
    const urls = communitySettingsUrls({ heroImage: hero });
    expect(urls).toHaveLength(6);
    const asked = `${heroSrcSet(hero, "tall")}, ${heroSrcSet(hero, "wide")}`;
    for (const url of urls) expect(asked).toContain(`${url} `);
    expect(communitySettingsUrls({ heroImage: null })).toEqual([]);
  });
});

describe("asking Cloudinary", () => {
  const ok = () => vi.fn<typeof fetch>(async () => new Response());

  it("asks as each browser group, with HEAD, and once", async () => {
    const fetcher = ok();
    const url = `${BASE}/v1/once.jpg`;
    // Two saves at the same moment, then a third.
    const both = await Promise.all([
      warmImages([url], fetcher),
      warmImages([url], fetcher),
    ]);
    expect(both[0].warmed + both[1].warmed).toBe(3);
    expect(await warmImages([url], fetcher)).toEqual({ warmed: 0, failed: 0 });
    const sent = fetcher.mock.calls.map(([, init]) => init!);
    expect(sent.map(({ method }) => method)).toEqual(["HEAD", "HEAD", "HEAD"]);
    const accepts = sent.map(({ headers }) => JSON.stringify(headers));
    expect(new Set(accepts).size).toBe(3);
    expect(accepts.some((accept) => accept.includes("image/jxl"))).toBe(true);
  });

  it("counts failures, never throws, and tries them again next time", async () => {
    const urls = [`${BASE}/v1/again.jpg`];
    const offline = vi.fn<typeof fetch>(async () => {
      throw new Error("offline");
    });
    expect(await warmImages(urls, offline)).toEqual({ warmed: 0, failed: 3 });
    const missing = async () => new Response(null, { status: 404 });
    expect(await warmImages(urls, missing)).toEqual({ warmed: 0, failed: 3 });
    expect(await warmImages(urls, ok())).toEqual({ warmed: 3, failed: 0 });
  });
});

describe("after a save", () => {
  beforeEach(() => {
    later.length = 0;
    vi.unstubAllGlobals();
  });

  it("asks once the answer is sent, for events and the opening photo only", async () => {
    const fetcher = vi.fn(async () => new Response());
    vi.stubGlobal("fetch", fetcher);
    warmAfterSave("community-events", event({ screens: [picture("saved")] }));
    warmAfterSave("community-settings", { heroImage: picture("saved-hero") });
    warmAfterSave("photo-events", {
      coverUrl: `${BASE}/v1/saved-cover.jpg`,
      images: [],
    });
    warmAfterSave("design-pieces", { coverUrl: `${BASE}/v1/piece.jpg` });
    warmAfterSave("community-events", event());
    expect(fetcher).not.toHaveBeenCalled();
    expect(later).toHaveLength(3);
    for (const work of later) await work();
    expect(fetcher).toHaveBeenCalled();
  });
});
