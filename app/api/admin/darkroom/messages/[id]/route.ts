import {
  changeMessage,
  deleteMessage,
  getMessage,
  readChange,
} from "@/lib/darkroom/data";
import {
  guard,
  json,
  parseId,
  publishedDarkroom,
  readBody,
} from "@/lib/admin/route";
import { getDb } from "@/lib/db";

type Context = RouteContext<"/api/admin/darkroom/messages/[id]">;

// PATCH: `{ do: "answer", answer, photoUrl, isPublic }`, `{ do: "public", isPublic }`,
// `{ do: "hide" }` or `{ do: "restore" }`. DELETE: removes the message for good.
export async function PATCH(request: Request, { params }: Context) {
  const denied = await guard(request, { body: true });
  if (denied) return denied;
  const id = parseId((await params).id);
  if (!id) return json({ error: "not-found" }, 404);
  const change = readChange(await readBody(request));
  if (!change) return json({ error: "invalid" }, 422);
  const before = await getMessage(getDb(), id);
  const item = await changeMessage(getDb(), id, change);
  if (!item) return json({ error: "not-found" }, 404);
  if (before?.isPublic || item.isPublic) publishedDarkroom();
  return json({ item });
}

export async function DELETE(request: Request, { params }: Context) {
  const denied = await guard(request, { body: false });
  if (denied) return denied;
  const id = parseId((await params).id);
  if (!id || !(await deleteMessage(getDb(), id)))
    return json({ error: "not-found" }, 404);
  publishedDarkroom();
  return json({ ok: true });
}
