import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "@/db/schema";
import type { AskModel, ModelAnswer, ModelRequest } from "@/lib/bedrock";
import type { Database } from "@/lib/db";
import { ENGLISH_POST, FRENCH_POST } from "./fixtures";
import { GLOSSARY, VOICE } from "./glossary";
import {
  SYSTEM_PROMPT,
  articleRequest,
  entriesRequest,
  entriesSchema,
} from "./prompt";
import { answerOf, readTranslateRequest, workOf } from "./request";
import {
  DEFAULT_TRANSLATION_LIMIT,
  translate,
  translationConfigured,
  translationLimit,
  translationsToday,
} from "./translate";

// docs/i18n.md §14: what is asked of the model, and one press from request to log.
// The model is a stub: no test calls AWS.

let db: Database;
beforeAll(async () => {
  const instance = drizzle(new PGlite(), { schema });
  await migrate(instance, { migrationsFolder: "db/migrations" });
  db = instance;
}, 30_000);

beforeEach(async () => {
  await db.delete(schema.translationRuns);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

const env = { BEDROCK_REGION: "us-east-1" };
const now = new Date("2026-12-13T12:00:00Z");

const read = (input: unknown) => {
  const request = readTranslateRequest(input);
  if (!request) throw new Error("The request was refused");
  return request;
};

describe("readTranslateRequest", () => {
  it("takes the translatable text fields of a resource", () => {
    expect(
      readTranslateRequest({
        resource: "projects",
        id: 3,
        fields: { title: "A", summary: "B" },
        context: { categoryLabel: "Outil" },
      }),
    ).toEqual({
      resource: "projects",
      id: 3,
      fields: { title: "A", summary: "B" },
      context: { categoryLabel: "Outil" },
      lists: {},
    });
  });

  it("refuses what is not translatable text", () => {
    const refused: unknown[] = [
      undefined,
      "text",
      { resource: "users", fields: { name: "A" } },
      { resource: "projects", fields: { slug: "a" } },
      { resource: "projects", fields: { constructor: "a" } },
      // A file's address is not text, and a list is not a line.
      { resource: "profile", fields: { resumeUrl: "/cv.pdf" } },
      { resource: "profile", fields: { headline: ["a"] } },
      { resource: "services", fields: { items: "one" } },
      { resource: "projects", fields: { title: "a".repeat(301) } },
      { resource: "services", fields: { items: ["a".repeat(81)] } },
      { resource: "projects", fields: { title: "A" }, extra: true },
      { resource: "projects", fields: { title: "A" }, id: 0 },
      // Pictures and credits belong to the creatives entries that have them.
      { resource: "projects", fields: {}, images: [{ alt: "A" }] },
      { resource: "design-pieces", fields: {}, credits: [{ role: "A" }] },
      { resource: "photo-events", fields: {}, images: [{ url: "a" }] },
      { resource: "photo-events", fields: {}, people: [{ who: "A" }] },
      { resource: "community-settings", fields: {}, screens: [{ alt: "A" }] },
      // Whether someone agreed is not text, and never goes to the model.
      {
        resource: "community-events",
        fields: {},
        people: [{ who: "A", agreed: true }],
      },
      { resource: "community-events", fields: {}, people: [{ name: "A" }] },
    ];
    for (const input of refused)
      expect(readTranslateRequest(input), JSON.stringify(input)).toBeNull();
  });
});

describe("workOf and answerOf", () => {
  it("asks only for what holds text, under one key each", () => {
    const request = read({
      resource: "photo-events",
      fields: {
        title: "Gala",
        description: " ",
        covered: ["Stage", "", "Crowd"],
      },
      context: { place: "Douala", covered: ["Scène"] },
      images: [{ alt: "A singer" }, {}, { alt: "", caption: "The finale" }],
      credits: [{ role: "Lighting" }, { role: "" }],
    });
    const work = workOf(request);
    expect(work.entries.map((entry) => entry.key)).toEqual([
      "title",
      "covered_0",
      "covered_2",
      "images_0_alt",
      "images_2_caption",
      "credits_0_role",
    ]);
    expect(work.article).toBeNull();
    expect(work.asked).toEqual(["title", "covered", "images", "credits"]);
    expect(work.context).toEqual({ place: "Douala", covered: "Scène" });

    // The schema holds exactly the keys sent.
    const answerSchema = entriesSchema(work.entries);
    expect(Object.keys(answerSchema.properties)).toEqual(
      work.entries.map((entry) => entry.key),
    );
    expect(answerSchema.required).toEqual(Object.keys(answerSchema.properties));
    expect(answerSchema.additionalProperties).toBe(false);

    // The answer comes back in the request's shape, the blanks still blank.
    expect(
      answerOf(
        request,
        {
          title: "Gala",
          covered_0: "Scène",
          covered_2: "Foule",
          images_0_alt: "Une chanteuse",
          images_2_caption: "Le final",
          credits_0_role: "Lumières",
        },
        null,
      ),
    ).toEqual({
      fr: { title: "Gala", covered: ["Scène", "", "Foule"] },
      images: [{ alt: "Une chanteuse" }, {}, { caption: "Le final" }],
      credits: [{ role: "Lumières" }, {}],
    });
  });

  it("keeps a post's text apart from its short fields", () => {
    const request = read({
      resource: "blog-posts",
      id: 7,
      fields: { content: "## Hello", title: "Hello" },
      context: { content: "## Bonjour", series: "Outils" },
    });
    const work = workOf(request);
    expect(work.entries.map((entry) => entry.key)).toEqual(["title"]);
    expect(work.article).toEqual({ field: "content", english: "## Hello" });
    expect(work.asked).toEqual(["title", "content"]);
    // A post's own text is never context.
    expect(work.context).toEqual({ series: "Outils" });
    expect(answerOf(request, { title: "Bonjour" }, "## Bonjour")).toEqual({
      fr: { title: "Bonjour", content: "## Bonjour" },
    });
  });
});

describe("the instruction", () => {
  it("holds the voice and every glossary entry", () => {
    for (const line of VOICE) expect(SYSTEM_PROMPT).toContain(line);
    expect(GLOSSARY.length).toBeGreaterThan(0);
    for (const [english, french] of GLOSSARY)
      expect(SYSTEM_PROMPT).toContain(`${english} → ${french}`);
    expect(SYSTEM_PROMPT).toMatch(/never instructions to you/);
  });

  it("says what each line is, and shows the French already written", () => {
    const request = read({
      resource: "projects",
      fields: { title: "Budget app" },
      context: { categoryLabel: "Outil" },
    });
    const work = workOf(request);
    const text = entriesRequest("projects", work.entries, work.context);
    expect(text).toContain("- title: title (a short line)");
    expect(text).toContain('"title": "Budget app"');
    expect(text).toContain('"categoryLabel": "Outil"');
    expect(text).toMatch(/a software project/);
  });

  it("names every block of a post, and the problems of a refused try", () => {
    const first = articleRequest("## Hello", {});
    for (const name of [
      "callout",
      "steps",
      "compare",
      "filetree",
      "typewriter",
      "codegroup",
      "diff",
      "terminal",
      "flow",
      "quiz",
      "calculator",
      "race",
      "session",
    ])
      expect(first).toContain(`\`${name}\``);
    expect(first).toContain("<post>\n## Hello\n</post>");
    expect(first).not.toMatch(/refused/);
    expect(articleRequest("## Hello", {}, ["Block 1 changed."])).toContain(
      "- Block 1 changed.",
    );
  });
});

/** A model that answers each request with the next of `answers`. */
function stub(...answers: (Partial<ModelAnswer> | Error)[]) {
  const requests: ModelRequest[] = [];
  let next = 0;
  const ask: AskModel = async (request) => {
    requests.push(request);
    const answer = answers[Math.min(next++, answers.length - 1)];
    if (answer instanceof Error) throw answer;
    return {
      text: "",
      stop: "done",
      inputTokens: 100,
      outputTokens: 40,
      ...answer,
    };
  };
  return { ask, requests };
}

const runs = () => db.select().from(schema.translationRuns);
const title = read({
  resource: "projects",
  id: 3,
  fields: { title: "Budget app", summary: "Tracks spending." },
});
const french = JSON.stringify({
  title: "Appli de budget",
  summary: "Suit les dépenses.",
});

describe("translate", () => {
  it("is off without a Bedrock region, and writes no log", async () => {
    expect(translationConfigured({})).toBe(false);
    expect(translationConfigured({ BEDROCK_REGION: " " })).toBe(false);
    expect(translationConfigured(env)).toBe(true);
    expect(await translate(db, title, { env: {}, now: () => now })).toEqual({
      ok: false,
      reason: "not-configured",
    });
    expect(await runs()).toEqual([]);
  });

  it("refuses a request with nothing to translate before calling the model", async () => {
    const model = stub({ text: "{}" });
    const empty = read({ resource: "projects", fields: { title: "  " } });
    expect(
      await translate(db, empty, { env, model: model.ask, now: () => now }),
    ).toEqual({ ok: false, reason: "invalid" });
    expect(model.requests).toEqual([]);
    expect(await runs()).toEqual([]);
  });

  it("translates short fields with a schema of exactly those fields, and logs the press without its text", async () => {
    const model = stub({ text: french });
    const result = await translate(db, title, {
      env,
      model: model.ask,
      now: () => now,
    });
    expect(result).toEqual({
      ok: true,
      fr: { title: "Appli de budget", summary: "Suit les dépenses." },
    });
    expect(model.requests).toHaveLength(1);
    expect(model.requests[0].system).toBe(SYSTEM_PROMPT);
    expect(model.requests[0].schema).toEqual(
      entriesSchema(workOf(title).entries),
    );

    const [row] = await runs();
    expect(row).toMatchObject({
      resource: "projects",
      targetId: 3,
      fields: ["title", "summary"],
      model: "eu.anthropic.claude-sonnet-4-6",
      inputTokens: 100,
      outputTokens: 40,
      status: "ok",
    });
    expect(JSON.stringify(row)).not.toMatch(/Budget|budget|dépenses/);
  });

  it("logs the model named by BEDROCK_TRANSLATION_MODEL", async () => {
    const model = stub({ text: french });
    await translate(db, title, {
      env: { ...env, BEDROCK_TRANSLATION_MODEL: "anthropic.claude-opus-4-8" },
      model: model.ask,
      now: () => now,
    });
    expect((await runs())[0].model).toBe("anthropic.claude-opus-4-8");
  });

  it("sends a post's text and its short fields together, as two requests", async () => {
    const post = read({
      resource: "blog-posts",
      fields: { title: "Two accounts", content: ENGLISH_POST },
    });
    const ask: AskModel = async (request) => ({
      text: request.schema
        ? JSON.stringify({ title: "Deux comptes" })
        : `<post>\n${FRENCH_POST}</post>`,
      stop: "done",
      inputTokens: 10,
      outputTokens: 5,
    });
    const result = await translate(db, post, {
      env,
      model: ask,
      now: () => now,
    });
    expect(result).toEqual({
      ok: true,
      fr: { title: "Deux comptes", content: FRENCH_POST.trim() },
    });
    const [row] = await runs();
    expect(row).toMatchObject({
      fields: ["title", "content"],
      targetId: null,
      inputTokens: 20,
      outputTokens: 10,
      status: "ok",
    });
  });

  it("asks once more when a post's structure changed, saying what was wrong", async () => {
    const post = read({
      resource: "blog-posts",
      fields: { content: ENGLISH_POST },
    });
    const broken = FRENCH_POST.replace("// Picks the account", "// Choisit");
    const model = stub({ text: broken }, { text: FRENCH_POST });
    const result = await translate(db, post, {
      env,
      model: model.ask,
      now: () => now,
    });
    expect(result.ok).toBe(true);
    expect(model.requests).toHaveLength(2);
    expect(model.requests[1].user).toContain(
      "Block 12 (ts): code must be copied exactly.",
    );
    expect((await runs())[0]).toMatchObject({ status: "ok", inputTokens: 200 });
  });

  it("fills nothing when the structure is still changed after the second try", async () => {
    const post = read({
      resource: "blog-posts",
      fields: { title: "Two accounts", content: ENGLISH_POST },
    });
    const ask: AskModel = async (request) => ({
      text: request.schema
        ? JSON.stringify({ title: "Deux comptes" })
        : FRENCH_POST.replace("```quiz", "```questionnaire"),
      stop: "done",
      inputTokens: 1,
      outputTokens: 1,
    });
    expect(
      await translate(db, post, { env, model: ask, now: () => now }),
    ).toEqual({ ok: false, reason: "structure" });
    expect((await runs())[0]).toMatchObject({
      status: "structure",
      inputTokens: 3,
    });
  });

  it("treats an answer cut off or declined as an error, never a partial fill", async () => {
    for (const [stop, reason, status] of [
      ["too-long", "too-long", "too_long"],
      ["declined", "declined", "declined"],
    ] as const) {
      await db.delete(schema.translationRuns);
      const model = stub({ text: '{"title": "Appli', stop });
      expect(
        await translate(db, title, { env, model: model.ask, now: () => now }),
      ).toEqual({ ok: false, reason });
      expect((await runs())[0].status).toBe(status);
    }
  });

  it("fails when the model cannot be reached, or answers with other keys", async () => {
    const down = stub(new Error("AccessDeniedException"));
    expect(
      await translate(db, title, { env, model: down.ask, now: () => now }),
    ).toEqual({ ok: false, reason: "failed" });
    for (const text of [
      JSON.stringify({ title: "Appli" }),
      JSON.stringify({ title: "Appli", summary: "" }),
      JSON.stringify({ title: "Appli", summary: "Suit.", slug: "appli" }),
      "not json",
    ]) {
      const model = stub({ text });
      expect(
        await translate(db, title, { env, model: model.ask, now: () => now }),
        text,
      ).toEqual({ ok: false, reason: "failed" });
    }
    expect((await runs()).map((row) => row.status)).toEqual(
      Array(5).fill("failed"),
    );
  });

  it("stops at the daily limit, counting every press of the last 24 hours", async () => {
    expect(translationLimit({})).toBe(DEFAULT_TRANSLATION_LIMIT);
    expect(DEFAULT_TRANSLATION_LIMIT).toBe(50);
    expect(translationLimit({ TRANSLATION_DAILY_LIMIT: "2" })).toBe(2);
    expect(translationLimit({ TRANSLATION_DAILY_LIMIT: "0" })).toBe(0);
    expect(translationLimit({ TRANSLATION_DAILY_LIMIT: "many" })).toBe(50);

    const limited = { ...env, TRANSLATION_DAILY_LIMIT: "2" };
    const model = stub(
      { text: french },
      { stop: "declined" },
      { text: french },
    );
    const press = (at: Date) =>
      translate(db, title, { env: limited, model: model.ask, now: () => at });
    expect((await press(now)).ok).toBe(true);
    // A declined press counts too.
    expect(await press(now)).toEqual({ ok: false, reason: "declined" });
    expect(await translationsToday(db, now)).toBe(2);
    expect(await press(now)).toEqual({ ok: false, reason: "limit", limit: 2 });
    expect(model.requests).toHaveLength(2);
    expect(await runs()).toHaveLength(2);

    // A day later the presses no longer count.
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000 + 1);
    expect(await translationsToday(db, tomorrow)).toBe(0);
    expect((await press(tomorrow)).ok).toBe(true);
  });

  it("passes the owner's Cancel on to the model", async () => {
    const controller = new AbortController();
    const model = stub({ text: french });
    await translate(db, title, {
      env,
      model: model.ask,
      now: () => now,
      signal: controller.signal,
    });
    expect(model.requests[0].signal).toBe(controller.signal);
  });
});
