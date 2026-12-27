import { getCachedCommunityEvents } from "@/lib/community/cache";
import { eventPath } from "@/lib/community/paths";
import { bothLanguages, sitemapXml, textResponse } from "@/lib/seo";

// The home page and each published event, in both languages (docs/i18n.md §6).
export async function GET() {
  const events = await getCachedCommunityEvents("en");
  return textResponse(
    sitemapXml([
      ...bothLanguages("community", "/"),
      ...events.flatMap(({ slug }) =>
        bothLanguages("community", eventPath(slug)),
      ),
    ]),
    "application/xml",
  );
}
