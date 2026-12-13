import { getDb } from "@/lib/db";
import { guard, json, readBody } from "@/lib/admin/route";
import { readTranslateRequest } from "@/lib/translate/request";
import {
  translate,
  translationConfigured,
  translationLimit,
  translationsToday,
} from "@/lib/translate/translate";

// POST /api/admin/translate (admin host only): the French of an entry's English, drafted
// by Claude on Bedrock for the Translate button (design.md §13.75, docs/i18n.md §14,
// D97). It reads nothing from the database and saves nothing to the entry: the editor
// puts the answer in its form and the owner saves it as any French.

// A long post takes a minute or two to write.
export const maxDuration = 300;

export async function POST(request: Request) {
  const denied = await guard(request, { body: true });
  if (denied) return denied;
  const body = readTranslateRequest(await readBody(request));
  if (!body) return json({ error: "invalid" }, 422);

  const result = await translate(getDb(), body, {
    env: process.env,
    signal: request.signal,
  });
  if (result.ok) {
    const { fr, images, credits } = result;
    return json({ fr, images, credits });
  }
  switch (result.reason) {
    case "not-configured":
      return json({ error: "not-configured" }, 503);
    case "limit":
      return json({ error: "limit", limit: result.limit }, 429);
    case "invalid":
    case "too-long":
    case "declined":
    case "structure":
      return json({ error: result.reason }, 422);
    default:
      return json({ error: "failed" }, 502);
  }
}

// GET: whether translation is set up and what is left of the daily limit, so the
// button can say so before it is pressed.
export async function GET(request: Request) {
  const denied = await guard(request, { body: false });
  if (denied) return denied;
  if (!translationConfigured(process.env)) return json({ configured: false });
  const limit = translationLimit(process.env);
  const used = await translationsToday(getDb(), new Date());
  return json({ configured: true, limit, left: Math.max(0, limit - used) });
}
