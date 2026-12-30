import { getCachedPrint } from "@/lib/darkroom/cache";
import { cardResponse } from "@/lib/darkroom/card";
import { isCode } from "@/lib/darkroom/rules";
import { isLang } from "@/lib/i18n";

// An answer's preview card (design.md §13.93). An answer that isn't on the page has none.
export async function GET(
  request: Request,
  { params }: RouteContext<"/sites/darkroom/[lang]/[code]/og.png">,
) {
  const { lang, code } = await params;
  const print =
    isLang(lang) && isCode(code) ? await getCachedPrint(code) : null;
  if (!print || !isLang(lang))
    return new Response("Not found", { status: 404 });
  return cardResponse(request, print, lang);
}
