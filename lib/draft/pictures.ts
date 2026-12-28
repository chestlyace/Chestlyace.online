import { MAX_FACE_BYTES } from "@/lib/rekognition";

// The small copies of the owner's pictures that the draft sends to AWS (D101,
// docs/content-schema.md §5b, rule 9). They come from this site's own Cloudinary account
// and nowhere else, and the original is never fetched: only a JPEG made from it, which
// carries nothing the camera wrote.

const HOST = "https://res.cloudinary.com";
/** What an uploaded picture's address looks like after the account's name. */
const STORED =
  /^\/image\/upload\/(?:f_auto,q_auto\/)?(v\d+\/(?:[\w-]+\/)*[\w-]+\.[a-z]+)$/;

/** The address of a JPEG copy, `side` pixels at most; null for any other address. */
export function copyAddress(
  url: string,
  account: string | undefined,
  side: number,
): string | null {
  if (!account?.trim()) return null;
  const own = `${HOST}/${account.trim()}`;
  // Compared as text: nothing to decode, no user name, port, query or "..".
  const stored = url.startsWith(`${own}/`)
    ? STORED.exec(url.slice(own.length))?.[1]
    : undefined;
  return stored
    ? `${own}/image/upload/c_limit,w_${side},h_${side},f_jpg,q_85/${stored}`
    : null;
}

export type LoadPicture = (
  address: string,
  signal?: AbortSignal,
) => Promise<Uint8Array | null>;

const TIMEOUT = 20_000;

/** The copy's bytes; null when it can't be read. Throws only when it was cancelled. */
export const loadPicture: LoadPicture = async (address, signal) => {
  const timeout = AbortSignal.timeout(TIMEOUT);
  try {
    const response = await fetch(address, {
      cache: "no-store",
      redirect: "error",
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    if (
      !response.ok ||
      !response.headers.get("content-type")?.startsWith("image/jpeg") ||
      Number(response.headers.get("content-length") ?? 0) > MAX_FACE_BYTES
    )
      return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    return bytes.length > 0 && bytes.length <= MAX_FACE_BYTES ? bytes : null;
  } catch {
    signal?.throwIfAborted();
    return null;
  }
};
