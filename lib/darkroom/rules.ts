import { randomInt } from "node:crypto";

// What a message and an answer may be (docs/content-schema.md §5c). Server only; the
// limits the browser needs are in limits.ts.

import { DARKROOM_LIMITS } from "./limits";

// No letters or digits that look alike, and no vowels, so a code never spells a word.
const ALPHABET = "bcdfghjkmnpqrstvwxz23456789";
const CODE_LENGTH = 7;

/** An answer's public address: random, so it says nothing about how many there are. */
export function newCode(): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++)
    code += ALPHABET[randomInt(ALPHABET.length)];
  return code;
}

export const isCode = (value: string) =>
  new RegExp(`^[${ALPHABET}]{${CODE_LENGTH}}$`).test(value);

// Control characters, and the marks that turn text around or hide it.
const INVISIBLE =
  /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g;

/** Text as it is kept: trimmed, with no invisible characters and at most one empty line. */
export function cleanText(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, " ")
    .replace(INVISIBLE, "")
    .replace(/[ ]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** A sent message, or null when it is empty, too long or not text. */
export function readMessage(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = cleanText(value);
  return text && text.length <= DARKROOM_LIMITS.message ? text : null;
}

const LINK =
  /https?:|www\.|\b[a-z0-9-]+\.(?:com|net|org|info|biz|xyz|shop|site|online|store|club|top|live|link|app|dev|io|co|me|cm|ru|cn|ly|gg|tk)\b/i;

const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/**
 * Why a message waits in Held back, or null. Words match whole, whatever their accents or
 * capitals: "con" holds "Quel con !", not "content".
 */
export function heldReason(
  text: string,
  words: readonly string[],
): "link" | "word" | null {
  if (LINK.test(text)) return "link";
  const said = ` ${fold(text)} `;
  return words.some((word) => {
    const folded = fold(word);
    return folded !== "" && said.includes(` ${folded} `);
  })
    ? "word"
    : null;
}
