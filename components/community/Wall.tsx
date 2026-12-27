import { Link } from "@/components/shared/Link";
import { tileImage } from "@/lib/community/crop";
import { WALL_WIDTHS } from "@/lib/community/imageWidths";
import { eventPath } from "@/lib/community/paths";
import { wallRows, type WallTile } from "@/lib/community/wall";
import { cn } from "@/lib/cn";
import { format } from "@/lib/i18n/format";
import { WallFrames } from "./WallFrames";
import { WallPicture } from "./WallPicture";

/** The frames somebody already circled. */
const CIRCLED = new Set([1, 4, 11, 18, 26, 36]);

const COLUMNS = {
  phone: { 4: "grid-cols-4" } as Record<number, string>,
  tablet: {
    4: "min-[760px]:grid-cols-4",
    8: "min-[760px]:grid-cols-8",
  } as Record<number, string>,
  desktop: {
    4: "min-[1200px]:grid-cols-4",
    8: "min-[1200px]:grid-cols-8",
    12: "min-[1200px]:grid-cols-12",
  } as Record<number, string>,
};

// The people in the room (design.md §13.86), as frames on film, in full rows only.
export function Wall({
  tiles,
  title,
  text,
  open,
}: {
  tiles: readonly WallTile[];
  title: string;
  text: string;
  /** "Open {title}" */
  open: string;
}) {
  if (tiles.length === 0) return null;
  const [phone, tablet, desktop] = wallRows(tiles.length);
  const sizes = `(min-width: 1200px) ${100 / desktop.across}vw, (min-width: 760px) ${100 / tablet.across}vw, ${100 / phone.across}vw`;
  return (
    <section aria-labelledby="wall" className="overflow-hidden bg-coal pt-11">
      <header className="mx-auto max-w-[1240px] px-[18px] pb-6 min-[760px]:px-10 min-[760px]:pt-5 min-[760px]:pb-9">
        <h2
          id="wall"
          className="font-display text-[clamp(62px,17vw,170px)] leading-[0.88] text-balance break-words text-sun uppercase"
        >
          {title}
        </h2>
        <p className="mt-3 max-w-[40ch] text-[17px] font-medium">{text}</p>
      </header>
      <WallFrames
        className={cn(
          "grid gap-y-3 bg-[#0a0a0a] py-3",
          COLUMNS.phone[phone.across],
          COLUMNS.tablet[tablet.across],
          COLUMNS.desktop[desktop.across],
        )}
      >
        {tiles.map((tile, index) => {
          const [small, large] = WALL_WIDTHS.map((width) =>
            tileImage(tile.picture, tile.size, width),
          );
          return (
            <li
              key={tile.picture.url}
              className={cn(
                index < phone.shown ? "block" : "hidden",
                index < tablet.shown
                  ? "min-[760px]:block"
                  : "min-[760px]:hidden",
                index < desktop.shown
                  ? "min-[1200px]:block"
                  : "min-[1200px]:hidden",
              )}
            >
              <Link
                href={eventPath(tile.slug)}
                prefetch={false}
                aria-label={format(open, { title: tile.title })}
                data-circled={CIRCLED.has(index) ? "" : undefined}
                className="film-frame block"
              >
                <WallPicture
                  src={small.src}
                  srcSet={`${small.src} ${WALL_WIDTHS[0]}w, ${large.src} ${WALL_WIDTHS[1]}w`}
                  sizes={sizes}
                  position={small.position}
                />
              </Link>
            </li>
          );
        })}
      </WallFrames>
    </section>
  );
}
