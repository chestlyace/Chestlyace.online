import { placeholderUrl, resizedUrl } from "../cloudinary.ts";
import {
  EVENT_HERO_WIDTHS,
  EVENT_TILE_WIDTHS,
  PICTURE_LIGHTBOX_WIDTHS,
  PICTURE_TILE_WIDTHS,
} from "./eventImageWidths.ts";

// Cloudinary makes each size of an image the first time someone asks for it, and
// keeps it. So the first visitor after an event is saved doesn't wait for that, the
// server asks for every size the event's pages use, once, as soon as it is saved.
//
// `f_auto` serves a different file to different browsers, and Cloudinary keeps one
// per group: Chromium browsers (AVIF), Firefox (AVIF, kept apart) and Safari (JPEG
// XL). Each is asked for as that browser would. A HEAD request is enough: Cloudinary
// makes the file without sending it.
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

/** Requests in flight at once: Cloudinary makes each file in a fraction of a second. */
const CONCURRENCY = 6;

/** What this server process has already warmed, so saving an event twice is free. */
const warmed = new Set<string>();

type EventImages = {
  coverUrl: string;
  images: readonly { url: string }[];
};

/** Every address an event's pages ask Cloudinary for: hero, tiles, lightbox, blurs. */
export function eventImageUrls(event: EventImages): string[] {
  const sized = (url: string, widths: readonly number[]) => [
    ...widths.map((width) => resizedUrl(url, width)),
    placeholderUrl(url),
  ];
  const urls = [
    ...sized(event.coverUrl, [...EVENT_HERO_WIDTHS, ...EVENT_TILE_WIDTHS]),
    ...event.images.flatMap((image) =>
      sized(image.url, [...PICTURE_TILE_WIDTHS, ...PICTURE_LIGHTBOX_WIDTHS]),
    ),
  ];
  // Only Cloudinary addresses: anything else is served as it is.
  return [
    ...new Set(
      urls.filter(
        (url): url is string =>
          url !== null && url.startsWith("https://res.cloudinary.com/"),
      ),
    ),
  ];
}

/** Asks Cloudinary for each address as each browser group; never throws. */
export async function warmImages(
  urls: readonly string[],
  fetcher: typeof fetch = fetch,
): Promise<{ warmed: number; failed: number }> {
  const jobs = urls
    .flatMap((url) =>
      BROWSERS.map((headers, browser) => ({
        url,
        headers,
        key: `${browser} ${url}`,
      })),
    )
    .filter((job) => !warmed.has(job.key));
  let done = 0;
  let failed = 0;
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const job = jobs[next++];
      try {
        const response = await fetcher(job.url, {
          method: "HEAD",
          headers: job.headers,
          cache: "no-store",
          signal: AbortSignal.timeout(30_000),
        });
        if (response.ok) {
          warmed.add(job.key);
          done++;
        } else failed++;
      } catch {
        failed++;
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return { warmed: done, failed };
}

/** The warm-up for one saved `photo_events` row, as the admin API returns it. */
export async function warmEvent(row: Record<string, unknown>) {
  const coverUrl = typeof row.coverUrl === "string" ? row.coverUrl : null;
  const images = Array.isArray(row.images)
    ? row.images.filter(
        (image): image is { url: string } => typeof image?.url === "string",
      )
    : [];
  if (!coverUrl) return { warmed: 0, failed: 0 };
  return warmImages(eventImageUrls({ coverUrl, images }));
}
