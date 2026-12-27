import { getCommunitySettings, updateCommunitySettings } from "@/lib/admin/api";
import {
  failure,
  guard,
  json,
  publishedCommunity,
  readBody,
} from "@/lib/admin/route";
import { getDb } from "@/lib/db";
import { warmAfterSave } from "@/lib/warm/afterSave";

// GET /api/admin/community-settings: the Community home's photo and wording, as stored.
// PATCH: change the fields in the body (a row is created if there is none). One row, so
// no list, create or delete.
export async function GET(request: Request) {
  const denied = await guard(request, { body: false });
  if (denied) return denied;
  return json({ item: { id: 1, ...(await getCommunitySettings(getDb())) } });
}

export async function PATCH(request: Request) {
  const denied = await guard(request, { body: true });
  if (denied) return denied;
  const result = await updateCommunitySettings(
    getDb(),
    await readBody(request),
  );
  if (!result.ok) return failure(result);
  publishedCommunity();
  warmAfterSave("community-settings", result.row);
  return json({ item: { id: 1, ...result.row } });
}
