import { badgeColours, type Badge } from "@/lib/community/badge";
import { focusPosition } from "@/lib/community/focus";
import { resizedUrl } from "@/lib/cloudinary";
import { cn } from "@/lib/cn";
import { weave } from "./marks";

// An event's badge (design.md §13.77): the card, with its strap and clip when it hangs.
// It fills the width it is given and everything on it scales with that width. The fonts
// come from lib/fontsCommunity.ts. Decorative: what holds it says what it is.

/** The picture half of a card that is 1 : 1.46. */
const PICTURE_RATIO = 1 / 0.73;

export function EventBadge({
  badge,
  strap = 0,
  mini = false,
  className,
}: {
  badge: Badge;
  /** How much strap shows above the card, in pixels. */
  strap?: number;
  /** For a list: no words, they would be too small to read. */
  mini?: boolean;
  className?: string;
}) {
  const colours = badgeColours(badge.style);
  const { picture } = badge;
  const pattern = (size: number) =>
    weave(colours.strap, colours.diamonds, colours.centres, size);
  return (
    <div aria-hidden="true" className={cn("relative", className)}>
      {strap > 0 && (
        <div className="relative mx-auto w-[18px]" style={{ height: strap }}>
          <div className="absolute inset-0" style={pattern(18)} />
          <div className="absolute -bottom-2 left-[2px] h-5 w-3.5 rounded-t-[4px] rounded-b-[7px] bg-linear-to-r from-[#8d948f] via-[#f1f4f2] to-[#8d948f]" />
        </div>
      )}
      <div
        className={cn(
          "@container relative aspect-[1/1.46] w-full overflow-hidden",
          // The hairline: a white card on a white page.
          mini
            ? "rounded-[5px] ring-1 ring-border"
            : "rounded-[12px] shadow-float-lifted ring-1 ring-black/8",
        )}
        style={{ background: colours.card, color: colours.text }}
      >
        <div
          className={cn(
            "absolute inset-x-0 top-0 grid place-items-center overflow-hidden",
            "bottom-1/2",
          )}
          style={pattern(mini ? 14 : 32)}
        >
          {picture ? (
            // eslint-disable-next-line @next/next/no-img-element -- Cloudinary, already sized
            <img
              src={resizedUrl(picture.url, mini ? 160 : 480)}
              alt=""
              draggable={false}
              loading="lazy"
              className="size-full object-cover"
              style={{ objectPosition: focusPosition(picture, PICTURE_RATIO) }}
            />
          ) : (
            badge.note &&
            !mini && (
              <span className="max-w-[86%] -rotate-4 bg-white px-[5cqw] pt-[2cqw] pb-[1cqw] text-center font-(family-name:--font-caveat-brush) text-[max(24px,15cqw)] leading-none break-words text-[#d8412b]">
                {badge.note}
              </span>
            )
          )}
        </div>
        {!mini && (
          <>
            <div className="absolute top-1.5 left-1/2 h-[7px] w-[26px] -translate-x-1/2 rounded-full bg-[#04200f]/75 ring-[1.5px] ring-white/70" />
            <div className="absolute inset-x-0 top-1/2 bottom-0 flex flex-col justify-between overflow-hidden px-[8cqw] pt-[8cqw] pb-[7px]">
              <span
                className={cn(
                  "min-h-0 overflow-hidden font-display leading-[0.88] break-words uppercase",
                  badge.name.length > 22
                    ? "text-[15cqw]"
                    : badge.name.length > 16
                      ? "text-[18cqw]"
                      : "text-[22cqw]",
                )}
              >
                {badge.name}
              </span>
              <span className="line-clamp-2 shrink-0 font-(family-name:--font-figtree) text-[max(13px,8cqw)] leading-[1.15] font-bold">
                {badge.date}
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
