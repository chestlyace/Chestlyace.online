import type { Translated } from "./request";

// The browser's side of the Translate button (design.md §13.75): one call to
// POST /api/admin/translate, its answer read into what the button shows, and the
// button's wording. No React here, so every editor uses the same lines.

export type TranslateBody = {
  resource: string;
  id?: number;
  /** The English to translate. */
  fields: Record<string, string | string[]>;
  /** French already written, for consistent terms. */
  context?: Record<string, string | string[]>;
  images?: { alt?: string; caption?: string }[];
  credits?: { role?: string }[];
};

/** Why a press filled nothing. */
export type TranslateProblem =
  "failed" | "structure" | "too-long" | "declined" | "limit" | "not-configured";

export type TranslateOutcome =
  | { ok: true; answer: Translated }
  | { ok: false; problem: TranslateProblem; limit?: number }
  /** The owner pressed Cancel. */
  | { ok: false; problem: "cancelled" };

const PROBLEMS: readonly string[] = [
  "structure",
  "too-long",
  "declined",
  "limit",
  "not-configured",
];

/** A response of the route → what happened. Anything unexpected is "failed". */
export function readOutcome(status: number, body: unknown): TranslateOutcome {
  const data = (body && typeof body === "object" ? body : {}) as {
    fr?: unknown;
    images?: Translated["images"];
    credits?: Translated["credits"];
    error?: unknown;
    limit?: unknown;
  };
  if (status === 200 && data.fr && typeof data.fr === "object") {
    const answer: Translated = { fr: data.fr as Translated["fr"] };
    if (Array.isArray(data.images)) answer.images = data.images;
    if (Array.isArray(data.credits)) answer.credits = data.credits;
    return { ok: true, answer };
  }
  const problem =
    typeof data.error === "string" && PROBLEMS.includes(data.error)
      ? (data.error as TranslateProblem)
      : "failed";
  return problem === "limit" && typeof data.limit === "number"
    ? { ok: false, problem, limit: data.limit }
    : { ok: false, problem };
}

/** One press: sends the English, waits for the French. Never throws. */
export async function requestTranslation(
  body: TranslateBody,
  signal: AbortSignal,
  send: typeof fetch = fetch,
): Promise<TranslateOutcome> {
  try {
    const response = await send("/api/admin/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
    return readOutcome(
      response.status,
      await response.json().catch(() => ({})),
    );
  } catch {
    return signal.aborted
      ? { ok: false, problem: "cancelled" }
      : { ok: false, problem: "failed" };
  }
}

/** How many fields an answer filled (a list counts once; so does each picture's line). */
export function filledCount(answer: Translated): number {
  const pictures = (answer.images ?? []).reduce(
    (sum, picture) => sum + (picture.alt ? 1 : 0) + (picture.caption ? 1 : 0),
    0,
  );
  const credits = (answer.credits ?? []).filter((credit) => credit.role).length;
  return Object.keys(answer.fr).length + pictures + credits;
}

const fieldsWord = (count: number) =>
  count === 1 ? "1 field" : `${count} fields`;

/** The wording of design.md §13.75. */
export const TRANSLATE_TEXT = {
  button: "Translate from English",
  busy: "Translating…",
  helper:
    "Fills the empty French fields from the English. Read it before you save.",
  allFilled:
    "Every French field has text. Use Translate again on a field to redo it.",
  noEnglish: "Write the English first.",
  off: "Translation isn't set up (no Bedrock access).",
  mark: "AI draft",
  announceStart: "Translating to French",
  result: (count: number) =>
    `French drafted for ${fieldsWord(count)}. Read it, then save.`,
  announceDone: (count: number) => `French drafted for ${fieldsWord(count)}`,
  limit: (limit: number) =>
    `The limit of ${limit} translations a day is used up. Try again later.`,
  again: (label: string) => `Translate ${label} again`,
} as const;

/** The line shown for a press that filled nothing. */
export function problemText(problem: TranslateProblem, limit = 0): string {
  switch (problem) {
    case "structure":
      return "The translation broke some of the post's blocks, so it wasn't used. Try again, or use Start from the English text and translate by hand.";
    case "too-long":
      return "This text is too long to translate in one go.";
    case "declined":
      return "The model declined to translate this text.";
    case "limit":
      return TRANSLATE_TEXT.limit(limit);
    case "not-configured":
      return TRANSLATE_TEXT.off;
    default:
      return "Couldn't translate. Try again.";
  }
}
