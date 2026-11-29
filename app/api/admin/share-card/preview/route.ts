import { renderCard } from "@/lib/covers/render";
import { postNumber, previewCard, previewSchema } from "@/lib/covers/preview";
import { getDb } from "@/lib/db";
import { guard, json, readBody } from "@/lib/admin/route";

// POST /api/admin/share-card/preview (admin host only): the Share card drawn from
// the editor's current, unsaved values, as a PNG (design.md §13.73, D95).
export async function POST(request: Request) {
  const denied = await guard(request, { body: true });
  if (denied) return denied;

  const parsed = previewSchema.safeParse(await readBody(request));
  if (!parsed.success) return json({ error: "invalid" }, 422);
  const input = parsed.data;
  const number =
    input.kind === "post" ? await postNumber(getDb(), input.id) : undefined;
  return renderCard(previewCard(input, { number }), {
    headers: { "Cache-Control": "no-store" },
  });
}
