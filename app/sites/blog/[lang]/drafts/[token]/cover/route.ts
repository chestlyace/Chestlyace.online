import { getSharedDraft } from "@/lib/blog/drafts";
import { CARD_WIDTH } from "@/lib/covers/card";
import { postCard } from "@/lib/covers/data";
import { renderCover } from "@/lib/covers/render";
import { getDb } from "@/lib/db";
import { isLang } from "@/lib/i18n";

// A shared draft's Share card, drawn as its cover (design.md §14.27, D106):
// `/drafts/<token>/cover`. Like the draft's page, it is read on every request and never
// kept, so a turned-off link stops at once.
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/sites/blog/[lang]/drafts/[token]/cover">,
) {
  const { lang, token } = await params;
  const shared = isLang(lang)
    ? await getSharedDraft(getDb(), token, lang)
    : null;
  if (shared?.kind !== "draft" || !shared.post.coverCard)
    return new Response("Not found", { status: 404 });
  // Sent as it is, not through `next/image`, so it stays at the card's own width.
  return renderCover(postCard(shared.post), {
    width: CARD_WIDTH,
    headers: { "Cache-Control": "private, no-store" },
  });
}
