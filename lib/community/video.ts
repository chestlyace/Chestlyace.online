// The videos an event may show (docs/content-schema.md §5a): a YouTube or Vimeo link the
// server can read an id from. The player's address is built from that id, never from the
// typed text. Pure: safe for the browser.

export type Video = {
  provider: "youtube" | "vimeo";
  id: string;
  /** An unlisted Vimeo video needs the second part of its address too. */
  hash?: string;
};

const YOUTUBE_ID = /^[\w-]{11}$/;
const VIMEO_ID = /^\d{6,12}$/;
const VIMEO_HASH = /^[0-9a-f]{6,20}$/i;

export function parseVideoUrl(value: string): Video | null {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.replace(/^(www|m)\./, "");
  const parts = url.pathname.split("/").filter(Boolean);

  if (host === "youtube.com" || host === "youtu.be") {
    let id: string | null | undefined;
    if (host === "youtu.be") id = parts[0];
    else if (parts[0] === "watch") id = url.searchParams.get("v");
    else if (["shorts", "embed", "live"].includes(parts[0])) id = parts[1];
    return id && YOUTUBE_ID.test(id) ? { provider: "youtube", id } : null;
  }

  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const [id, inPath] = host === "vimeo.com" ? parts : parts.slice(1);
    if (host === "player.vimeo.com" && parts[0] !== "video") return null;
    if (!id || !VIMEO_ID.test(id)) return null;
    const hash = inPath ?? url.searchParams.get("h") ?? undefined;
    if (hash === undefined) return { provider: "vimeo", id };
    return VIMEO_HASH.test(hash) ? { provider: "vimeo", id, hash } : null;
  }
  return null;
}

/** The privacy-friendly player, opened only after the visitor's tap (design.md §13.85). */
export function playerUrl({ provider, id, hash }: Video): string {
  if (provider === "youtube")
    return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
  return `https://player.vimeo.com/video/${id}?dnt=1&autoplay=1${hash ? `&h=${hash}` : ""}`;
}

/** The video's own page. */
export function watchUrl({ provider, id, hash }: Video): string {
  return provider === "youtube"
    ? `https://www.youtube.com/watch?v=${id}`
    : `https://vimeo.com/${id}${hash ? `/${hash}` : ""}`;
}
