import { guard, json, readBody } from "@/lib/admin/route";
import { bedrockRegion } from "@/lib/bedrock";
import { getDb } from "@/lib/db";
import { draft, draftLimit, draftsToday } from "@/lib/draft/draft";
import { readDraftRequest } from "@/lib/draft/request";
import { rekognitionRegion } from "@/lib/rekognition";

// /api/admin/community/draft (admin host only): a first version of a Community event from
// its pictures and what the owner told, for "Draft with AI" (design.md §13.89,
// content-schema.md §5b, D101). It writes nothing to the event: the editor puts the answer
// in its form, and the owner saves it as anything else.

// Choosing and writing takes a minute or two.
export const maxDuration = 300;

export async function POST(request: Request) {
  const denied = await guard(request, { body: true });
  if (denied) return denied;
  const body = readDraftRequest(await readBody(request));
  if (!body) return json({ error: "invalid" }, 422);

  const result = await draft(getDb(), body, {
    env: process.env,
    signal: request.signal,
  });
  if (result.ok) return json(result.draft);
  if (result.reason === "limit")
    return json({ error: "limit", limit: result.limit }, 429);
  const status = {
    "not-configured": 503,
    invalid: 422,
    declined: 422,
    failed: 502,
  };
  return json({ error: result.reason }, status[result.reason]);
}

// GET: what is set up and what is left of the daily limit, so the panel can say so before
// it is pressed.
export async function GET(request: Request) {
  const denied = await guard(request, { body: false });
  if (denied) return denied;
  const limit = draftLimit(process.env);
  const used = await draftsToday(getDb(), new Date());
  return json({
    faces: rekognitionRegion(process.env) !== null,
    drafting: bedrockRegion(process.env) !== null,
    limit,
    left: Math.max(0, limit - used),
  });
}
