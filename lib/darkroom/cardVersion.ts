import type { Print } from "./data";

// Apart from meta.ts, so the admin's Share screen can use it without the dictionaries.

/** Where a page's card is; the invitation's has a folder of its own (proxy.ts). */
export const cardPath = (print: { code: string } | null) =>
  `/${print?.code ?? "invite"}/og.png`;

export const CARD = { width: 1200, height: 630 };

/** A short fingerprint of what the card draws: a changed card gets a new address. */
export function cardVersion(print: Print | null): string {
  const text = print ? `${print.text}\n${print.photoUrl ?? ""}` : "invite";
  let hash = 5381;
  for (const char of text) hash = ((hash * 33) ^ char.codePointAt(0)!) >>> 0;
  return hash.toString(36);
}
