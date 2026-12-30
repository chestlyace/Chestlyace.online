import { cardResponse } from "@/lib/darkroom/card";
import { isLang } from "@/lib/i18n";

// The invitation's preview card (design.md §13.93), at `/invite/og.png`: the proxy only
// runs for an `og.png` under another path.
export async function GET(
  request: Request,
  { params }: RouteContext<"/sites/darkroom/[lang]/invite/og.png">,
) {
  const { lang } = await params;
  if (!isLang(lang)) return new Response("Not found", { status: 404 });
  return cardResponse(request, null, lang);
}
