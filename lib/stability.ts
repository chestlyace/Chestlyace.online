// Stability AI's own API (D96): Stable Image Ultra, called with `fetch` and a
// multipart form, the key sent as a bearer token. No SDK.

export const ULTRA_URL =
  "https://api.stability.ai/v2beta/stable-image/generate/ultra";

/** The Stability key from the environment, or null when none is set. */
export function stabilityKey(
  env: Record<string, string | undefined>,
): string | null {
  return env.STABILITY_API_KEY?.trim() || null;
}

export class StabilityError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    /** Stability's short name for the error, e.g. `content_moderation`. */
    readonly code?: string,
  ) {
    super(message);
    this.name = "StabilityError";
  }
}

/** Asks Stable Image Ultra for an image and returns its JSON answer (base64 image). */
export async function generateUltra(
  apiKey: string,
  fields: Record<string, string | number>,
  options: { fetch?: typeof fetch; timeoutMs?: number } = {},
): Promise<unknown> {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields))
    form.append(name, String(value));
  const response = await (options.fetch ?? fetch)(ULTRA_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, accept: "application/json" },
    body: form,
    signal: AbortSignal.timeout(options.timeoutMs ?? 90_000),
  });
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    let code: string | undefined;
    try {
      const name = (JSON.parse(text) as { name?: unknown }).name;
      if (typeof name === "string") code = name;
    } catch {
      // Not JSON: keep the text as the message.
    }
    throw new StabilityError(
      `Stability answered ${response.status}: ${text.slice(0, 300)}`,
      response.status,
      code,
    );
  }
  return response.json();
}
