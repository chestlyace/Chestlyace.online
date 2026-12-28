import { guard, json, readBody } from "@/lib/admin/route";
import { findFaces, readFacesRequest } from "@/lib/draft/faces";

// POST /api/admin/community/faces (admin host only): where the camera should look in some
// pictures, from the faces Amazon Rekognition finds in them, for "Centre on faces"
// (design.md §13.89, content-schema.md §5b, D101). It saves nothing: the editor puts the
// answer in its form.

export const maxDuration = 120;

export async function POST(request: Request) {
  const denied = await guard(request, { body: true });
  if (denied) return denied;
  const body = readFacesRequest(await readBody(request));
  if (!body) return json({ error: "invalid" }, 422);

  const result = await findFaces(body, {
    env: process.env,
    signal: request.signal,
  });
  if (result.ok) return json(result.answer);
  const status = { "not-configured": 503, invalid: 422, failed: 502 };
  return json({ error: result.reason }, status[result.reason]);
}
