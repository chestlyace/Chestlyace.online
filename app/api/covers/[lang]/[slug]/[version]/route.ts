import { getCachedPost } from "@/lib/blog/cache";
import { cardVersion } from "@/lib/covers/card";
import { postCard } from "@/lib/covers/data";
import { renderCover } from "@/lib/covers/render";
import { isLang } from "@/lib/i18n";

// GET /api/covers/<lang>/<slug>/<fingerprint>: a published post's Share card, drawn as
// its cover (design.md §13.72, D106). Asked for by `next/image`, which resizes and keeps
// it. Only the current fingerprint answers, so no other address can fill that store.
export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/covers/[lang]/[slug]/[version]">,
) {
  const { lang, slug, version } = await params;
  const page = isLang(lang) ? await getCachedPost(slug, lang) : null;
  const card = page?.post.coverCard ? postCard(page.post) : null;
  if (!card || version !== cardVersion(card))
    return new Response("Not found", { status: 404 });
  return renderCover(card, {
    headers: { "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
