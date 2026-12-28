import type { Draft } from "./answer";
import type { Check, Landing } from "./event";
import { MAX_PICTURES, MAX_WORDS, type DraftField } from "./limits";
import type { DraftRequest } from "./request";

// The browser's side of "Draft with AI" (design.md §13.89): the call to
// /api/admin/community/draft, what is set up, and the wording. No React here.

export type DraftAccess = {
  /** Whether the server can find faces, and whether it can draft. */
  faces: boolean;
  drafting: boolean;
  /** The day's limit and what is left of it, once known. */
  limit?: number;
  left?: number;
};

export type DraftProblem = "failed" | "declined" | "limit" | "not-configured";
export type DraftOutcome =
  | { ok: true; draft: Draft }
  | { ok: false; problem: DraftProblem | "cancelled"; limit?: number };

const PROBLEMS: readonly unknown[] = ["declined", "limit", "not-configured"];

/** An answer of the route → what happened. Anything unexpected is "failed". */
export function readDraftOutcome(status: number, body: unknown): DraftOutcome {
  const data = (body ?? {}) as Partial<Draft> & {
    error?: unknown;
    limit?: unknown;
  };
  if (
    status === 200 &&
    Array.isArray(data.pictures) &&
    Array.isArray(data.check)
  )
    return { ok: true, draft: data as Draft };
  const problem = PROBLEMS.includes(data.error)
    ? (data.error as DraftProblem)
    : "failed";
  return {
    ok: false,
    problem,
    ...(typeof data.limit === "number" ? { limit: data.limit } : {}),
  };
}

const ROUTE = "/api/admin/community/draft";

/** One press. Never throws. */
export async function askDraft(
  body: DraftRequest,
  signal: AbortSignal,
  send: typeof fetch = fetch,
): Promise<DraftOutcome> {
  try {
    const response = await send(ROUTE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
    return readDraftOutcome(
      response.status,
      await response.json().catch(() => null),
    );
  } catch {
    return { ok: false, problem: signal.aborted ? "cancelled" : "failed" };
  }
}

/** What is set up and left of the day; null when it can't be asked. */
export async function askAccess(
  send: typeof fetch = fetch,
): Promise<DraftAccess | null> {
  try {
    const response = await send(ROUTE);
    return response.ok ? ((await response.json()) as DraftAccess) : null;
  } catch {
    return null;
  }
}

// ---- the wording ---------------------------------------------------------------------

const counted = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

export const DRAFT_TEXT = {
  title: "Draft with AI",
  helper:
    "Chooses pictures and writes a first version for you to correct. It fills only what is empty, and nothing is saved until you save.",
  button: "Draft with AI",
  busy: "Drafting…",
  faces: (pictures: number) =>
    `Finding faces in ${counted(pictures, "picture")}`,
  writing: "Choosing and writing",
  slow: "Usually one to two minutes. You can go on with the rest.",
  left: (left: number) => `${counted(left, "draft")} left today`,
  ticked: (ticked: number, all: number) => `${ticked} of ${all} ticked`,
  room: (room: number) =>
    `The event has room for ${room === 1 ? "one more" : `${room} more`}.`,
  full: "The event has all the pictures it can hold. The draft only fills the empty words and focus points of those already there.",
  given: (event: string) =>
    event ? `The AI is also given: ${event}.` : "The AI is given only this.",
  asStory: "Use my words as the story",
  asStoryHelper:
    "Your words stay as they are: they are only split into screens, with a phrase or two circled. Off: the AI reads them, but they stay out of the story.",
  hasStory: "The story already has text.",
  again: "Draft again",
  noAgain: "Nothing new was written.",
  againDone: "Written again. Read it, then save.",
  undo: "Undo",
} as const;

/** Why the button can't be pressed; null when it can. */
export function blockedBy({
  access: { drafting, limit = 0, left },
  ticked,
  uploading,
  words,
  canFill,
}: {
  access: DraftAccess;
  ticked: number;
  uploading: boolean;
  words: number;
  canFill: boolean;
}): string | null {
  if (!drafting) return "Drafting isn't set up (no Bedrock access).";
  if (left === 0) return limitText(limit);
  if (uploading) return "Pictures are still uploading.";
  if (ticked > MAX_PICTURES)
    return `Untick ${counted(ticked - MAX_PICTURES, "picture")}. ${MAX_PICTURES} is the most it can read.`;
  if (ticked < 3) return "Choose at least 3 pictures.";
  if (words > MAX_WORDS)
    return `Shorten what you wrote to ${MAX_WORDS} characters.`;
  if (!canFill) return "Nothing is empty in the ticked pictures.";
  return null;
}

const limitText = (limit: number) =>
  `The limit of ${counted(limit, "draft")} a day is used up. Try again later.`;

/** The line of a press that filled nothing. */
export function draftProblem(problem: DraftProblem, limit = 0): string {
  if (problem === "declined")
    return "The model declined to write about these pictures.";
  if (problem === "limit") return limitText(limit);
  if (problem === "not-configured")
    return "Drafting isn't set up (no Bedrock access).";
  return "Couldn't draft.";
}

/** "15 pictures chosen and written, 2 of yours filled in. Read them, then save." */
export function landedText({ added, fill, story }: Landing): string {
  const parts: string[] = [];
  if (added.length > 0)
    parts.push(`${counted(added.length, "picture")} chosen and written`);
  if (fill.size > 0)
    parts.push(
      added.length > 0
        ? `${fill.size} of yours filled in`
        : `${counted(fill.size, "picture")} filled in`,
    );
  if (story) parts.push(parts.length > 0 ? "the story too" : "The story is in");
  return parts.length === 0
    ? "Nothing was filled."
    : `${parts.join(", ")}. Read ${landedIn(added.length + fill.size)}, then save.`;
}

const landedIn = (pictures: number) => (pictures > 1 ? "them" : "it");

const FIELD_WORDS: Record<DraftField, string> = {
  alt: "description",
  heading: "heading",
  line: "line",
  tag: "tag",
};

/** One line of "Please check", after the picture's name when it has one. */
export function checkText(
  { why, field, text }: Pick<Check, "why" | "field" | "text">,
  again = false,
): string {
  const left = field
    ? again
      ? `I left the ${FIELD_WORDS[field]} as it was.`
      : `I left the ${FIELD_WORDS[field]} empty.`
    : "";
  const said = text ? `“${text}”` : "";
  switch (why) {
    case "child":
      return "someone in it may be under 18. Make sure you may show it.";
    case "child-close":
      return "a child may be in close-up, so I left it out.";
    case "fact":
      return `${left} It said ${said}, which is not in what you wrote.`;
    case "long":
      return `${left} It was too long: ${said}.`;
    case "unread":
      return "I couldn't read it.";
    case "story":
      return "I had changed a word of your story, so it is as you typed it. Split it into screens yourself.";
    case "no-faces":
      return "Faces couldn't be found, so the focus points stay at the centre.";
    case "faces-off":
      return "Finding faces isn't set up, so the focus points stay at the centre.";
    default:
      return text
        ? `I wasn't sure. ${text}${/[.!?]$/.test(text) ? "" : "."}`
        : "I wasn't sure about it.";
  }
}
