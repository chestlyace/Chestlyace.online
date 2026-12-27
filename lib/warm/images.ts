// Cloudinary makes each size of a picture the first time someone asks for it, and keeps
// it. So that a page's first visitor doesn't wait for that, the server asks first
// (issue #176).
//
// `f_auto` serves a different file to different browsers, and Cloudinary keeps one per
// group: Chromium browsers (AVIF), Firefox (AVIF, kept apart) and Safari (JPEG XL). Each
// is asked for as that browser would. A HEAD request is enough: Cloudinary makes the file
// without sending it.
const BROWSERS = [
  {
    "user-agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
  },
  {
    "user-agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0",
    accept:
      "image/avif,image/webp,image/png,image/svg+xml,image/*;q=0.8,*/*;q=0.5",
  },
  {
    "user-agent":
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
    accept:
      "image/webp,image/avif,image/jxl,image/heic,image/heic-sequence,video/*;q=0.8,image/png,image/svg+xml,image/*;q=0.8,*/*;q=0.5",
  },
] as const;

/** Requests in flight at once. */
const CONCURRENCY = 6;

/** What this server process has asked for, so saving an event twice is free. */
const asked = new Set<string>();

export type Warmed = { warmed: number; failed: number };

/** Asks Cloudinary for each address as each browser group; never throws. */
export async function warmImages(
  urls: readonly string[],
  fetcher: typeof fetch = fetch,
): Promise<Warmed> {
  const jobs = urls.flatMap((url) =>
    BROWSERS.map((headers, browser) => ({
      url,
      headers,
      key: `${browser} ${url}`,
    })),
  );
  const result: Warmed = { warmed: 0, failed: 0 };
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const { url, headers, key } = jobs[next++];
      // Marked before it is asked for: two saves in a row don't ask twice.
      if (asked.has(key)) continue;
      asked.add(key);
      const ready = await fetcher(url, {
        method: "HEAD",
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(30_000),
      }).then(
        (response) => response.ok,
        () => false,
      );
      if (ready) result.warmed++;
      else {
        // The next save tries it again.
        asked.delete(key);
        result.failed++;
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return result;
}
