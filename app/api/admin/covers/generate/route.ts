import { z } from "zod";
import {
  artConfigured,
  dailyLimit,
  generateArt,
  usedToday,
} from "@/lib/covers/generate";
import { getDb } from "@/lib/db";
import { guard, json, readBody } from "@/lib/admin/route";

// POST /api/admin/covers/generate (admin host only): one piece of art for a post's
// cover or a project's image, from the form's current English values (design.md
// §13.73, D95). Nothing is saved to the entry: the editor keeps it with Keep.
const body = z
  .object({
    kind: z.enum(["post", "project"]),
    /** The entry being edited; absent for one not saved yet. */
    id: z.number().int().positive().optional(),
    title: z.string().trim().max(200),
    description: z.string().trim().max(3000),
    tags: z.array(z.string().trim().max(40)).max(12),
  })
  .strict();

export async function POST(request: Request) {
  const denied = await guard(request, { body: true });
  if (denied) return denied;
  const parsed = body.safeParse(await readBody(request));
  if (!parsed.success) return json({ error: "invalid" }, 422);
  const { kind, id, title, description, tags } = parsed.data;

  const result = await generateArt(
    getDb(),
    {
      kind: kind === "post" ? "blog_post" : "project",
      targetId: id ?? null,
      trigger: "button",
      topic: { title, description, tags },
    },
    { env: process.env },
  );
  if (result.ok) return json({ url: result.url });
  switch (result.reason) {
    case "not-configured":
      return json({ error: "not-configured" }, 503);
    case "limit":
      return json({ error: "limit", limit: result.limit }, 429);
    case "filtered":
      return json({ error: "filtered" }, 422);
    default:
      return json({ error: "failed" }, 502);
  }
}

// GET: whether generation is set up and what is left of the daily limit, so the
// button can say so before it is pressed.
export async function GET(request: Request) {
  const denied = await guard(request, { body: false });
  if (denied) return denied;
  if (!artConfigured(process.env)) return json({ configured: false });
  const limit = dailyLimit(process.env);
  const used = await usedToday(getDb(), new Date());
  return json({ configured: true, limit, left: Math.max(0, limit - used) });
}
