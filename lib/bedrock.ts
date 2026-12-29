import { AnthropicBedrock } from "@anthropic-ai/bedrock-sdk";

// Claude on Amazon Bedrock (D97, docs/i18n.md §14.3): the Messages API on the
// `bedrock-runtime` endpoint, through the Bedrock package of Anthropic's SDK. The SDK
// signs each request with the AWS credentials it finds by the standard chain: on the
// server, the EC2 instance's IAM role (docs/hosting.md §4c), so no secret is stored.

type Env = Record<string, string | undefined>;

// An inference profile: `eu.` works from the EU regions only and keeps requests in them.
export const DEFAULT_TRANSLATION_MODEL = "eu.anthropic.claude-sonnet-4-6";

/** The AWS region to call Bedrock in, or null: setting it is what turns the AI on. */
export function bedrockRegion(env: Env): string | null {
  return env.BEDROCK_REGION?.trim() || null;
}

/** The Bedrock model id that translates (`BEDROCK_TRANSLATION_MODEL`, else Sonnet 4.6). */
export function translationModel(env: Env): string {
  return env.BEDROCK_TRANSLATION_MODEL?.trim() || DEFAULT_TRANSLATION_MODEL;
}

/** The Bedrock model id that drafts (`BEDROCK_DRAFT_MODEL`, else the one that translates). */
export function draftModel(env: Env): string {
  return env.BEDROCK_DRAFT_MODEL?.trim() || translationModel(env);
}

/** A piece of a request that holds pictures: some text, or a JPEG. */
export type ModelPart = { text: string } | { jpeg: Uint8Array };

export type ModelRequest = {
  /** The fixed instruction. */
  system: string;
  /** The request's own text, or its text and pictures in order. */
  user: string | readonly ModelPart[];
  /** A JSON schema the answer must follow (structured outputs); plain text without. */
  schema?: Record<string, unknown>;
  maxTokens: number;
  signal?: AbortSignal;
};

export type ModelAnswer = {
  text: string;
  /** How the answer ended: whole, cut off by the output limit, or declined. */
  stop: "done" | "too-long" | "declined";
  inputTokens: number;
  outputTokens: number;
};

/** Sends one request to the model. Throws when the call itself fails. */
export type AskModel = (request: ModelRequest) => Promise<ModelAnswer>;

const clients = new Map<string, AnthropicBedrock>();

function client(region: string): AnthropicBedrock {
  let found = clients.get(region);
  if (!found) {
    found = new AnthropicBedrock({ awsRegion: region });
    clients.set(region, found);
  }
  return found;
}

// The endpoint takes a picture as bytes only, not as an address.
const contentOf = (parts: readonly ModelPart[]) =>
  parts.map((part) =>
    "text" in part
      ? { type: "text" as const, text: part.text }
      : {
          type: "image" as const,
          source: {
            type: "base64" as const,
            media_type: "image/jpeg" as const,
            data: Buffer.from(part.jpeg).toString("base64"),
          },
        },
  );

/** The model on Bedrock, or null when `BEDROCK_REGION` is not set. */
export function bedrockModel(
  env: Env,
  model: string = translationModel(env),
): AskModel | null {
  const region = bedrockRegion(env);
  if (!region) return null;

  return async ({ system, user, schema, maxTokens, signal }) => {
    // Streamed, so a long answer never runs into an HTTP timeout.
    const stream = client(region).messages.stream(
      {
        model,
        max_tokens: maxTokens,
        system,
        messages: [
          {
            role: "user",
            content: typeof user === "string" ? user : contentOf(user),
          },
        ],
        thinking: { type: "adaptive" },
        output_config: {
          effort: "medium",
          ...(schema ? { format: { type: "json_schema", schema } } : {}),
        },
      },
      { signal },
    );
    const message = await stream.finalMessage();

    const text = message.content
      .map((block) => (block.type === "text" ? block.text : ""))
      .join("");
    const usage = {
      inputTokens: message.usage.input_tokens,
      outputTokens: message.usage.output_tokens,
    };
    switch (message.stop_reason) {
      case "end_turn":
      case "stop_sequence":
        return { text, stop: "done", ...usage };
      case "max_tokens":
      case "model_context_window_exceeded":
        return { text, stop: "too-long", ...usage };
      case "refusal":
        return { text, stop: "declined", ...usage };
      default:
        throw new Error(
          `The model stopped for an unexpected reason: ${message.stop_reason}`,
        );
    }
  };
}
