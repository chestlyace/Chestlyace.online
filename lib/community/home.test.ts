import { describe, expect, it } from "vitest";
import { getMessages } from "@/content/messages";
import { cropBox, heroBox, heroSrcSet, pointInView, tileImage } from "./crop";
import { insideLine, opensOn } from "./inside";
import { invitation } from "./invitation";
import {
  MAX_ANGLE,
  MAX_SPEED,
  atRest,
  comingBack,
  drag,
  isStill,
  nudge,
  release,
  step,
  swingingIn,
} from "./pendulum";
import type { PublicPerson, PublicScreen } from "./public";
import { CARD_RATIO, MIN_CARD, RIBBON, rackLayout } from "./rack";
import { wallRows, wallTiles } from "./wall";
import { bracketSize, freePoints, nextLocks, stillLocks } from "./camera";

const screen = (over: Partial<PublicScreen> = {}): PublicScreen => ({
  url: "https://res.cloudinary.com/x/image/upload/v1/a.jpg",
  width: 1200,
  height: 800,
  alt: "",
  focusX: 0.5,
  focusY: 0.5,
  focusSize: null,
  viewX: null,
  viewY: null,
  tag: null,
  heading: null,
  line: null,
  quote: null,
  quoteSource: null,
  wall: null,
  wallFaces: [],
  ...over,
});
const person = (name: string): PublicPerson => ({
  name,
  who: null,
  how: null,
  photo: null,
  link: null,
});

/** Card width, opening height and the last badge's top, before there were ribbons. */
const BEFORE: Record<number, number[]> = {
  1: [117, 844, 84],
  5: [117, 844, 304.3578],
  8: [117, 844, 432.4728],
  12: [100.31825100318252, 844, 517.5353535353536],
};

describe("the rack (design.md §13.78)", () => {
  const screens = [
    [360, 740, 200],
    [390, 844, 180],
    [740, 600, 260],
    [760, 1024, 190],
    [1024, 768, 230],
    [1440, 900, 290],
    [2560, 1300, 520],
  ];
  const counts = [0, 1, 2, 3, 4, 7, 9, 10, 17, 30, 60];

  it.each(screens)(
    "fits any number of badges on %i×%i",
    (width, height, title) => {
      for (const events of counts) {
        const at = rackLayout({
          wide: width >= 760,
          width,
          height,
          title,
          events,
        });
        const { card, spots } = at;
        expect(spots).toHaveLength(events + (at.blank ? 1 : 0));
        expect(card.width).toBeGreaterThanOrEqual(MIN_CARD);
        expect(card.width).toBeLessThanOrEqual(176);
        expect(card.height).toBeCloseTo(card.width * CARD_RATIO);
        expect(at.height).toBeGreaterThanOrEqual(height);
        for (const { x, top } of spots) {
          expect(x - card.width / 2).toBeGreaterThanOrEqual(0);
          expect(x + card.width / 2).toBeLessThanOrEqual(width);
          expect(top).toBeGreaterThanOrEqual(78);
          // Never under the title.
          expect(top + card.height).toBeLessThanOrEqual(
            at.height - title + 0.01,
          );
        }
      }
    },
  );

  it("shows at least 60% of every badge on a laptop, on more rows if it must", () => {
    for (const events of counts) {
      const { card, spots } = rackLayout({
        wide: true,
        width: 1024,
        height: 768,
        title: 230,
        events,
      });
      for (let i = 1; i < spots.length; i++)
        if (spots[i].x > spots[i - 1].x)
          expect(spots[i].x - spots[i - 1].x).toBeGreaterThanOrEqual(
            card.width * 0.6 - 0.01,
          );
    }
  });

  it("keeps rows of a phone apart", () => {
    const { card, spots } = rackLayout({
      wide: false,
      width: 390,
      height: 844,
      title: 180,
      events: 24,
    });
    for (let i = 3; i < spots.length; i++)
      expect(spots[i].top - spots[i - 3].top).toBeGreaterThan(
        card.height * 0.85,
      );
  });

  it("leaves a row of faces above the title on a phone", () => {
    const at = (height: number) => {
      const { card, spots } = rackLayout({
        wide: false,
        width: 390,
        height,
        title: 180,
        events: 6,
      });
      const lowest = Math.max(...spots.map(({ top }) => top + card.height));
      return {
        free: height - 180 - lowest,
        apart: spots[3].top - spots[0].top,
        card,
      };
    };
    expect(at(780).free).toBeGreaterThan(bracketSize(780));
    // A roomy phone keeps its rows as far apart as before.
    const roomy = at(915);
    expect(roomy.apart).toBeCloseTo(roomy.card.height * (1.25 - 0.03));
  });

  describe("with ribbons", () => {
    const lay = (
      [width, height, title]: number[],
      events: number,
      ribbons: boolean,
    ) =>
      rackLayout({ wide: width >= 760, width, height, title, events, ribbons });

    it.each([1, 5, 8, 12])("fits %i events", (events) => {
      for (const at of screens) {
        const [width, height, title] = at;
        const { card, spots, ribbon, ...more } = lay(at, events, true);
        expect(ribbon).toBeCloseTo(card.width * RIBBON);
        expect(card.width).toBeGreaterThanOrEqual(MIN_CARD);
        expect(more.height).toBeGreaterThanOrEqual(height);
        const lowest = Math.max(...spots.map(({ top }) => top));
        const free = more.height - title - lowest - card.height - ribbon;
        if (width >= 760) {
          expect(free).toBeGreaterThanOrEqual(-0.01);
          continue;
        }
        // The faces keep their row above the title, and the rows are apart.
        expect(free).toBeGreaterThan(bracketSize(more.height));
        for (let i = 3; i < spots.length; i++)
          expect(spots[i].top - spots[i - 3].top).toBeGreaterThan(
            0.94 * (card.height + ribbon),
          );
      }
    });

    it.each([1, 5, 8, 12])(
      "changes nothing for %i events without one",
      (events) => {
        for (const at of screens) {
          const none = lay(at, events, false);
          expect(none.ribbon).toBe(0);
          expect(
            rackLayout({
              wide: at[0] >= 760,
              width: at[0],
              height: at[1],
              title: at[2],
              events,
            }),
          ).toEqual(none);
        }
        // As measured before there were ribbons.
        const { card, height, spots } = lay([390, 844, 180], events, false);
        expect([card.width, height, spots.at(-1)!.top]).toEqual(
          BEFORE[events].map((n) => expect.closeTo(n, 6)),
        );
      },
    );
  });

  it("uses the blank badge on a phone only to fill a gap", () => {
    const blank = (events: number) =>
      rackLayout({ wide: false, width: 390, height: 844, title: 180, events })
        .blank;
    expect([0, 1, 2, 3, 4, 5, 6].map(blank)).toEqual([
      true,
      true,
      true,
      false,
      true,
      true,
      false,
    ]);
  });

  it("hangs a lone badge in the middle", () => {
    for (const width of [390, 1440])
      expect(
        rackLayout({
          wide: width >= 760,
          width,
          height: 844,
          title: 180,
          events: 0,
        }).spots,
      ).toMatchObject([{ x: width / 2 }]);
  });
});

describe("a badge's swing", () => {
  it("comes to rest, whatever the frame rate", () => {
    for (const seconds of [1 / 120, 1 / 60, 1 / 30, 5]) {
      const swing = { ...atRest(), speed: MAX_SPEED };
      let steps = 0;
      while (!isStill(swing) && steps < 5000) {
        step(swing, 200, seconds);
        steps += 1;
        expect(Math.abs(swing.angle)).toBeLessThan(Math.PI / 2);
      }
      expect(isStill(swing)).toBe(true);
    }
  });

  it("follows the finger, up to a limit, and lets go gently", () => {
    const swing = atRest();
    drag(swing, 0, 40, 300, 0.016);
    // To the right on the screen is a negative turn.
    expect(swing.angle).toBeCloseTo(-Math.atan2(40, 300));
    drag(swing, 0, -9000, 300, 0.001);
    expect(swing.angle).toBe(MAX_ANGLE);
    release(swing);
    expect(Math.abs(swing.speed)).toBeLessThanOrEqual(MAX_SPEED);
  });

  it("pushes a neighbour away, and only one it touches", () => {
    const card = { width: 130, height: 190 };
    const held = { ...atRest(), x: 100, strap: 200, angle: -0.4 };
    const beside = { ...atRest(), x: 240, strap: 210 };
    const lower = { ...atRest(), x: 240, strap: 500 };
    const away = { ...atRest(), x: 700, strap: 200 };
    for (const other of [beside, lower, away]) nudge(held, other, card);
    expect(beside.speed).toBeLessThan(0);
    expect(lower.speed).toBe(0);
    expect(away.speed).toBe(0);
  });
});

describe("cutting pictures", () => {
  const photo = { width: 2400, height: 1600, focusX: 0.9, focusY: 0.5 };

  it("stays inside the picture, near its focus point", () => {
    expect(cropBox(photo, 1)).toEqual({
      x: 800,
      y: 0,
      width: 1600,
      height: 1600,
    });
    expect(cropBox(photo, 1, { share: 0.35 })).toEqual({
      x: 1840,
      y: 520,
      width: 560,
      height: 560,
    });
  });

  it("rests the opening photo on its bottom edge", () => {
    expect(heroBox(photo, "wide")).toMatchObject({
      x: 0,
      y: 250,
      height: 1350,
    });
    expect(heroBox(photo, "tall")).toMatchObject({ x: 1500, width: 900 });
  });

  it("asks Cloudinary for the part, and leaves other addresses alone", () => {
    const url =
      "https://res.cloudinary.com/x/image/upload/f_auto,q_auto/v1/a.jpg";
    expect(heroSrcSet({ ...photo, url }, "tall").split(", ")[0]).toBe(
      "https://res.cloudinary.com/x/image/upload/c_crop,g_north_west,h_1600,w_900,x_1500,y_0/c_limit,w_480,f_auto,q_auto/v1/a.jpg 480w",
    );
    const other = "https://example.com/a.jpg";
    // A face, not the picture's own focus point.
    const face = { x: 0.2, y: 0.5, size: 0.5 };
    expect(heroSrcSet({ ...photo, url: other }, "tall")).toBe(other);
    expect(tileImage({ ...photo, url: other }, face, 240)).toEqual({
      src: other,
      position: "0% 50%",
    });
    expect(tileImage({ ...photo, url }, face, 240).src).toContain(
      "/c_crop,g_north_west,h_800,w_800,x_80,y_400/c_limit,w_240,",
    );
  });

  it("finds a point of the photo on the screen, or says it is outside", () => {
    const box = heroBox(photo, "wide");
    const view = { width: 1200, height: 675 };
    expect(pointInView({ x: 0.5, y: 1 }, photo, box, view)).toEqual({
      x: 600,
      y: 675,
    });
    expect(pointInView({ x: 0.5, y: 0.05 }, photo, box, view)).toBeNull();
    // A taller view cuts the sides, never the bottom.
    const tall = { width: 675, height: 675 };
    expect(pointInView({ x: 0.5, y: 1 }, photo, box, tall)).toEqual({
      x: 337.5,
      y: 675,
    });
    expect(pointInView({ x: 0.01, y: 1 }, photo, box, tall)).toBeNull();
  });
});

describe("the wall (design.md §13.86)", () => {
  const event = (slug: string, count: number, from = 0) => ({
    slug,
    title: slug,
    screens: Array.from({ length: count }, (_, i) =>
      screen({ url: `https://example.com/${from + i}.jpg`, wall: "close" }),
    ),
  });

  it("shows only ticked pictures, and nothing under eight", () => {
    const hidden = { slug: "a", title: "A", screens: Array(20).fill(screen()) };
    expect(wallTiles([hidden])).toEqual([]);
    expect(wallTiles([event("a", 7)])).toEqual([]);
    expect(wallTiles([event("a", 8), hidden])).toHaveLength(8);
  });

  it("mixes the events, shows no picture twice and stops at 48", () => {
    const tiles = wallTiles([event("a", 5), event("b", 5, 3)]);
    // Spread over the whole wall: five of one, three of the other.
    expect(tiles.map((tile) => tile.slug).join("")).toBe("abaababa");
    expect(new Set(tiles.map((tile) => tile.picture.url)).size).toBe(8);
    expect(tiles).toHaveLength(8);
    expect(wallTiles([event("a", 90)])).toHaveLength(48);
  });

  const face = (x: number) => ({ x, y: 0.4, size: 0.3 });
  const faces = (slug: string, ...counts: number[]) => ({
    slug,
    title: slug,
    screens: counts.map((count, i) =>
      screen({
        url: `https://example.com/${slug}${i}.jpg`,
        wallFaces: Array.from({ length: count }, (_, n) => face(n / 10)),
      }),
    ),
  });
  const said = (tiles: ReturnType<typeof wallTiles>) =>
    tiles.map(({ picture, crop }) => `${picture.url.slice(20, -4)}.${crop.x}`);

  it("shows the first face of every picture, then the second, then the third", () => {
    const tiles = wallTiles([faces("a", 3, 1, 2, 3)]);
    expect(said(tiles)).toEqual([
      ...["a0.0", "a1.0", "a2.0", "a3.0"],
      ...["a0.0.1", "a2.0.1", "a3.0.1"],
      ...["a0.0.2", "a3.0.2"],
    ]);
    expect(new Set(tiles.map(({ key }) => key)).size).toBe(9);
    // Three faces are three frames, so three pictures can be enough.
    expect(wallTiles([faces("a", 3, 3, 1)])).toEqual([]);
    expect(wallTiles([faces("a", 3, 3, 2)])).toHaveLength(8);
  });

  it("keeps close and wide for a picture without faces, and mixes both", () => {
    const old = {
      slug: "b",
      title: "b",
      screens: [
        screen({ url: "https://example.com/b0.jpg", wall: "close" }),
        screen({
          url: "https://example.com/b1.jpg",
          wall: "wide",
          focusX: 0.7,
        }),
      ],
    };
    const both = faces("a", 3, 3);
    // Its faces win over an old value.
    both.screens[0].wall = "wide";
    const tiles = wallTiles([both, old]);
    expect(tiles.map(({ slug }) => slug).join("")).toBe("aabaaaba");
    expect(
      tiles.filter(({ slug }) => slug === "b").map(({ crop }) => crop),
    ).toEqual([
      { x: 0.5, y: 0.5, size: 0.35 },
      { x: 0.7, y: 0.5, size: 0.9 },
    ]);
  });

  it("takes a picture from the first event that shows it", () => {
    const again = faces("a", 2);
    const first = { ...faces("a", 2), slug: "off" };
    first.screens[0].wallFaces = [];
    const tiles = wallTiles([
      first,
      again,
      { ...again, slug: "late" },
      faces("b", 3, 3),
    ]);
    expect(new Set(tiles.map(({ slug }) => slug))).toEqual(new Set(["a", "b"]));
  });

  it("fills whole rows only", () => {
    const rows = (n: number) =>
      wallRows(n).map(({ across, shown }) => `${shown}/${across}`);
    expect(rows(8)).toEqual(["8/4", "8/8", "8/8"]);
    expect(rows(11)).toEqual(["8/4", "8/8", "8/8"]);
    expect(rows(13)).toEqual(["12/4", "8/8", "8/8"]);
    expect(rows(24)).toEqual(["24/4", "24/8", "24/8"]);
    expect(rows(35)).toEqual(["32/4", "32/8", "32/8"]);
    expect(rows(36)).toEqual(["36/4", "32/8", "36/12"]);
    expect(rows(48)).toEqual(["48/4", "48/8", "48/12"]);
  });
});

describe("how the badges start (design.md §13.78)", () => {
  it("swings them in from both sides, until they are still", () => {
    expect([0, 1, 2, 3, 4].map((i) => swingingIn(i).angle)).toEqual(
      [-0.1, 0.13, -0.16, 0.19, -0.1].map((angle) => expect.closeTo(angle)),
    );
    const swing = swingingIn(3);
    let seconds = 0;
    for (; !isStill(swing) && seconds < 30; seconds += 1 / 60)
      step(swing, 160, 1 / 60);
    expect(seconds).toBeGreaterThan(2);
    expect(seconds).toBeLessThan(15);
  });

  it("pushes them when someone comes back, less on a long strap", () => {
    expect(comingBack(0, 100)).toBe(-0.4);
    expect(comingBack(1, 320)).toBe(0.2);
  });
});

describe("the camera focus (design.md §13.79)", () => {
  const clear = { cards: [], title: 700, left: 0, right: 1000 };
  const card = { left: 400, right: 500, top: 200, bottom: 350 };

  it("sizes its brackets with the photo, never under 30px", () => {
    expect(bracketSize(844)).toBe(57);
    expect(bracketSize(300)).toBe(30);
  });

  it("drops a point whose bracket touches a badge, the title, the header or an edge", () => {
    const seen = (x: number, y: number) =>
      freePoints([{ x, y }], 50, { ...clear, cards: [card] }).length === 1;
    expect(seen(450, 300)).toBe(false);
    // Its middle is clear of the card, half of its bracket is not.
    expect(seen(376, 300)).toBe(false);
    expect(seen(375, 300)).toBe(true);
    expect(seen(450, 374)).toBe(false);
    expect(seen(450, 375)).toBe(true);
    // A strap hides nothing.
    expect(seen(450, 120)).toBe(true);
    expect(seen(200, 676)).toBe(false);
    expect(seen(200, 675)).toBe(true);
    expect(seen(200, 100)).toBe(false);
    expect(seen(200, 101)).toBe(true);
    expect(seen(24, 300)).toBe(false);
    expect(seen(25, 300)).toBe(true);
    expect(seen(976, 300)).toBe(false);
  });

  const run = (points: { x: number; y: number }[], ticks: number) => {
    let now: ReturnType<typeof nextLocks> = { locks: [], from: 0 };
    return Array.from({ length: ticks }, (_, key) => {
      now = nextLocks(now.locks, points, now.from, 50, key);
      return now.locks.filter((lock) => !lock.leaving).map(({ x }) => x);
    });
  };
  const row = (count: number) =>
    Array.from({ length: count }, (_, i) => ({ x: i * 100, y: 0 }));

  it("keeps four at most, and visits every point", () => {
    const ticks = run(row(26), 30);
    expect(Math.max(...ticks.map((xs) => xs.length))).toBe(4);
    expect(new Set(ticks.flat()).size).toBe(26);
  });

  it("never locks two points closer than 1.2 brackets", () => {
    const close = [
      { x: 0, y: 0 },
      { x: 59, y: 0 },
      { x: 60, y: 0 },
    ];
    for (const xs of run(close, 12))
      for (const a of xs)
        for (const b of xs) if (a !== b) expect(Math.abs(a - b)).toBe(60);
  });

  it.each([1, 2, 3, 4])("never freezes with %i free points", (count) => {
    const ticks = run(row(count), 14).map((xs) => xs.join());
    ticks.slice(1).forEach((xs, i) => expect(xs).not.toBe(ticks[i]));
  });

  it("shows still brackets with reduced motion", () => {
    expect(stillLocks(row(26), 50)).toHaveLength(4);
    expect(stillLocks(row(1), 50)).toHaveLength(1);
    expect(stillLocks([], 50)).toEqual([]);
  });
});

describe("what is inside a badge (design.md §13.80)", () => {
  const en = getMessages("en").community.inside;
  const none = {
    screens: [],
    video: null,
    story: null,
    people: [],
    certificate: null,
  };
  const certificate = {
    url: "https://res.cloudinary.com/x/image/upload/v1/paper.jpg",
    width: 1800,
    height: 1260,
    title: "Certificate of Participation",
    as: "volunteer",
    issuer: "Example Meetup",
    date: "October 2026",
    word: { x: 0.5, y: 0.6, width: 0.12, height: 0.04 },
  };
  const video = {
    provider: "youtube" as const,
    id: "aaaaaaaaaaa",
    line: null,
    poster: null,
  };

  it.each([
    [{ ...none, screens: [screen()] }, "1 photo"],
    [{ ...none, screens: Array(15).fill(screen()) }, "15 photos"],
    [{ ...none, video }, "A video inside"],
    [{ ...none, story: "x" }, "A story inside"],
    [
      { ...none, screens: Array(15).fill(screen()), story: "x" },
      "15 photos and a story",
    ],
    [
      { ...none, screens: Array(2).fill(screen()), video, story: "x" },
      "2 photos, a video and a story",
    ],
    [
      { ...none, screens: Array(3).fill(screen()), certificate },
      "3 photos and a certificate",
    ],
    [{ ...none, certificate }, "A certificate inside"],
    [
      { ...none, story: "x", people: [person("Example Person")] },
      "A story, plus meeting Example",
    ],
    [
      { ...none, video, people: [person("A"), person("B")] },
      "A video, plus 2 people I met",
    ],
  ])("%#: %s", (event, line) => {
    expect(insideLine(event, en)).toBe(line);
  });

  it("names the way in after what comes first", () => {
    expect(opensOn({ ...none, screens: [screen()], video })).toBe("stepInside");
    expect(opensOn({ ...none, video, story: "x" })).toBe("watchIt");
    expect(opensOn({ ...none, story: "x" })).toBe("readIt");
    expect(opensOn({ ...none, story: "x", certificate })).toBe("readIt");
    expect(opensOn({ ...none, certificate })).toBe("lookInside");
  });
});

describe("the invitation (design.md §13.86)", () => {
  const words = getMessages("en").community.invite;
  const contact = { email: "me@example.com", whatsappNumber: "+1 (555) 01-02" };

  it("puts what was typed in the message, safely", () => {
    const made = invitation(" Q&A #1 ", contact, words);
    expect(made.message).toContain("at Q&A #1.");
    expect(made.email).toMatch(/^mailto:me@example\.com\?subject=/);
    const mail = new URL(made.email!);
    expect(mail.searchParams.get("body")).toBe(made.message);
    const chat = new URL(made.whatsapp!);
    expect(chat.pathname).toBe("/15550102");
    expect(chat.searchParams.get("text")).toBe(made.message);
  });

  it("hides the way that has no address", () => {
    expect(
      invitation("", { email: null, whatsappNumber: null }, words),
    ).toMatchObject({ email: null, whatsapp: null });
  });
});
