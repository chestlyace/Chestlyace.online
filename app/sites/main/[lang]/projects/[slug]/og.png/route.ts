import { projectCard } from "@/lib/covers/data";
import { cardResponse } from "@/lib/covers/response";
import { isLang } from "@/lib/i18n";
import { getCachedProject } from "@/lib/portfolio";

// A published project's Share card (design.md §13.72, D95):
// `/projects/<slug>/og.png` and `/fr/projects/<slug>/og.png`. Unpublished projects
// and unknown slugs answer 404.
export async function GET(
  request: Request,
  { params }: RouteContext<"/sites/main/[lang]/projects/[slug]/og.png">,
) {
  const { lang, slug } = await params;
  if (!isLang(lang)) return new Response("Not found", { status: 404 });
  const data = await getCachedProject(slug, lang);
  return cardResponse(request, data && projectCard(data, lang));
}
