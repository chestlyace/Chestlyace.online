import { createHash, createHmac } from "node:crypto";

// Amazon Bedrock's InvokeModel, called with `fetch` and an AWS Signature Version 4
// made by hand (D95, architecture.md §8): no AWS SDK. The key is an IAM user's that
// may only invoke the image model (hosting.md §4b).

export type AwsCredentials = { accessKeyId: string; secretAccessKey: string };

const sha256 = (data: string | Uint8Array) =>
  createHash("sha256").update(data).digest("hex");
const hmac = (key: string | Buffer, data: string) =>
  createHmac("sha256", key).update(data).digest();

// RFC 3986 encoding, as SigV4 wants it (`encodeURIComponent` leaves !'()* alone).
const encode = (value: string) =>
  encodeURIComponent(value).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );

/** `20261129T101500Z` */
export function amzDate(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

export type SignInput = {
  method: string;
  url: string;
  /** Headers to sign, besides `host` and `x-amz-date` (added here). */
  headers?: Record<string, string>;
  body?: string;
  service: string;
  region: string;
  credentials: AwsCredentials;
  now?: Date;
};

/**
 * The headers to send with a request, `Authorization` included. Each path segment of
 * the canonical request is encoded once more than in the address (every service but
 * S3 works this way), which matters for model ids with a `:` in them.
 */
export function signRequest(input: SignInput): Record<string, string> {
  const url = new URL(input.url);
  const stamp = amzDate(input.now ?? new Date());
  const day = stamp.slice(0, 8);

  const headers: Record<string, string> = {
    ...Object.fromEntries(
      Object.entries(input.headers ?? {}).map(([k, v]) => [
        k.toLowerCase(),
        v.trim().replace(/\s+/g, " "),
      ]),
    ),
    host: url.host,
    "x-amz-date": stamp,
  };
  const names = Object.keys(headers).sort();
  const canonicalHeaders = names.map((n) => `${n}:${headers[n]}\n`).join("");
  const signedHeaders = names.join(";");

  const canonicalPath =
    url.pathname
      .split("/")
      .map((segment) => encode(segment))
      .join("/") || "/";
  const canonicalQuery = [...url.searchParams.entries()]
    .map(([k, v]) => [encode(k), encode(v)] as const)
    .sort(([a, x], [b, y]) => (a === b ? (x < y ? -1 : 1) : a < b ? -1 : 1))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");

  const canonicalRequest = [
    input.method.toUpperCase(),
    canonicalPath,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    sha256(input.body ?? ""),
  ].join("\n");

  const scope = `${day}/${input.region}/${input.service}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    stamp,
    scope,
    sha256(canonicalRequest),
  ].join("\n");

  const kDate = hmac(`AWS4${input.credentials.secretAccessKey}`, day);
  const kRegion = hmac(kDate, input.region);
  const kService = hmac(kRegion, input.service);
  const kSigning = hmac(kService, "aws4_request");
  const signature = createHmac("sha256", kSigning)
    .update(stringToSign)
    .digest("hex");

  return {
    ...headers,
    authorization: `AWS4-HMAC-SHA256 Credential=${input.credentials.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}

export type BedrockConfig = {
  credentials: AwsCredentials;
  region: string;
  model: string;
};

export const DEFAULT_REGION = "us-west-2";
export const DEFAULT_IMAGE_MODEL = "stability.stable-image-ultra-v1:1";

/** The Bedrock settings from the environment, or null when no key is set. */
export function bedrockConfig(
  env: Record<string, string | undefined>,
): BedrockConfig | null {
  const accessKeyId = env.BEDROCK_ACCESS_KEY_ID?.trim();
  const secretAccessKey = env.BEDROCK_SECRET_ACCESS_KEY?.trim();
  if (!accessKeyId || !secretAccessKey) return null;
  return {
    credentials: { accessKeyId, secretAccessKey },
    region: env.BEDROCK_REGION?.trim() || DEFAULT_REGION,
    model: env.BEDROCK_IMAGE_MODEL?.trim() || DEFAULT_IMAGE_MODEL,
  };
}

/** The InvokeModel address: the model id is one path segment, `:` encoded. */
export function invokeUrl(config: Pick<BedrockConfig, "region" | "model">) {
  return `https://bedrock-runtime.${config.region}.amazonaws.com/model/${encodeURIComponent(config.model)}/invoke`;
}

export class BedrockError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "BedrockError";
  }
}

/** Calls a model with a JSON body and returns its JSON answer. */
export async function invokeModel(
  config: BedrockConfig,
  body: unknown,
  options: { fetch?: typeof fetch; now?: Date; timeoutMs?: number } = {},
): Promise<unknown> {
  const url = invokeUrl(config);
  const payload = JSON.stringify(body);
  const headers = signRequest({
    method: "POST",
    url,
    headers: {
      "content-type": "application/json",
      accept: "application/json",
    },
    body: payload,
    service: "bedrock",
    region: config.region,
    credentials: config.credentials,
    now: options.now,
  });
  // `host` is set by fetch itself.
  delete headers.host;
  const response = await (options.fetch ?? fetch)(url, {
    method: "POST",
    headers,
    body: payload,
    signal: AbortSignal.timeout(options.timeoutMs ?? 90_000),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new BedrockError(
      `Bedrock answered ${response.status}: ${text.slice(0, 300)}`,
      response.status,
    );
  }
  return response.json();
}
