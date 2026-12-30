import { publishedCard } from "@/lib/covers/published";
import { renderCard } from "@/lib/covers/render";
import { isLang } from "@/lib/i18n";

// GET /api/cards/<post|project>/<lang>/<slug>/<fingerprint>: a page's Share card, for
// its link preview (design.md §13.72, D107). `next/image` asks for it, makes it small
// enough for WhatsApp and keeps it (`cardPath`).
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/cards/[kind]/[lang]/[slug]/[version]">,
) {
  const { kind, lang, slug, version } = await params;
  const card =
    isLang(lang) && (kind === "post" || kind === "project")
      ? await publishedCard(kind, slug, lang, version)
      : null;
  if (!card) return new Response("Not found", { status: 404 });
  return renderCard(card, {
    headers: { "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
