import { count, gt } from "drizzle-orm";
import { z } from "zod";
import { translationRuns } from "@/db/schema";
import {
  bedrockModel,
  bedrockRegion,
  translationModel,
  type AskModel,
  type ModelAnswer,
} from "@/lib/bedrock";
import type { Database } from "@/lib/db";
import {
  SYSTEM_PROMPT,
  articleRequest,
  entriesRequest,
  entriesSchema,
} from "./prompt";
import {
  answerOf,
  workOf,
  type TranslateRequest,
  type Translated,
} from "./request";
import { translationProblems } from "./structure";

// One press of a Translate button (docs/i18n.md §14, D97): checks it is set up and
// under the daily limit, asks Claude on Bedrock for the French, checks a post's text
// kept its structure, and logs the press without its text (content-schema.md §3b).
// Nothing is saved to the entry: the editor puts the answer in its form.

type Env = Record<string, string | undefined>;

export type TranslateResult =
  | ({ ok: true } & Translated)
  | { ok: false; reason: "not-configured" | "invalid" }
  | { ok: false; reason: "limit"; limit: number }
  | { ok: false; reason: "too-long" | "declined" | "structure" | "failed" };

export type TranslateDeps = {
  env: Env;
  /** The model; left out, it is Claude on Bedrock when `BEDROCK_REGION` is set. */
  model?: AskModel | null;
  now?: () => Date;
  /** Stops the model's work when the owner cancels. */
  signal?: AbortSignal;
};

export const DEFAULT_TRANSLATION_LIMIT = 50;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The most output a request may take. A post's French is long; thinking counts too. */
const ENTRIES_MAX_TOKENS = 32_000;
const ARTICLE_MAX_TOKENS = 64_000;

export function translationLimit(env: Env): number {
  const value = Number.parseInt(env.TRANSLATION_DAILY_LIMIT ?? "", 10);
  return Number.isFinite(value) && value >= 0
    ? value
    : DEFAULT_TRANSLATION_LIMIT;
}

/** Whether translation can run: a Bedrock region is set. */
export const translationConfigured = (env: Env) => bedrockRegion(env) !== null;

/** Presses in the last 24 hours, whatever their status. */
export async function translationsToday(
  db: Database,
  now: Date,
): Promise<number> {
  const [row] = await db
    .select({ n: count() })
    .from(translationRuns)
    .where(gt(translationRuns.createdAt, new Date(now.getTime() - DAY_MS)));
  return row?.n ?? 0;
}

type Status = "ok" | "declined" | "too_long" | "structure" | "failed";
type Part<T> = { status: Status; value?: T };

const statusOf = (answer: ModelAnswer): Status =>
  answer.stop === "declined"
    ? "declined"
    : answer.stop === "too-long"
      ? "too_long"
      : "ok";

/** The model sometimes hands a post back inside the tags it came in. */
const unwrap = (text: string) =>
  text
    .trim()
    .replace(/^<post>\s*\n?/, "")
    .replace(/\n?\s*<\/post>$/, "");

export async function translate(
  db: Database,
  request: TranslateRequest,
  deps: TranslateDeps,
): Promise<TranslateResult> {
  const ask = deps.model === undefined ? bedrockModel(deps.env) : deps.model;
  if (!ask) return { ok: false, reason: "not-configured" };

  const work = workOf(request);
  if (work.entries.length === 0 && !work.article)
    return { ok: false, reason: "invalid" };

  const now = deps.now?.() ?? new Date();
  const limit = translationLimit(deps.env);
  if ((await translationsToday(db, now)) >= limit)
    return { ok: false, reason: "limit", limit };

  const spent = { input: 0, output: 0 };
  const send = async (user: string, schema?: Record<string, unknown>) => {
    const answer = await ask({
      system: SYSTEM_PROMPT,
      user,
      schema,
      maxTokens: schema ? ENTRIES_MAX_TOKENS : ARTICLE_MAX_TOKENS,
      signal: deps.signal,
    });
    spent.input += answer.inputTokens;
    spent.output += answer.outputTokens;
    return answer;
  };

  // The short lines: JSON in, the same keys out.
  const entries = async (): Promise<Part<Record<string, string>>> => {
    if (work.entries.length === 0) return { status: "ok", value: {} };
    const answer = await send(
      entriesRequest(request.resource, work.entries, work.context),
      entriesSchema(work.entries),
    );
    const status = statusOf(answer);
    if (status !== "ok") return { status };
    const shape = z
      .object(
        Object.fromEntries(
          work.entries.map((entry) => [entry.key, z.string().trim().min(1)]),
        ),
      )
      .strict();
    const read = shape.safeParse(JSON.parse(answer.text));
    return read.success
      ? { status: "ok", value: read.data }
      : { status: "failed" };
  };

  // A post's text: markdown in, markdown out, then the checks; one more try if it
  // changed the post's structure.
  const article = async (): Promise<Part<string | null>> => {
    if (!work.article) return { status: "ok", value: null };
    const english = work.article.english;
    let problems: string[] = [];
    for (let attempt = 0; attempt < 2; attempt++) {
      const answer = await send(
        articleRequest(english, work.context, problems),
      );
      const status = statusOf(answer);
      if (status !== "ok") return { status };
      const french = unwrap(answer.text);
      if (!french) return { status: "failed" };
      problems = translationProblems(english, french);
      if (problems.length === 0) return { status: "ok", value: french };
    }
    return { status: "structure" };
  };

  // Both go together. A press is all or nothing: one part failing fails it.
  const settled = await Promise.allSettled([entries(), article()]);
  for (const part of settled)
    if (part.status === "rejected")
      console.error("Translation failed:", part.reason);
  const statuses = settled.map((part) =>
    part.status === "fulfilled" ? part.value.status : "failed",
  );
  // A press the owner cancelled is logged as failed too: it may have cost tokens.
  const status: Status =
    (["declined", "too_long", "structure", "failed"] as const).find((bad) =>
      statuses.includes(bad),
    ) ?? "ok";

  await db.insert(translationRuns).values({
    resource: request.resource,
    targetId: request.id,
    fields: work.asked,
    model: translationModel(deps.env),
    inputTokens: spent.input,
    outputTokens: spent.output,
    status,
    createdAt: now,
  });

  if (status !== "ok")
    return {
      ok: false,
      reason: status === "too_long" ? "too-long" : status,
    };
  const [lines, text] = settled as [
    PromiseFulfilledResult<Part<Record<string, string>>>,
    PromiseFulfilledResult<Part<string | null>>,
  ];
  return {
    ok: true,
    ...answerOf(request, lines.value.value ?? {}, text.value.value ?? null),
  };
}
