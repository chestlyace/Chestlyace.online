import { revalidateTag } from "next/cache";
import { after, NextResponse } from "next/server";
import { hasSession } from "./auth";
import { isSameOrigin } from "./request";
import { isAdminApiResource, isCreativesResource, type Failure } from "./api";
import { BLOG_TAG } from "@/lib/blog/cache";
import { CREATIVES_TAG } from "@/lib/creatives/cache";
import { warmEvent } from "@/lib/creatives/warm";
import { PORTFOLIO_TAG } from "@/lib/portfolio";

// What every /api/admin route does first and last (content-schema.md §2).

export const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Session, origin and body type; null means "go on".
export async function guard(
  request: Request,
  options: { body: boolean },
): Promise<Response | null> {
  if (!(await hasSession())) return json({ error: "unauthorized" }, 401);
  if (request.method !== "GET" && !isSameOrigin(request)) {
    return json({ error: "forbidden" }, 403);
  }
  if (
    options.body &&
    !request.headers.get("content-type")?.includes("application/json")
  ) {
    return json({ error: "bad-request" }, 415);
  }
  return null;
}

export async function readBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

export function unknownResource(name: string): Response | null {
  return isAdminApiResource(name) ? null : json({ error: "not-found" }, 404);
}

export function parseId(value: string): number | null {
  return /^[1-9]\d{0,9}$/.test(value) ? Number(value) : null;
}

export function failure(result: Failure): Response {
  return result.status === 404
    ? json({ error: "not-found" }, 404)
    : json({ error: "invalid", fields: result.fields }, 422);
}

// Every successful write makes the public site read fresh data
// (`{ expire: 0 }`: the next visit waits for the new data, not the old page).
export function published(resource?: string) {
  revalidateTag(
    resource && isCreativesResource(resource) ? CREATIVES_TAG : PORTFOLIO_TAG,
    { expire: 0 },
  );
}

// A write to the creatives settings makes the creatives site read fresh data.
export function publishedCreatives() {
  revalidateTag(CREATIVES_TAG, { expire: 0 });
}

// A post written, published or deleted makes the blog read fresh data (D74).
export function publishedBlog() {
  revalidateTag(BLOG_TAG, { expire: 0 });
}

// A saved event's images are made in every size its pages use, after the response
// is sent, so its first visitor doesn't wait for Cloudinary (lib/creatives/warm.ts).
export function warmSaved(resource: string, row: Record<string, unknown>) {
  if (resource !== "photo-events") return;
  after(async () => {
    await warmEvent(row);
  });
}
