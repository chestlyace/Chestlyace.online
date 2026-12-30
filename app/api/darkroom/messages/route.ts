import { NextResponse } from "next/server";
import { clientIp, isSameOrigin } from "@/lib/admin/request";
import { looksLikeBot } from "@/lib/contact";
import { getSettings, receiveMessage } from "@/lib/darkroom/data";
import { readMessage } from "@/lib/darkroom/rules";
import { getSenders } from "@/lib/darkroom/senders";
import { getDb } from "@/lib/db";

// POST /api/darkroom/messages: an anonymous message (design.md §14.33). Stopping spam is
// the contact form's hidden field and minimum time, and a limit that forgets
// (lib/darkroom/senders.ts). Nothing about the sender is stored or logged.

const MAX_BODY_BYTES = 8_000;

const reply = (body: Record<string, unknown>, status: number) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return reply({ error: "forbidden" }, 403);
  if (!request.headers.get("content-type")?.includes("application/json"))
    return reply({ error: "bad-request" }, 415);
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return reply({ error: "bad-request" }, 413);

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null)
      throw new Error("not an object");
    body = parsed as Record<string, unknown>;
  } catch {
    return reply({ error: "bad-request" }, 400);
  }

  const bot = looksLikeBot({
    website: body.website,
    elapsedMs: body.elapsedMs,
  });
  // A filled hidden field gets a fake success, so the bot learns nothing.
  if (bot === "honeypot") return reply({ ok: true }, 200);
  if (bot === "too-fast") return reply({ error: "too-fast" }, 400);

  const text = readMessage(body.text);
  if (!text) return reply({ error: "invalid" }, 422);

  const db = getDb();
  if (!(await getSettings(db)).isOpen) return reply({ error: "closed" }, 403);

  // A blocked sender gets the same answer as one who sent too many.
  const senders = getSenders();
  const sender = senders.scramble(clientIp(request));
  if (!senders.allow(sender)) return reply({ error: "rate-limited" }, 429);

  senders.remember(await receiveMessage(db, text), sender);
  return reply({ ok: true }, 200);
}
