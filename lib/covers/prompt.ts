// The generated art's fixed style (design.md §13.74, D95): every request to the image
// model is this style, then the entry's topic. Abstract grain and gradient in the
// portfolio's blue and black; never text.

export const STYLE_PROMPT =
  "Abstract minimal composition. Soft blurred gradient forms and fine film grain on a near-black background (#0A0A0A), in cobalt blue (#2563EB) with lighter blue (#60A5FA) highlights and small touches of white. One simple abstract shape suggests the subject. Large areas of calm empty dark space. Precise, modern, quiet. No text.";

export const NEGATIVE_PROMPT =
  "text, letters, words, numbers, typography, logo, watermark, signature, people, faces, hands, photograph, photorealistic, busy, cluttered, bright colours, red, orange, green, yellow, purple, pink";

/** What a request is about: a post's title, description and tags, or a project's
 * title, summary and tech stack. Always the English values. */
export type Topic = { title: string; description: string; tags: string[] };

const MAX_TOPIC = 1200;

// A sentence that ends with exactly one full stop.
const sentence = (text: string) => {
  const clean = text
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.\s]+$/, "");
  return clean ? `${clean}.` : "";
};

export function topicPrompt(topic: Topic): string {
  const parts = [
    `The subject, suggested abstractly: ${sentence(topic.title) || "Untitled."}`,
    sentence(topic.description),
    topic.tags.length ? `Themes: ${sentence(topic.tags.join(", "))}` : "",
  ].filter(Boolean);
  return parts.join(" ").slice(0, MAX_TOPIC);
}

/** The request body for Stable Image Ultra on Bedrock. */
export function imageRequest(topic: Topic) {
  return {
    prompt: `${STYLE_PROMPT} ${topicPrompt(topic)}`,
    negative_prompt: NEGATIVE_PROMPT,
    aspect_ratio: "16:9",
    output_format: "png",
    // 0 asks for a random seed, so Regenerate gives a new image.
    seed: 0,
  };
}

export type ImageAnswer =
  | { kind: "image"; base64: string }
  | { kind: "filtered" }
  | { kind: "failed"; reason: string };

/** Reads the model's answer: an image, a refusal by its filter, or an error. */
export function readImageAnswer(answer: unknown): ImageAnswer {
  const body = (answer ?? {}) as {
    images?: unknown;
    finish_reasons?: unknown;
  };
  const reason = Array.isArray(body.finish_reasons)
    ? body.finish_reasons[0]
    : null;
  if (typeof reason === "string" && /filter/i.test(reason))
    return { kind: "filtered" };
  if (typeof reason === "string" && reason) return { kind: "failed", reason };
  const image = Array.isArray(body.images) ? body.images[0] : null;
  if (typeof image === "string" && image.length > 0)
    return { kind: "image", base64: image };
  return { kind: "failed", reason: "No image in the answer" };
}
