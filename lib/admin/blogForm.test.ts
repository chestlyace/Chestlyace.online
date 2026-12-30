import { describe, expect, it } from "vitest";
import {
  EMPTY_DETAILS,
  EMPTY_FRENCH,
  bodyOf,
  canAutosave,
  changesOf,
  detailProblems,
  readingMinutesOf,
  snapshotOf,
  translationsOf,
  type PostSnapshot,
} from "./blogForm";

const row = {
  title: "T",
  slug: "t",
  description: "D",
  content: "C",
  tags: ["a"],
  coverUrl: null,
  coverAlt: null,
  status: "published",
  publishedAt: "2026-10-07T09:30:00Z",
  commentsEnabled: true,
  canonicalUrl: null,
  series: null,
};

describe("the French version in the form", () => {
  const fr = { title: "Titre", content: "Texte", published: true };

  it("reads the French of a row, and an empty one when there is none", () => {
    expect(snapshotOf({ ...row, translations: { fr } }).french).toEqual({
      title: "Titre",
      description: "",
      coverAlt: "",
      series: "",
      content: "Texte",
      published: true,
    });
    expect(snapshotOf(row).french).toEqual(EMPTY_FRENCH);
  });

  it("sends only what was written, and nothing at all for an empty French", () => {
    expect(bodyOf(snapshotOf({ ...row, translations: { fr } }))).toMatchObject({
      translations: { fr },
    });
    expect(bodyOf(snapshotOf(row)).translations).toEqual({});
    expect(translationsOf({ ...EMPTY_FRENCH, published: true })).toEqual({
      fr: { published: true },
    });
  });

  it("counts a change to the French as a change", () => {
    const saved = snapshotOf({ ...row, translations: { fr } });
    const now = { ...saved, french: { ...saved.french, content: "Autre" } };
    expect(Object.keys(changesOf(saved, now))).toEqual(["translations"]);
  });
});

describe("blog form", () => {
  it("reads a row into the editor's shape (empty text for nulls, a date)", () => {
    const snap = snapshotOf(row);
    expect(snap.status).toBe("published");
    expect(snap.details).toMatchObject({
      coverUrl: "",
      series: "",
      publishedAt: "2026-10-07",
    });
  });

  it("turns blanks back into null", () => {
    const body = bodyOf(snapshotOf(row));
    expect(body).toMatchObject({
      coverUrl: null,
      series: null,
      canonicalUrl: null,
      publishedAt: "2026-10-07",
    });
  });

  it("keeps the Share card's template, Field when the row has none (D95)", () => {
    expect(snapshotOf(row).details.cardTemplate).toBe("field");
    const snap = snapshotOf({ ...row, cardTemplate: "light" });
    expect(snap.details.cardTemplate).toBe("light");
    expect(bodyOf(snap)).toMatchObject({ cardTemplate: "light" });
    const now = {
      ...snap,
      details: { ...snap.details, cardTemplate: "pills" as const },
    };
    expect(changesOf(snap, now)).toEqual({ cardTemplate: "pills" });
  });

  it("keeps the Share card as the cover beside the image it covers (D106)", () => {
    expect(snapshotOf(row).details.coverCard).toBe(false);
    const snap = snapshotOf({ ...row, coverUrl: "https://x.test/a.png" });
    const now = { ...snap, details: { ...snap.details, coverCard: true } };
    expect(changesOf(snap, now)).toEqual({ coverCard: true });
    expect(bodyOf(now)).toMatchObject({ coverUrl: "https://x.test/a.png" });
  });

  it("works out the reading time as the blog does", () => {
    expect(readingMinutesOf("")).toBe(1);
    expect(readingMinutesOf("word ".repeat(200))).toBe(1);
    expect(readingMinutesOf("word ".repeat(201))).toBe(2);
  });

  it("sends only what changed", () => {
    const saved = snapshotOf(row);
    const now: PostSnapshot = {
      ...saved,
      content: "C2",
      details: { ...saved.details, tags: ["a", "b"] },
    };
    expect(changesOf(saved, now)).toEqual({ content: "C2", tags: ["a", "b"] });
    expect(changesOf(saved, saved)).toEqual({});
  });

  it("knows what is missing to publish and when a draft can autosave", () => {
    expect(detailProblems(EMPTY_DETAILS).map((p) => p.field)).toEqual([
      "title",
      "description",
    ]);
    expect(
      detailProblems({ ...EMPTY_DETAILS, title: "a", description: "b" }),
    ).toEqual([]);
    expect(canAutosave({ ...EMPTY_DETAILS, title: "A", slug: "a" })).toBe(true);
    expect(canAutosave({ ...EMPTY_DETAILS, title: "A", slug: "A b" })).toBe(
      false,
    );
    expect(canAutosave({ ...EMPTY_DETAILS, slug: "a" })).toBe(false);
  });
});
