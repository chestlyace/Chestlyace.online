import { describe, expect, it } from "vitest";
import { en } from "@/content/messages/en";
import { fr } from "@/content/messages/fr";
import { DARKROOM_LIMITS } from "./limits";
import { fit, wrap } from "./picture";
import { TONES, toneOf } from "./tone";
import { cleanText, heldReason, isCode, newCode, readMessage } from "./rules";

describe("a message", () => {
  it("is trimmed text of 1 to 300 characters", () => {
    expect(readMessage("  Hey \r\n\r\n\r\n\r\nyou  ")).toBe("Hey\n\nyou");
    expect(readMessage("a".repeat(300))).toHaveLength(300);
    expect(readMessage("a".repeat(301))).toBeNull();
    for (const bad of ["", " \n ", "\u200b\u202e", null, 5, ["a"], undefined])
      expect(readMessage(bad)).toBeNull();
  });

  it("loses the characters that hide or turn text, and keeps emoji and accents", () => {
    expect(cleanText("a\u202eb\u0000c\u200bd\ufeff")).toBe("abcd");
    expect(cleanText("Ça va 😅 👩\u200d👩\u200d👧?")).toBe(
      "Ça va 😅 👩\u200d👩\u200d👧?",
    );
  });
});

describe("holding a message back", () => {
  it.each([
    "look at https://x.test/a",
    "HTTP://X",
    "www.thing",
    "go to win-big.shop now",
    "wa.me/237",
  ])("holds a link: %s", (text) => {
    expect(heldReason(text, [])).toBe("link");
  });

  it.each([
    "Well... me too.",
    "It's 3.50 at most",
    "Tu viens?Oui.",
    "e.g. now",
  ])("leaves ordinary text: %s", (text) =>
    expect(heldReason(text, [])).toBeNull(),
  );

  it("matches the owner's words whole, whatever the accents and capitals", () => {
    expect(heldReason("Quel CON !", ["con"])).toBe("word");
    expect(heldReason("Je suis content", ["con"])).toBeNull();
    expect(heldReason("espèce d'idiot", ["Espece d’idiot"])).toBe("word");
    expect(heldReason("anything", ["", " ", "!"])).toBeNull();
    expect(heldReason("hello", [])).toBeNull();
  });
});

it("makes a random address that only reads as one", () => {
  const codes = new Set(Array.from({ length: 500 }, newCode));
  expect(codes.size).toBe(500);
  for (const code of codes) expect(isCode(code)).toBe(true);
  for (const bad of ["", "og.png", "abcdefg", "bcdfgh", "bcdfghj1", "BCDFGHJ"])
    expect(isCode(bad)).toBe(false);
});

it("gives a print one colour, and uses all of them", () => {
  expect(toneOf("bcdfghj")).toBe(toneOf("bcdfghj"));
  const seen = new Set(Array.from({ length: 200 }, () => toneOf(newCode())));
  expect([...seen].sort()).toEqual([...TONES].sort());
});

describe("the status picture's text", () => {
  // Every character is as wide as half its size.
  const measureAt = (size: number) => (text: string) =>
    ([...text].length * size) / 2;

  it("breaks lines between words, and cuts only a word wider than the box", () => {
    const measure = measureAt(2);
    expect(wrap(measure, "one two three", 7)).toEqual(["one two", "three"]);
    expect(wrap(measure, "a\n\nb", 9)).toEqual(["a", "b"]);
    expect(wrap(measure, "hi abcdefghij", 4)).toEqual([
      "hi",
      "abcd",
      "efgh",
      "ij",
    ]);
    expect(wrap(measure, "😅😅😅", 2)).toEqual(["😅😅", "😅"]);
  });

  it("is as large as its box allows, for the longest message too", () => {
    const box = { width: 660, height: 400 };
    const sizes = { most: 104, least: 40, leading: 1 };
    expect(fit(measureAt, "Hi", box, sizes).size).toBe(104);
    const longest = fit(measureAt, "word ".repeat(60).trim(), box, {
      ...sizes,
      least: 20,
    });
    expect(longest.height).toBeLessThanOrEqual(400);
    expect(fit(measureAt, "a".repeat(300), box, sizes).size).toBe(40);
  });
});

it("fits its built-in lines in the owner's own limit", () => {
  for (const words of [en.darkroom, fr.darkroom])
    expect(words.line.length).toBeLessThanOrEqual(DARKROOM_LIMITS.line);
});
