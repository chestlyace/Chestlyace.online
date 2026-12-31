import { describe, expect, it } from "vitest";
import { raceText } from "./blockText";
import { parseRace, type Race } from "./blocks";
import {
  ALL_HABITS,
  HABITS,
  NETWORKS,
  PLAIN,
  partOf,
  progress,
  runRace,
  verdictOf,
} from "./race";

const TEXT = `title: Same photos, same network
gallery: 60
rest: 314, 150, 130, 92
note: Weighed in **December**.
| Photo | Address | Pixels | Stored KB | Cut KB | Newest KB | Cut and newest KB |
| Wall | https://example.com/a.jpg | 2048x1365 | 436 | 164 | 201 | 109 |
| Phone | https://example.com/b.jpg | 2048x1365 | 280 | 95 | 114 | 55 |
| Python | https://example.com/c.jpg | 1365x2048 | 221 | 132 | 78 | 80 |`;

const read = (text: string): Race => {
  const result = parseRace(text);
  if (!result.ok) throw new Error(result.error);
  return result.data;
};
const [threeG, slow4g] = NETWORKS;

describe("parseRace", () => {
  it("reads the gallery, its sizes and its photos", () => {
    const data = read(TEXT);
    expect(data.title).toBe("Same photos, same network");
    expect(data.total).toBe(60);
    expect(data.rest).toEqual({ stored: 314, cut: 150, format: 130, both: 92 });
    expect(data.photos).toHaveLength(3);
    expect(data.photos[2]).toEqual({
      alt: "Python",
      url: "https://example.com/c.jpg",
      width: 1365,
      height: 2048,
      sizes: { stored: 221, cut: 132, format: 78, both: 80 },
    });
  });

  it("is written back unchanged", () => {
    expect(raceText(read(TEXT))).toBe(TEXT);
  });

  it.each([
    ["no photo", TEXT.split("\n").slice(0, 5).join("\n")],
    ["a gallery smaller than its photos", TEXT.replace("60", "2")],
    ["too many photos", TEXT.replace("60", "201")],
    ["a size that isn't a number", TEXT.replace("436", "big")],
    ["a size of nothing", TEXT.replace("436", "0")],
    ["a missing size", TEXT.replace("314, 150, 130, 92", "314, 150, 130")],
    ["no pixels", TEXT.replace("2048x1365", "2048")],
    [
      "another kind of address",
      TEXT.replace("https://example.com/a", "javascript:a"),
    ],
    ["a line it doesn't know", `${TEXT}\nspeed: 3`],
  ])("refuses %s", (_, text) => {
    expect(parseRace(text).ok).toBe(false);
  });
});

describe("runRace", () => {
  const data = read(TEXT);

  it("takes the wait plus every byte at the network's speed", () => {
    for (const network of NETWORKS)
      for (const habits of [PLAIN, ALL_HABITS]) {
        const run = runRace(data, network, habits);
        expect(run.done).toBeCloseTo(network.wait + run.bytes / network.speed);
        expect(run.spans).toHaveLength(habits.near ? network.near : 60);
      }
  });

  it("gives the figures a post can quote", () => {
    const plain = runRace(data, slow4g, PLAIN);
    const mine = runRace(data, slow4g, ALL_HABITS);
    expect(plain.sharp).toBeCloseTo(5.77, 1);
    expect(mine.sharp).toBeCloseTo(1.92, 1);
    expect(plain.bytes).toBe(18_835_000);
    expect(mine.bytes).toBe(888_000);
  });

  it("never loads more with a habit than without it", () => {
    const { bytes } = runRace(data, threeG, PLAIN);
    for (const habit of HABITS)
      expect(
        runRace(data, threeG, { ...PLAIN, [habit]: true }).bytes,
      ).toBeLessThanOrEqual(bytes);
  });

  it("loads every photo on the screen, however few are near", () => {
    const tall = { ...data, photos: Array(12).fill(data.photos[0]), total: 12 };
    expect(runRace(tall, slow4g, ALL_HABITS).spans).toHaveLength(12);
  });
});

describe("progress", () => {
  it("goes from nothing to everything", () => {
    const run = runRace(read(TEXT), slow4g, ALL_HABITS);
    expect(progress(run, 0)).toEqual({ photos: 0, bytes: 0 });
    expect(progress(run, run.done)).toEqual({ photos: 10, bytes: run.bytes });
    expect(progress(run, run.sharp).photos).toBe(3);
    expect(partOf(run.spans[99], 5)).toBe(0);
  });
});

describe("verdictOf", () => {
  const data = read(TEXT);
  const verdict = (change: Partial<typeof PLAIN>) => {
    const habits = { ...PLAIN, ...change };
    return verdictOf(
      runRace(data, slow4g, PLAIN),
      runRace(data, slow4g, habits),
      habits,
    );
  };
  it("says only what is true of the two runs", () => {
    expect(verdict({})).toBe("same");
    expect(verdict({ blur: true })).toBe("sameBlur");
    expect(verdict({ near: true })).toBe("lighter");
    expect(verdict({ cut: true })).toBe("faster");
    expect(verdict(ALL_HABITS)).toBe("faster");
  });
});
