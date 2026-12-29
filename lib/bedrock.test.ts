import { beforeEach, describe, expect, it, vi } from "vitest";

// Claude on Bedrock (docs/i18n.md §14.3), with the SDK replaced by a stub: no test
// calls AWS.

const made: { awsRegion?: string }[] = [];
const sent: { body: Record<string, unknown>; options: unknown }[] = [];
let answer: Record<string, unknown> = {};

vi.mock("@anthropic-ai/bedrock-sdk", () => ({
  AnthropicBedrock: class {
    constructor(options: { awsRegion?: string }) {
      made.push(options);
    }
    messages = {
      stream: (body: Record<string, unknown>, options: unknown) => {
        sent.push({ body, options });
        return { finalMessage: async () => answer };
      },
    };
  },
}));

const { bedrockModel, bedrockRegion, draftModel, translationModel } =
  await import("./bedrock");

const message = (stop_reason: string, text = "Bonjour") => ({
  content: [
    { type: "thinking", thinking: "" },
    { type: "text", text },
  ],
  stop_reason,
  usage: { input_tokens: 12, output_tokens: 5 },
});

beforeEach(() => {
  sent.length = 0;
});

describe("the settings", () => {
  it("turn the AI on with a region, and choose the model", () => {
    expect(bedrockRegion({})).toBeNull();
    expect(bedrockRegion({ BEDROCK_REGION: "  " })).toBeNull();
    expect(bedrockRegion({ BEDROCK_REGION: " us-east-1 " })).toBe("us-east-1");
    expect(translationModel({})).toBe("eu.anthropic.claude-sonnet-4-6");
    expect(
      translationModel({
        BEDROCK_TRANSLATION_MODEL: "anthropic.claude-opus-4-8",
      }),
    ).toBe("anthropic.claude-opus-4-8");
    expect(bedrockModel({})).toBeNull();
    // Drafting uses the same model, unless it has its own.
    const env = { BEDROCK_TRANSLATION_MODEL: "anthropic.a" };
    expect(draftModel({})).toBe("eu.anthropic.claude-sonnet-4-6");
    expect(draftModel(env)).toBe("anthropic.a");
    expect(draftModel({ ...env, BEDROCK_DRAFT_MODEL: "anthropic.b" })).toBe(
      "anthropic.b",
    );
  });
});

describe("bedrockModel", () => {
  const env = { BEDROCK_REGION: "eu-west-1" };

  it("asks the model in the region, with the schema as structured output", async () => {
    answer = message("end_turn", '{"title":"Bonjour"}');
    const ask = bedrockModel(env);
    const signal = new AbortController().signal;
    const schema = { type: "object" };
    const result = await ask!({
      system: "Translate.",
      user: "Hello",
      schema,
      maxTokens: 1000,
      signal,
    });
    expect(result).toEqual({
      text: '{"title":"Bonjour"}',
      stop: "done",
      inputTokens: 12,
      outputTokens: 5,
    });
    expect(made.at(-1)).toEqual({ awsRegion: "eu-west-1" });
    expect(sent[0].body).toMatchObject({
      model: "eu.anthropic.claude-sonnet-4-6",
      max_tokens: 1000,
      system: "Translate.",
      messages: [{ role: "user", content: "Hello" }],
      output_config: { format: { type: "json_schema", schema } },
    });
    expect(sent[0].options).toEqual({ signal });

    // One client for a region, however many requests.
    const clients = made.length;
    await bedrockModel(env)!({ system: "", user: "", maxTokens: 10 });
    expect(made).toHaveLength(clients);
    // Plain text has no format.
    expect(
      (sent[1].body.output_config as Record<string, unknown>).format,
    ).toBeUndefined();
  });

  it("sends pictures as bytes, between texts, to the model it is given", async () => {
    answer = message("end_turn");
    await bedrockModel(env, "anthropic.b")!({
      system: "",
      user: [{ text: "Picture P01" }, { jpeg: new Uint8Array([1, 2, 3]) }],
      maxTokens: 10,
    });
    expect(sent[0].body).toMatchObject({
      model: "anthropic.b",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "Picture P01" },
            {
              type: "image",
              source: {
                type: "base64",
                media_type: "image/jpeg",
                data: "AQID",
              },
            },
          ],
        },
      ],
    });
  });

  it("says how each answer ended", async () => {
    const ask = bedrockModel(env)!;
    const request = { system: "", user: "", maxTokens: 10 };
    for (const [reason, stop] of [
      ["end_turn", "done"],
      ["stop_sequence", "done"],
      ["max_tokens", "too-long"],
      ["model_context_window_exceeded", "too-long"],
      ["refusal", "declined"],
    ] as const) {
      answer = message(reason);
      expect((await ask(request)).stop, reason).toBe(stop);
    }
    // A reason this code does not know is a failure, never a fill.
    answer = message("tool_use");
    await expect(ask(request)).rejects.toThrow(/unexpected reason/);
  });
});
