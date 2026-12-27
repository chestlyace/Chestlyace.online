import type { WallFace } from "@/db/schema";
import type { PublicCommunityEvent, PublicScreen } from "./public";

// The wall of film frames (design.md §13.86): only what the owner chose. Pure.

export const WALL_FROM = 8;
export const WALL_MOST = 48;
/** The number of frames across, by screen: a phone, from 760px, from 1200px. */
const ACROSS = [4, 8, 12] as const;
/** Fewer frames than this at 12 across is a thin strip. */
const TWELVE_FROM = 36;

export type WallTile = {
  /** One picture can give several tiles. */
  key: string;
  slug: string;
  title: string;
  picture: PublicScreen;
  crop: WallFace;
};

/** The squares a picture gives the wall: its faces, else the old close or wide crop. */
export function wallCrops({
  wall,
  wallFaces,
  focusX,
  focusY,
}: Pick<PublicScreen, "wall" | "wallFaces" | "focusX" | "focusY">): WallFace[] {
  if (wallFaces.length > 0) return wallFaces;
  return wall
    ? [{ x: focusX, y: focusY, size: wall === "close" ? 0.35 : 0.9 }]
    : [];
}

/**
 * The faces the owner chose; empty under eight. An event gives the first face of every
 * picture, then the second ones, then the third. Each event is spread evenly over the
 * whole wall, so they stay mixed to the last row. No picture comes from two events.
 */
export function wallTiles(
  events: readonly Pick<PublicCommunityEvent, "slug" | "title" | "screens">[],
): WallTile[] {
  const seen = new Set<string>();
  const tiles = events.flatMap(({ slug, title, screens }, order) => {
    const pictures = screens.flatMap((picture) => {
      const crops = wallCrops(picture);
      if (crops.length === 0 || seen.has(picture.url)) return [];
      seen.add(picture.url);
      return [{ picture, crops }];
    });
    const most = Math.max(0, ...pictures.map(({ crops }) => crops.length));
    const own = Array.from({ length: most }, (_, turn) =>
      pictures.flatMap(({ picture, crops }): WallTile[] =>
        turn < crops.length
          ? [
              {
                key: `${turn} ${picture.url}`,
                slug,
                title,
                picture,
                crop: crops[turn],
              },
            ]
          : [],
      ),
    ).flat();
    return own.map((tile, index) => ({
      tile,
      order,
      place: (index + 0.5) / own.length,
    }));
  });
  if (tiles.length < WALL_FROM) return [];
  return tiles
    .sort((a, b) => a.place - b.place || a.order - b.order)
    .slice(0, WALL_MOST)
    .map(({ tile }) => tile);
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
