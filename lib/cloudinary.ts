import { createHash } from "node:crypto";

// Uploads go from the admin's browser straight to Cloudinary with a short-lived
// signature from our server (content-schema.md §3), so files never pass through a
// serverless function. No SDK: a signature is a SHA-1 of the signed parameters,
// sorted by name and joined as `name=value&…`, with the API secret on the end.

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export type UploadUse =
  | "project"
  | "logo"
  | "profile"
  | "resume"
  | "badge"
  | "icon"
  | "blog"
  | "creatives"
  | "community";

export type UploadRule = {
  folder: string;
  /** Incoming transformation: never larger than this (design.md §13.22). */
  transformation?: string;
  resource: "image" | "raw";
  /** File extensions Cloudinary accepts for this use. */
  formats: readonly string[];
};

const IMAGE_FORMATS = ["jpg", "png", "webp", "avif"] as const;

// The four uses of content-schema.md §3, plus the badge and skill icon, which
// have no folder of their own.
export const UPLOAD_RULES: Record<UploadUse, UploadRule> = {
  project: {
    folder: "portfolio/projects",
    transformation: "c_limit,w_1600,h_1600",
    resource: "image",
    formats: IMAGE_FORMATS,
  },
  logo: {
    folder: "portfolio/journey",
    transformation: "c_limit,w_600,h_600",
    resource: "image",
    formats: IMAGE_FORMATS,
  },
  profile: {
    folder: "portfolio/profile",
    transformation: "c_limit,w_1600,h_1600",
    resource: "image",
    formats: IMAGE_FORMATS,
  },
  blog: {
    folder: "portfolio/blog",
    transformation: "c_limit,w_1600,h_1600",
    resource: "image",
    formats: IMAGE_FORMATS,
  },
  // `fl_force_strip` (here and below) clears what a camera writes into a photo, such as
  // where it was taken: Cloudinary otherwise keeps it in the stored original
  // (content-schema.md §5a).
  community: {
    folder: "portfolio/community",
    transformation: "c_limit,fl_force_strip,w_2400,h_2400",
    resource: "image",
    formats: IMAGE_FORMATS,
  },
  // Design pieces and photographs (design.md §14.26): kept larger for the lightbox.
  creatives: {
    folder: "portfolio/creatives",
    transformation: "c_limit,fl_force_strip,w_2400,h_2400",
    resource: "image",
    formats: IMAGE_FORMATS,
  },
  badge: {
    folder: "portfolio/profile",
    transformation: "c_limit,w_600,h_600",
    resource: "image",
    formats: IMAGE_FORMATS,
  },
  icon: {
    folder: "portfolio/profile",
    transformation: "c_limit,w_600,h_600",
    resource: "image",
    formats: [...IMAGE_FORMATS, "svg"],
  },
  resume: {
    folder: "portfolio/profile",
    resource: "raw",
    formats: ["pdf"],
  },
};

export const UPLOAD_USES = Object.keys(UPLOAD_RULES) as UploadUse[];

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

// Images are delivered as WebP/AVIF at a sensible quality: `f_auto,q_auto` goes
// in right after `/upload/`. Anything that isn't a Cloudinary image is left alone.
export function optimizeCloudinaryUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "res.cloudinary.com") return url;
    if (!parsed.pathname.includes("/image/upload/")) return url;
    if (/\/image\/upload\/[^/]*(f_auto|q_auto)/.test(parsed.pathname))
      return url;
    parsed.pathname = parsed.pathname.replace(
      "/image/upload/",
      "/image/upload/f_auto,q_auto/",
    );
    return parsed.toString();
  } catch {
    return url;
  }
}

// A small version of a Cloudinary image for a list's thumbnail (`w_` pixels wide,
// delivered as WebP/AVIF). Anything that isn't a Cloudinary image is left alone.
export function thumbnailUrl(url: string, width = 96): string {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "res.cloudinary.com") return url;
    if (!parsed.pathname.includes("/image/upload/")) return url;
    parsed.pathname = parsed.pathname.replace(
      /\/image\/upload\/(?:[^/]*(?:f_auto|q_auto)[^/]*\/)?/,
      `/image/upload/c_fill,w_${width},h_${width},f_auto,q_auto/`,
    );
    return parsed.toString();
  } catch {
    return url;
  }
}

// An image at a given width for the gallery (`c_limit` never enlarges it), as
// WebP/AVIF. Anything that isn't a Cloudinary image is left alone.
export function resizedUrl(url: string, width: number): string {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "res.cloudinary.com") return url;
    if (!parsed.pathname.includes("/image/upload/")) return url;
    parsed.pathname = parsed.pathname.replace(
      /\/image\/upload\/(?:[^/]*(?:f_auto|q_auto)[^/]*\/)?/,
      `/image/upload/c_limit,w_${width},f_auto,q_auto/`,
    );
    return parsed.toString();
  } catch {
    return url;
  }
}

/** `src` and `srcset` of an image at the widths a layout may need. */
export function responsiveImage(
  url: string,
  widths: readonly number[],
): { src: string; srcSet: string | undefined } {
  const sorted = [...widths].sort((a, b) => a - b);
  const srcSet = sorted.map((w) => `${resizedUrl(url, w)} ${w}w`).join(", ");
  const resized = resizedUrl(url, sorted[sorted.length - 1]);
  return { src: resized, srcSet: resized === url ? undefined : srcSet };
}

// A 24px blurred copy, shown while the image loads (the lab page's blur-up).
export function placeholderUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "res.cloudinary.com") return null;
    if (!parsed.pathname.includes("/image/upload/")) return null;
    parsed.pathname = parsed.pathname.replace(
      /\/image\/upload\/(?:[^/]*(?:f_auto|q_auto)[^/]*\/)?/,
      "/image/upload/c_limit,w_24,e_blur:200,f_auto,q_30/",
    );
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * A part of a Cloudinary image, in pixels of the stored picture, at most `width` wide.
 * Null for anything else: the page then crops it itself.
 */
export function cropUrl(
  url: string,
  box: { x: number; y: number; width: number; height: number },
  width: number,
): string | null {
  const resized = resizedUrl(url, width);
  if (resized === url) return null;
  return resized.replace(
    "/image/upload/",
    `/image/upload/c_crop,g_north_west,h_${box.height},w_${box.width},x_${box.x},y_${box.y}/`,
  );
}
