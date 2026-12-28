import type { BadgeImage, CommunityPart } from "@/db/schema";

// A badge's colours and what is on it (design.md §13.77). Apart from badge.ts, which knows
// both languages' words, so the home page's browser code stays small. Pure.

/** The nine colour sets: strap, pattern diamonds, pattern centres, card, text. */
export const BADGE_SETS = [
  ["#1668c7", "#ffffff", "#1668c7", "#ffc928", "#0a1f13"],
  ["#f58220", "#0a1f13", "#f58220", "#0b4a2a", "#ffffff"],
  ["#6b2f91", "#ffc928", "#6b2f91", "#ffffff", "#0a1f13"],
  ["#2a2fb0", "#ffffff", "#d8412b", "#cf3c27", "#ffffff"],
  ["#ffc928", "#0b4a2a", "#ffc928", "#ffffff", "#0a1f13"],
  ["#d8412b", "#ffc928", "#d8412b", "#ffc928", "#0a1f13"],
  ["#1c7a45", "#fff3bf", "#04200f", "#fff3bf", "#0a1f13"],
  ["#04200f", "#ffc928", "#d8412b", "#1c7a45", "#ffffff"],
  ["#fff3bf", "#d8412b", "#0b4a2a", "#0b4a2a", "#fff3bf"],
] as const;

export type BadgeColours = {
  strap: string;
  diamonds: string;
  centres: string;
  card: string;
  text: string;
};

export function badgeColours(style: number): BadgeColours {
  const [strap, diamonds, centres, card, text] =
    BADGE_SETS[style - 1] ?? BADGE_SETS[0];
  return { strap, diamonds, centres, card, text };
}

/** How the owner took part, in the page's language. */
export type Ribbon = { kind: CommunityPart; text: string };

const SUN = "#ffc928";
const INK = "#141414";

/** On a card that is yellow itself, or on a yellow page, the yellow one is black. */
export function ribbonColours(kind: Ribbon["kind"], behind: string) {
  if (kind !== "volunteer") return { background: "#ffffff", color: INK };
  return behind === SUN
    ? { background: INK, color: SUN }
    : { background: SUN, color: INK };
}

export type Badge = {
  name: string;
  date: string;
  style: number;
  /** The badge's own picture, else the first screen's, else null: the pattern. */
  picture: BadgeImage | null;
  /** Handwritten where the picture would be; null when there is one. */
  note: string | null;
  ribbon: Ribbon | null;
};
