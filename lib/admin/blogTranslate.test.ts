import { describe, expect, it } from "vitest";
import { EMPTY_DETAILS, EMPTY_FRENCH, type FrenchPost } from "./blogForm";
import {
  applyFrench,
  canTranslateAgain,
  englishOf,
  fieldsToFill,
  nothingToTranslate,
  translateBody,
} from "./blogTranslate";
import { readTranslateRequest } from "@/lib/translate/request";

// The blog editor's side of the Translate button (design.md §13.75).

const english = englishOf(
  {
    ...EMPTY_DETAILS,
    title: "Two accounts",
    description: "One tool, two logins.",
    coverAlt: "",
    series: "Tools",
  },
  "## Hello",
);
const french: FrenchPost = {
  ...EMPTY_FRENCH,
  series: "Outils",
  published: false,
};

describe("the fields Translate from English fills", () => {
  it("are those with English and no French", () => {
    // The cover has no description in English; the series already has its French.
    expect(fieldsToFill(english, french)).toEqual([
      "title",
      "description",
      "content",
    ]);
    expect(fieldsToFill(english, { ...french, title: "  " })).toContain(
      "title",
    );
    expect(nothingToTranslate(english, french)).toBeNull();
  });

  it("says why there is nothing to translate", () => {
    const done: FrenchPost = {
      ...french,
      title: "Deux comptes",
      description: "Un outil, deux connexions.",
      content: "## Bonjour",
    };
    expect(fieldsToFill(english, done)).toEqual([]);
    expect(nothingToTranslate(english, done)).toBe("filled");
    expect(
      nothingToTranslate(englishOf(EMPTY_DETAILS, " "), EMPTY_FRENCH),
    ).toBe("no-english");
  });

  it("offer Translate again once they have French, and English to redo it from", () => {
    expect(canTranslateAgain(english, french, "series")).toBe(true);
    expect(canTranslateAgain(english, french, "title")).toBe(false);
    expect(
      canTranslateAgain(
        english,
        { ...french, coverAlt: "Une image" },
        "coverAlt",
      ),
    ).toBe(false);
  });
});

describe("translateBody", () => {
  it("sends only the fields asked for, with the other French as context", () => {
    const body = translateBody(7, english, french, ["title", "content"]);
    expect(body).toEqual({
      resource: "blog-posts",
      id: 7,
      fields: { title: "Two accounts", content: "## Hello" },
      context: { series: "Outils" },
    });
    // It is a request the route accepts.
    expect(readTranslateRequest(body)).not.toBeNull();
  });

  it("leaves out the id of an unsaved post, the context when there is none, and a post's own French", () => {
    const body = translateBody(
      undefined,
      english,
      { ...EMPTY_FRENCH, content: "## Bonjour", series: "Outils" },
      ["series"],
    );
    expect(body).toEqual({
      resource: "blog-posts",
      fields: { series: "Tools" },
    });
    expect(readTranslateRequest(body)).not.toBeNull();
  });
});

describe("applyFrench", () => {
  it("fills the fields asked for and remembers what they held", () => {
    const { next, filled, before } = applyFrench(
      french,
      { title: "Deux comptes", content: "## Bonjour", series: "Autre" },
      ["title", "content"],
    );
    expect(next).toEqual({
      ...french,
      title: "Deux comptes",
      content: "## Bonjour",
    });
    expect(filled).toEqual(["title", "content"]);
    expect(before).toEqual({ title: "", content: "" });
    // The series was not asked for: it keeps the owner's French.
    expect(next.series).toBe("Outils");
  });

  it("never turns on Publish the French version, and skips what did not come back", () => {
    const { next, filled, before } = applyFrench(
      french,
      { title: "", description: 3, published: true },
      ["title", "description"],
    );
    expect(next).toEqual(french);
    expect(next.published).toBe(false);
    expect(filled).toEqual([]);
    expect(before).toEqual({});
  });

  it("remembers the French a Translate again replaced", () => {
    const { next, before } = applyFrench(french, { series: "Outillage" }, [
      "series",
    ]);
    expect(next.series).toBe("Outillage");
    expect(before).toEqual({ series: "Outils" });
  });
});
