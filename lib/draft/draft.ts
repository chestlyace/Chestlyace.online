import { count, gt } from "drizzle-orm";
import { communityDraftRuns } from "@/db/schema";
import {
  bedrockModel,
  draftModel,
  type AskModel,
  type ModelAnswer,
} from "@/lib/bedrock";
import type { Database } from "@/lib/db";
import { answerSchema, draftFrom, wantsStory, type Draft } from "./answer";
import { copyAddress, loadPicture, type LoadPicture } from "./pictures";
import { SYSTEM_PROMPT, draftParts } from "./prompt";
import type { DraftPicture, DraftRequest } from "./request";

// One press of "Draft with AI" or "Draft again" (docs/content-schema.md §5b, D101): checks
// it is set up and under the daily limit, fetches the small copies, asks Claude on Bedrock
// once, holds the answer to the rules and logs the press without its words or pictures.
// Nothing is written to the event: the editor puts the answer in its form.

type Env = Record<string, string | undefined>;

export type DraftResult =
  | { ok: true; draft: Draft }
  | { ok: false; reason: "not-configured" | "invalid" | "declined" | "failed" }
  | { ok: false; reason: "limit"; limit: number };

export type DraftDeps = {
  env: Env;
  /** The model; left out, it is Claude on Bedrock when `BEDROCK_REGION` is set. */
  model?: AskModel | null;
  load?: LoadPicture;
  now?: () => Date;
  /** Stops the work when the owner cancels. */
  signal?: AbortSignal;
};

export const DEFAULT_DRAFT_LIMIT = 20;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Thinking counts too. */
const MAX_TOKENS = 32_000;
/** The copies' long side; the next one is used when the request would be too heavy. */
const SIDES = [900, 700, 500];
/** Of all the pictures together, as they are sent (base64 is a third longer). */
export const MAX_REQUEST_BYTES = 15 * 1024 * 1024;
const AT_ONCE = 8;

export function draftLimit(env: Env): number {
  const value = Number.parseInt(env.COMMUNITY_DRAFT_DAILY_LIMIT ?? "", 10);
  return Number.isFinite(value) && value >= 0 ? value : DEFAULT_DRAFT_LIMIT;
}

/** Drafts in the last 24 hours, whatever their status. */
export async function draftsToday(db: Database, now: Date): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(communityDraftRuns)
    .where(gt(communityDraftRuns.createdAt, new Date(now.getTime() - DAY_MS)));
  return row?.n ?? 0;
}

type Loaded = { picture: DraftPicture; jpeg: Uint8Array };

/** The copies of some pictures, a few at a time; those that can't be read are left out. */
async function loadAll(
  jobs: readonly { picture: DraftPicture; address: string }[],
  load: LoadPicture,
  signal?: AbortSignal,
): Promise<Loaded[]> {
  const found: (Loaded | null)[] = [];
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const at = next++;
      const { picture, address } = jobs[at];
      const jpeg = await load(address, signal);
      found[at] = jpeg && { picture, jpeg };
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  return found.filter((one) => one !== null);
}

const weight = (loaded: readonly Loaded[]) =>
  loaded.reduce((sum, { jpeg }) => sum + Math.ceil(jpeg.length / 3) * 4, 0);

export async function draft(
  db: Database,
  request: DraftRequest,
  deps: DraftDeps,
): Promise<DraftResult> {
  const { env, signal, load = loadPicture } = deps;
  const model = draftModel(env);
  const ask = deps.model === undefined ? bedrockModel(env, model) : deps.model;
  if (!ask) return { ok: false, reason: "not-configured" };

  const pictures =
    request.only === undefined
      ? request.pictures
      : request.pictures.filter(({ id }) => id === request.only);
  // Any address but this site's own is refused before anything is fetched.
  const jobsAt = (side: number) =>
    pictures.flatMap((picture) => {
      const address = copyAddress(picture.url, env.CLOUDINARY_CLOUD_NAME, side);
      return address ? [{ picture, address }] : [];
    });
  if (jobsAt(SIDES[0]).length === 0) return { ok: false, reason: "invalid" };

  const now = deps.now?.() ?? new Date();
  const limit = draftLimit(env);
  if ((await draftsToday(db, now)) >= limit)
    return { ok: false, reason: "limit", limit };

  let loaded: Loaded[] = [];
  try {
    for (const side of SIDES) {
      loaded = await loadAll(jobsAt(side), load, signal);
      if (weight(loaded) <= MAX_REQUEST_BYTES) break;
    }
    signal?.throwIfAborted();
  } catch {
    // Cancelled before the model was asked: nothing was spent.
    return { ok: false, reason: "failed" };
  }
  if (loaded.length === 0 || weight(loaded) > MAX_REQUEST_BYTES)
    return { ok: false, reason: "failed" };

  let answer: ModelAnswer | null = null;
  let made: Draft | null = null;
  try {
    answer = await ask({
      system: SYSTEM_PROMPT,
      user: draftParts(request, loaded),
      schema: answerSchema(wantsStory(request)),
      maxTokens: MAX_TOKENS,
      signal,
    });
    if (answer.stop === "done")
      made = draftFrom(
        request,
        JSON.parse(answer.text),
        new Set(loaded.map(({ picture }) => picture.id)),
      );
  } catch (error) {
    // A message about unreadable JSON quotes the answer, which is never logged.
    const { name, message } = error as Error;
    console.error(
      `Drafting failed: ${name}${error instanceof SyntaxError ? "" : `: ${message}`}`,
    );
  }

  // A press the owner cancelled is logged as failed too: it may have cost tokens.
  const status = made
    ? "ok"
    : answer?.stop === "declined"
      ? "declined"
      : answer?.stop === "too-long"
        ? "too_long"
        : "failed";
  await db.insert(communityDraftRuns).values({
    eventId: request.eventId ?? null,
    kind: request.only === undefined ? "event" : "picture",
    pictures: loaded.length,
    facesCalls: pictures.filter(({ note }) => note).length,
    model,
    inputTokens: answer?.inputTokens ?? 0,
    outputTokens: answer?.outputTokens ?? 0,
    status,
    createdAt: now,
  });

  if (made) return { ok: true, draft: made };
  return { ok: false, reason: status === "declined" ? "declined" : "failed" };
}
