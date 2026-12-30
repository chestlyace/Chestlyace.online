import { getCachedPost } from "@/lib/blog/cache";
import { postCard } from "@/lib/covers/data";
import { cardResponse } from "@/lib/covers/response";
import { isLang } from "@/lib/i18n";

// A published post's Share card (design.md §13.72, D95): `/<slug>/og.png` and
// `/fr/<slug>/og.png`. Drafts and unknown slugs answer 404.
export async function GET(
  request: Request,
  { params }: RouteContext<"/sites/blog/[lang]/[slug]/og.png">,
) {
  const { lang, slug } = await params;
  if (!isLang(lang)) return new Response("Not found", { status: 404 });
  const page = await getCachedPost(slug, lang);
  return cardResponse(request, page && postCard(page.post));
}
