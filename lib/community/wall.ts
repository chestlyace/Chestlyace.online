import type { PublicCommunityEvent, PublicScreen } from "./public";

// The wall of film frames (design.md §13.86): only pictures the owner ticked. Pure.

export const WALL_FROM = 8;
export const WALL_MOST = 48;
/** The number of frames across, by screen: a phone, from 760px, from 1200px. */
const ACROSS = [4, 8, 12] as const;
/** Fewer pictures than this at 12 across is a thin strip. */
const TWELVE_FROM = 36;

export type WallTile = {
  slug: string;
  title: string;
  picture: PublicScreen;
  size: "close" | "wide";
};

/** The ticked pictures, events taken in turn, none twice; empty under eight. */
export function wallTiles(
  events: readonly Pick<PublicCommunityEvent, "slug" | "title" | "screens">[],
): WallTile[] {
  const seen = new Set<string>();
  const reels = events.map((event) =>
    event.screens.flatMap((picture) => {
      if (!picture.wall || seen.has(picture.url)) return [];
      seen.add(picture.url);
      return [
        { slug: event.slug, title: event.title, picture, size: picture.wall },
      ];
    }),
  );
  const tiles: WallTile[] = [];
  for (let turn = 0; reels.some((reel) => turn < reel.length); turn++)
    for (const reel of reels) if (turn < reel.length) tiles.push(reel[turn]);
  return tiles.length < WALL_FROM ? [] : tiles.slice(0, WALL_MOST);
}

/** For each screen size, how many frames across and how many make full rows. */
export function wallRows(count: number): { across: number; shown: number }[] {
  return ACROSS.map((most) => {
    const across =
      [...ACROSS]
        .reverse()
        .find(
          (n) => n <= most && n <= count && (n < 12 || count >= TWELVE_FROM),
        ) ?? ACROSS[0];
    return { across, shown: Math.floor(count / across) * across };
  });
}
