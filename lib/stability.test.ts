import { describe, expect, it, vi } from "vitest";
import {
  StabilityError,
  ULTRA_URL,
  generateUltra,
  stabilityKey,
} from "./stability";

describe("stabilityKey", () => {
  it("reads the key, or null when it is missing or blank", () => {
    expect(stabilityKey({ STABILITY_API_KEY: " sk-abc " })).toBe("sk-abc");
    expect(stabilityKey({ STABILITY_API_KEY: "  " })).toBeNull();
    expect(stabilityKey({})).toBeNull();
  });
});

describe("generateUltra", () => {
  it("posts the fields as a form with the key, asking for JSON", async () => {
    const fetcher = vi.fn(async () =>
      Response.json({ image: "iVBOR", finish_reason: "SUCCESS", seed: 7 }),
    ) as unknown as typeof fetch;
    const answer = await generateUltra(
      "sk-abc",
      { prompt: "A field", aspect_ratio: "16:9", seed: 0 },
      { fetch: fetcher },
    );
    expect(answer).toEqual({
      image: "iVBOR",
      finish_reason: "SUCCESS",
      seed: 7,
    });
    const [url, init] = (fetcher as unknown as ReturnType<typeof vi.fn>).mock
      .calls[0] as [string, RequestInit];
    expect(url).toBe(ULTRA_URL);
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({
      authorization: "Bearer sk-abc",
      accept: "application/json",
    });
    const form = init.body as FormData;
    expect(form.get("prompt")).toBe("A field");
    expect(form.get("aspect_ratio")).toBe("16:9");
    expect(form.get("seed")).toBe("0");
  });

  it("throws with the status and Stability's error name", async () => {
    const fetcher = vi.fn(async () =>
      Response.json(
        { id: "x", name: "content_moderation", errors: ["flagged"] },
        { status: 403 },
      ),
    ) as unknown as typeof fetch;
    const error = await generateUltra(
      "sk-abc",
      { prompt: "p" },
      {
        fetch: fetcher,
      },
    ).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(StabilityError);
    expect(error).toMatchObject({ status: 403, code: "content_moderation" });
  });

  it("keeps a plain-text error as the message", async () => {
    const fetcher = vi.fn(
      async () => new Response("boom", { status: 500 }),
    ) as unknown as typeof fetch;
    const error = await generateUltra(
      "sk-abc",
      { prompt: "p" },
      {
        fetch: fetcher,
      },
    ).catch((caught: unknown) => caught);
    expect(error).toMatchObject({ status: 500, code: undefined });
    expect((error as Error).message).toContain("boom");
  });
});
