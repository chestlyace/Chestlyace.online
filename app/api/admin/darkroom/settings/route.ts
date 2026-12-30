import { guard, json, publishedDarkroom, readBody } from "@/lib/admin/route";
import { readSettings, updateSettings } from "@/lib/darkroom/data";
import { getDb } from "@/lib/db";

// PATCH: changes the settings in the body (the row is made if there is none).
export async function PATCH(request: Request) {
  const denied = await guard(request, { body: true });
  if (denied) return denied;
  const change = readSettings(await readBody(request));
  if (!change) return json({ error: "invalid" }, 422);
  const item = await updateSettings(getDb(), change);
  publishedDarkroom();
  return json({ item });
}
