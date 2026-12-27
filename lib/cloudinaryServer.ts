import { createHash } from "node:crypto";
import {
  MAX_UPLOAD_BYTES,
  UPLOAD_RULES,
  type UploadUse,
  optimizeCloudinaryUrl,
} from "./cloudinary";

// Uploads go from the admin's browser straight to Cloudinary with a short-lived
// signature from our server (content-schema.md §3), so files never pass through a
// serverless function. No SDK: a signature is a SHA-1 of the signed parameters,
// sorted by name and joined as `name=value&…`, with the API secret on the end.

export function signParams(
  params: Record<string, string | number>,
  secret: string,
): string {
  const toSign = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return createHash("sha1")
    .update(toSign + secret)
    .digest("hex");
}

export type SignedUpload = {
  uploadUrl: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  transformation?: string;
  allowedFormats: string;
  maxBytes: number;
};

// What the browser needs to upload one file for `use`, or null when Cloudinary
// isn't set up on the server.
export function signedUpload(
  use: UploadUse,
  env: Record<string, string | undefined>,
  now: number = Date.now(),
): SignedUpload | null {
  const cloud = env.CLOUDINARY_CLOUD_NAME;
  const apiKey = env.CLOUDINARY_API_KEY;
  const secret = env.CLOUDINARY_API_SECRET;
  if (!cloud || !apiKey || !secret) return null;

  const rule = UPLOAD_RULES[use];
  const timestamp = Math.floor(now / 1000);
  const allowedFormats = rule.formats.join(",");
  const signed: Record<string, string | number> = {
    allowed_formats: allowedFormats,
    folder: rule.folder,
    timestamp,
    ...(rule.transformation ? { transformation: rule.transformation } : {}),
  };

  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/${rule.resource}/upload`,
    apiKey,
    timestamp,
    signature: signParams(signed, secret),
    folder: rule.folder,
    transformation: rule.transformation,
    allowedFormats,
    maxBytes: MAX_UPLOAD_BYTES,
  };
}

// Generated art (D95, content-schema.md §3a) is uploaded by the server itself, with
// the same kind of signature, into its own folders.
export const GENERATED_FOLDERS = {
  blog_post: "portfolio/blog/generated",
  project: "portfolio/projects/generated",
} as const;

export type ServerUpload = { url: string; width: number; height: number };

/**
 * Uploads a PNG (base64) from the server. Returns its delivery address with
 * `f_auto,q_auto`, or null when Cloudinary isn't set up. Throws when the upload fails.
 */
export async function uploadFromServer(
  base64Png: string,
  folder: string,
  env: Record<string, string | undefined>,
  options: { fetch?: typeof fetch; now?: number } = {},
): Promise<ServerUpload | null> {
  const cloud = env.CLOUDINARY_CLOUD_NAME;
  const apiKey = env.CLOUDINARY_API_KEY;
  const secret = env.CLOUDINARY_API_SECRET;
  if (!cloud || !apiKey || !secret) return null;

  const timestamp = Math.floor((options.now ?? Date.now()) / 1000);
  const form = new FormData();
  form.set("file", `data:image/png;base64,${base64Png}`);
  form.set("api_key", apiKey);
  form.set("timestamp", String(timestamp));
  form.set("folder", folder);
  form.set("signature", signParams({ folder, timestamp }, secret));

  const response = await (options.fetch ?? fetch)(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image/upload`,
    { method: "POST", body: form, signal: AbortSignal.timeout(60_000) },
  );
  if (!response.ok) {
    throw new Error(`Cloudinary answered ${response.status}`);
  }
  const body = (await response.json()) as {
    secure_url?: string;
    width?: number;
    height?: number;
  };
  if (!body.secure_url) throw new Error("Cloudinary sent no address");
  return {
    url: optimizeCloudinaryUrl(body.secure_url),
    width: body.width ?? 0,
    height: body.height ?? 0,
  };
}
