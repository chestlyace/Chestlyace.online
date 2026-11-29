import { describe, expect, it, vi } from "vitest";
import {
  amzDate,
  bedrockConfig,
  invokeModel,
  invokeUrl,
  signRequest,
} from "./bedrock";

const credentials = {
  accessKeyId: "AKIDEXAMPLE",
  secretAccessKey: "wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY",
};

describe("signRequest", () => {
  // AWS's Signature Version 4 test suite, "get-vanilla".
  it("matches AWS's own example", () => {
    const headers = signRequest({
      method: "GET",
      url: "https://example.amazonaws.com/",
      service: "service",
      region: "us-east-1",
      credentials,
      now: new Date("2015-08-30T12:36:00Z"),
    });
    expect(headers.authorization).toBe(
      "AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20150830/us-east-1/service/aws4_request, SignedHeaders=host;x-amz-date, Signature=5fa00fa31553b73ebf1942676e86291e8372ff2a2260956d9b8aae1d763fbf31",
    );
  });

  // The same request signed by botocore (AWS's Python SDK): a model id with a `:`
  // is encoded twice in the canonical request.
  it("signs a Bedrock call as the AWS SDK does", () => {
    const headers = signRequest({
      method: "POST",
      url: invokeUrl({
        region: "us-west-2",
        model: "stability.stable-image-ultra-v1:1",
      }),
      headers: {
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify({ prompt: "a", aspect_ratio: "16:9" }),
      service: "bedrock",
      region: "us-west-2",
      credentials,
      now: new Date("2026-11-29T20:33:27Z"),
    });
    expect(headers["x-amz-date"]).toBe("20261129T203327Z");
    expect(headers.authorization).toBe(
      "AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20261129/us-west-2/bedrock/aws4_request, SignedHeaders=accept;content-type;host;x-amz-date, Signature=7eeab825ed7178a5b1b671709f60a8784190808477c2a0da58171dd0cdc65eb8",
    );
  });

  it("formats the date AWS's way", () => {
    expect(amzDate(new Date("2026-01-02T03:04:05.678Z"))).toBe(
      "20260102T030405Z",
    );
  });
});

describe("bedrockConfig", () => {
  it("is off without a key, and defaults to Stable Image Ultra in Oregon", () => {
    expect(bedrockConfig({})).toBeNull();
    expect(bedrockConfig({ BEDROCK_ACCESS_KEY_ID: "a" })).toBeNull();
    expect(
      bedrockConfig({
        BEDROCK_ACCESS_KEY_ID: "a",
        BEDROCK_SECRET_ACCESS_KEY: "b",
      }),
    ).toEqual({
      credentials: { accessKeyId: "a", secretAccessKey: "b" },
      region: "us-west-2",
      model: "stability.stable-image-ultra-v1:1",
    });
  });
});

describe("invokeModel", () => {
  const config = {
    credentials,
    region: "us-west-2",
    model: "stability.stable-image-ultra-v1:1",
  };

  it("posts the signed body and returns the answer", async () => {
    const fetcher = vi.fn(async () =>
      Response.json({ images: ["x"], finish_reasons: [null] }),
    );
    const answer = await invokeModel(
      config,
      { prompt: "a" },
      {
        fetch: fetcher as unknown as typeof fetch,
      },
    );
    expect(answer).toEqual({ images: ["x"], finish_reasons: [null] });
    const [url, init] = fetcher.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(url).toBe(
      "https://bedrock-runtime.us-west-2.amazonaws.com/model/stability.stable-image-ultra-v1%3A1/invoke",
    );
    expect(init.method).toBe("POST");
    expect(init.body).toBe('{"prompt":"a"}');
    const headers = init.headers as Record<string, string>;
    expect(headers.authorization).toMatch(/^AWS4-HMAC-SHA256 Credential=/);
    expect(headers.host).toBeUndefined();
  });

  it("throws with the status when Bedrock refuses", async () => {
    const fetcher = vi.fn(async () => new Response("denied", { status: 403 }));
    await expect(
      invokeModel(config, {}, { fetch: fetcher as unknown as typeof fetch }),
    ).rejects.toMatchObject({ name: "BedrockError", status: 403 });
  });
});
