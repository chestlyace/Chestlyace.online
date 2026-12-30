import { publishedCard } from "@/lib/covers/published";
import { renderCover } from "@/lib/covers/render";
import { isLang } from "@/lib/i18n";

// GET /api/covers/<lang>/<slug>/<fingerprint>: a published post's Share card, drawn as
// its cover (design.md §13.72, D106). Asked for by `next/image`, which resizes and keeps
// it.
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/covers/[lang]/[slug]/[version]">,
) {
  const { lang, slug, version } = await params;
  const card = isLang(lang)
    ? await publishedCard("post", slug, lang, version)
    : null;
  if (!card) return new Response("Not found", { status: 404 });
  return renderCover(card, {
    headers: { "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
