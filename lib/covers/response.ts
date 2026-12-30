import type { CardData } from "./card";
import { cardVersion } from "./card";
import { renderCard } from "./render";

// The Share card as an `og.png` answer (design.md §13.72), at full size. Structured
// data and the DEV export use this address, and so do links shared before D107, with
// `?v=<fingerprint>`: that one can be kept for good, since a change to the card gives a
// new one. Any other address gets a short cache. Link previews use `cardPath`.
export async function cardResponse(
  request: Request,
  data: CardData | null,
): Promise<Response> {
  if (!data) return new Response("Not found", { status: 404 });
  const asked = new URL(request.url).searchParams.get("v");
  const current = asked === cardVersion(data);
  return renderCard(data, {
    headers: {
      "Cache-Control": current
        ? "public, max-age=31536000, immutable"
        : "public, max-age=300",
    },
  });
}
