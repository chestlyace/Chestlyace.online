import { guard, json, parseId } from "@/lib/admin/route";
import { getSenders } from "@/lib/darkroom/senders";

// POST: turns away the connection a message came from, for a day from when it was sent.
// 409 when it is already forgotten (lib/darkroom/senders.ts).
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/admin/darkroom/messages/[id]/block">,
) {
  const denied = await guard(request, { body: false });
  if (denied) return denied;
  const id = parseId((await params).id);
  if (!id) return json({ error: "not-found" }, 404);
  return getSenders().block(id)
    ? json({ ok: true })
    : json({ error: "forgotten" }, 409);
}
