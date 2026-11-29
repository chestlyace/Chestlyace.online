import { placeholderUrl } from "@/lib/cloudinary";

/** A placeholder bigger than this isn't the 24px blur: it isn't inlined. */
const MAX_BYTES = 4096;

// The 24px blurred placeholders of design.md §13.51's shared rules as `data:`
// addresses, fetched when the page is built, so a tile shows its blur at once
// instead of making one more request for it. A picture whose placeholder can't be
// fetched is left out, and its tile falls back to the placeholder's address.
export async function inlinePlaceholders(
  urls: readonly string[],
  fetcher: typeof fetch = fetch,
): Promise<Record<string, string>> {
  const entries = await Promise.all(
    urls.map(async (url) => {
      // Without the colour profile some photos carry (3KB on a 100-byte blur).
      const source = placeholderUrl(url)?.replace(
        "e_blur:200,",
        "e_blur:200,fl_strip_profile,",
      );
      if (!source) return null;
      try {
        const response = await fetcher(source, {
          // WebP: every browser the site supports reads it, and it is the smallest.
          headers: { accept: "image/webp" },
          cache: "force-cache",
          signal: AbortSignal.timeout(5000),
        });
        const type = response.headers.get("content-type")?.split(";")[0];
        if (!response.ok || !type?.startsWith("image/")) return null;
        const bytes = Buffer.from(await response.arrayBuffer());
        if (bytes.length === 0 || bytes.length > MAX_BYTES) return null;
        return [
          url,
          `data:${type};base64,${bytes.toString("base64")}`,
        ] as const;
      } catch {
        return null;
      }
    }),
  );
  return Object.fromEntries(entries.filter((entry) => entry !== null));
}
