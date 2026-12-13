import { describe, expect, it, vi } from "vitest";
import {
  TRANSLATE_TEXT,
  filledCount,
  problemText,
  readOutcome,
  requestTranslation,
} from "./client";

// The browser's side of the Translate button (design.md §13.75).

describe("readOutcome", () => {
  it("reads the French of a press", () => {
    expect(readOutcome(200, { fr: { title: "Bonjour" } })).toEqual({
      ok: true,
      answer: { fr: { title: "Bonjour" } },
    });
    expect(
      readOutcome(200, {
        fr: {},
        images: [{ alt: "Une scène" }],
        credits: [{ role: "Lumières" }],
      }),
    ).toEqual({
      ok: true,
      answer: {
        fr: {},
        images: [{ alt: "Une scène" }],
        credits: [{ role: "Lumières" }],
      },
    });
  });

  it("reads each way a press can fill nothing", () => {
    for (const problem of ["structure", "too-long", "declined"] as const)
      expect(readOutcome(422, { error: problem })).toEqual({
        ok: false,
        problem,
      });
    expect(readOutcome(429, { error: "limit", limit: 50 })).toEqual({
      ok: false,
      problem: "limit",
      limit: 50,
    });
    expect(readOutcome(503, { error: "not-configured" })).toEqual({
      ok: false,
      problem: "not-configured",
    });
    // Anything else is a failure to try again: the model, the session, the network.
    for (const [status, body] of [
      [502, { error: "failed" }],
      [422, { error: "invalid" }],
      [401, { error: "unauthorized" }],
      [500, undefined],
      [200, {}],
    ] as const)
      expect(readOutcome(status, body)).toEqual({
        ok: false,
        problem: "failed",
      });
  });
});

describe("requestTranslation", () => {
  const body = { resource: "blog-posts", fields: { title: "Hello" } };

  it("posts the English and returns the French", async () => {
    const send = vi.fn(async () => Response.json({ fr: { title: "Bonjour" } }));
    const outcome = await requestTranslation(
      body,
      new AbortController().signal,
      send as unknown as typeof fetch,
    );
    expect(outcome).toEqual({ ok: true, answer: { fr: { title: "Bonjour" } } });
    const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/admin/translate");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual(body);
  });

  it("tells a Cancel from a failure", async () => {
    const controller = new AbortController();
    const send = vi.fn(async () => {
      controller.abort();
      throw new DOMException("Aborted", "AbortError");
    });
    expect(
      await requestTranslation(
        body,
        controller.signal,
        send as unknown as typeof fetch,
      ),
    ).toEqual({ ok: false, problem: "cancelled" });

    const offline = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(
      await requestTranslation(
        body,
        new AbortController().signal,
        offline as unknown as typeof fetch,
      ),
    ).toEqual({ ok: false, problem: "failed" });
  });

  it("fails on an answer that is not JSON", async () => {
    const send = vi.fn(async () => new Response("<html>", { status: 504 }));
    expect(
      await requestTranslation(
        body,
        new AbortController().signal,
        send as unknown as typeof fetch,
      ),
    ).toEqual({ ok: false, problem: "failed" });
  });
});

describe("the wording", () => {
  it("counts the fields a press filled", () => {
    expect(filledCount({ fr: { title: "A", items: ["a", "b"] } })).toBe(2);
    expect(
      filledCount({
        fr: { title: "A" },
        images: [{ alt: "a", caption: "b" }, {}, { alt: "c" }],
        credits: [{ role: "r" }, {}],
      }),
    ).toBe(5);
  });

  it("is the wording of the spec", () => {
    expect(TRANSLATE_TEXT.result(6)).toBe(
      "French drafted for 6 fields. Read it, then save.",
    );
    expect(TRANSLATE_TEXT.result(1)).toBe(
      "French drafted for 1 field. Read it, then save.",
    );
    expect(TRANSLATE_TEXT.announceDone(6)).toBe("French drafted for 6 fields");
    expect(TRANSLATE_TEXT.again("Title (French)")).toBe(
      "Translate Title (French) again",
    );
    expect(problemText("limit", 50)).toBe(
      "The limit of 50 translations a day is used up. Try again later.",
    );
    expect(problemText("failed")).toBe("Couldn't translate. Try again.");
    expect(problemText("too-long")).toBe(
      "This text is too long to translate in one go.",
    );
    expect(problemText("declined")).toBe(
      "The model declined to translate this text.",
    );
    expect(problemText("structure")).toMatch(
      /^The translation broke some of the post's blocks, so it wasn't used\./,
    );
    expect(problemText("not-configured")).toBe(
      "Translation isn't set up (no Bedrock access).",
    );
  });
});
