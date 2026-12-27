import { deleteRow, updateRow } from "@/lib/admin/api";
import {
  failure,
  guard,
  json,
  parseId,
  published,
  readBody,
  unknownResource,
} from "@/lib/admin/route";
import { getDb } from "@/lib/db";
import { artAfterSave } from "@/lib/covers/auto";
import { warmAfterSave } from "@/lib/warm/afterSave";

// PATCH /api/admin/<resource>/<id>: changes the fields in the body, nothing else.
export async function PATCH(
  request: Request,
  { params }: RouteContext<"/api/admin/[resource]/[id]">,
) {
  const denied = await guard(request, { body: true });
  if (denied) return denied;
  const { resource, id: rawId } = await params;
  const missing = unknownResource(resource);
  const id = parseId(rawId);
  if (missing || id === null)
    return missing ?? json({ error: "not-found" }, 404);

  const result = await updateRow(
    getDb(),
    resource,
    id,
    await readBody(request),
    { writer: "owner" },
  );
  if (!result.ok) return failure(result);
  published(resource);
  warmAfterSave(resource, result.row);
  // A project saved as published with no image: its art is made right after (D95).
  const art = resource === "projects" && artAfterSave("project", result.row);
  return json({ item: result.row, ...(art ? { art: true } : {}) });
}

// DELETE /api/admin/<resource>/<id>
export async function DELETE(
  request: Request,
  { params }: RouteContext<"/api/admin/[resource]/[id]">,
) {
  const denied = await guard(request, { body: false });
  if (denied) return denied;
  const { resource, id: rawId } = await params;
  const missing = unknownResource(resource);
  const id = parseId(rawId);
  if (missing || id === null)
    return missing ?? json({ error: "not-found" }, 404);

  const result = await deleteRow(getDb(), resource, id);
  if (!result.ok) return failure(result);
  published(resource);
  return json({ ok: true });
}
