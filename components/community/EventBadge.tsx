import {
  badgeColours,
  ribbonColours,
  type Badge,
  type BadgeColours,
  type Ribbon as RibbonWord,
} from "@/lib/community/badgeLook";
import { focusPosition } from "@/lib/community/focus";
import { resizedUrl } from "@/lib/cloudinary";
import { BADGE_WIDTH } from "@/lib/community/imageWidths";
import { cn } from "@/lib/cn";
import { Seal, weave } from "./marks";

// An event's badge (design.md §13.77): the card, with its strap and clip when it hangs.
// It fills the width it is given and everything on it scales with that width. The fonts
// come from lib/fontsCommunity.ts. Decorative: what holds it says what it is.

/**
 * The woven strap and its metal clip, hanging from the middle of the top of a positioned
 * box, down to a card `length` pixels below.
 */
export function Strap({
  length,
  colours: { strap, diamonds, centres },
  scale = 1,
}: {
  length: number;
  colours: Pick<BadgeColours, "strap" | "diamonds" | "centres">;
  scale?: number;
}) {
  return (
    <span aria-hidden="true">
      <span
        className="absolute top-0 left-1/2 -ml-[9px] w-[18px]"
        style={{
          height: length,
          transform: `scaleX(${scale})`,
          ...weave(strap, diamonds, centres, 18),
        }}
      />
      <span
        className="absolute left-1/2 -ml-[7px] h-5 w-3.5 rounded-t-[4px] rounded-b-[7px] bg-linear-to-r from-[#8d948f] via-[#f1f4f2] to-[#8d948f]"
        style={{ top: length - 12, transform: `scale(${scale})` }}
      />
    </span>
  );
}

/** The hole the clip goes through. */
export const Slot = () => (
  <span
    aria-hidden="true"
    className="absolute top-1.5 left-1/2 h-[7px] w-[26px] -translate-x-1/2 rounded-full bg-[#0a0a0a]/75 ring-[1.5px] ring-white/70"
  />
);

/** The last badge of the rack, for whoever comes next (design.md §13.77). */
export function BlankBadge({ text, next }: { text: string; next: string }) {
  // "événement" is wider than any word of the English.
  const longest = Math.max(...text.split(/\s+/).map((word) => word.length));
  return (
    <span className="@container relative flex aspect-[1/1.46] w-full flex-col justify-between overflow-hidden rounded-[12px] bg-sun pb-[7px] text-ink shadow-float-lifted">
      <Slot />
      <span
        className={cn(
          "px-[8%] pt-[26px] font-hand leading-[0.95]",
          longest > 7 ? "text-[21cqw]" : "text-[max(24px,27cqw)]",
        )}
      >
        {text}
      </span>
      <span className="px-[8%] text-[max(13px,8cqw)] font-bold">{next}</span>
    </span>
  );
}

// The pinked lower edge: twelve and a half teeth.
const PINKED = `polygon(0 0, 100% 0, ${Array.from(
  { length: 25 },
  (_, i) => `${100 - i * 4}% ${i % 2 ? 100 : 86}%`,
).join(", ")}, 0 100%)`;

/**
 * How the owner took part (design.md §13.77), hanging from under a card. It goes before
 * the card in a box with the card's width, `@container`, and leaves the card's bottom.
 */
export function Ribbon({
  ribbon: { kind, text },
  card,
  mini = false,
}: {
  ribbon: RibbonWord;
  /** The card's colour. */
  card: string;
  mini?: boolean;
}) {
  // Bebas is about 0.42em a letter, and 82% of the card is for the word. An accent on a
  // capital needs some height too, or it goes under the card.
  const accented = /[À-ÿ]/.test(text);
  const size =
    text.length > 9 || accented
      ? Math.min(16.1, 82 / (text.length * 0.42))
      : 19;
  const { background, color } = ribbonColours(kind, card);
  return (
    <span
      aria-hidden="true"
      data-ribbon=""
      className="absolute top-[calc(100%-4.2cqw)] left-1/2 grid h-[24.2cqw] w-max min-w-[88cqw] -translate-x-1/2 justify-items-center px-[2cqw] font-display tracking-[0.02em] whitespace-nowrap uppercase"
      style={{
        background: `linear-gradient(180deg, rgb(0 0 0 / 0.42), transparent 32%), repeating-linear-gradient(90deg, rgb(255 255 255 / 0.12) 0 1px, transparent 1px 3px), ${background}`,
        color,
        clipPath: PINKED,
      }}
    >
      {!mini && (
        <span
          className={cn(
            "grid items-center leading-none",
            accented ? "h-[30.6cqw]" : "h-[28.6cqw]",
          )}
          style={{ fontSize: `max(13px, ${size.toFixed(1)}cqw)` }}
        >
          {text}
        </span>
      )}
    </span>
  );
}

/** The picture half of a card that is 1 : 1.46. */
const PICTURE_RATIO = 1 / 0.73;

export function EventBadge({
  badge,
  strap = 0,
  mini = false,
  seal = false,
  width = BADGE_WIDTH,
  className,
}: {
  badge: Badge;
  /** How much strap shows above the card, in pixels. */
  strap?: number;
  /** For a list: no words, they would be too small to read. */
  mini?: boolean;
  /** Its event has a certificate on the site. */
  seal?: boolean;
  /** The picture's width when the badge is drawn large: it loads over the usual one. */
  width?: number;
  className?: string;
}) {
  const colours = badgeColours(badge.style);
  const { picture } = badge;
  // One long word must fit on its line.
  const longest = Math.max(...badge.name.split(/\s+/).map((w) => w.length));
  const pattern = (size: number) =>
    weave(colours.strap, colours.diamonds, colours.centres, size);
  return (
    <div aria-hidden="true" className={cn("relative", className)}>
      {strap > 0 && (
        <div className="relative" style={{ height: strap }}>
          <Strap length={strap} colours={colours} />
        </div>
      )}
      {/* The ribbon hangs out of the card, so the card's own box is one further in. */}
      <div className="@container relative aspect-[1/1.46] w-full">
        {badge.ribbon && (
          <Ribbon ribbon={badge.ribbon} card={colours.card} mini={mini} />
        )}
        <div
          className={cn(
            "absolute inset-0 overflow-hidden",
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
            {picture
              ? [
                  mini ? 160 : BADGE_WIDTH,
                  ...(width > BADGE_WIDTH ? [width] : []),
                ]
                  .map((size) => resizedUrl(picture.url, size))
                  .map((src, index) => (
                    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary, already sized
                    <img
                      key={src}
                      src={src}
                      alt=""
                      draggable={false}
                      loading={index === 0 ? "lazy" : "eager"}
                      className="absolute inset-0 size-full object-cover"
                      style={{
                        objectPosition: focusPosition(picture, PICTURE_RATIO),
                      }}
                    />
                  ))
              : badge.note &&
                !mini && (
                  <span
                    className={cn(
                      "max-w-[86%] -rotate-4 bg-white px-[5cqw] pt-[2cqw] pb-[1cqw] text-center font-(family-name:--font-caveat-brush) text-[max(24px,15cqw)] leading-none break-words text-[#d8412b]",
                      // Ribbons make small phones' badges smaller; the letters stay 24px.
                      badge.ribbon &&
                        "@max-[104px]:max-w-[94%] @max-[104px]:px-[3cqw] @max-[104px]:leading-[0.88]",
                    )}
                  >
                    {badge.note}
                  </span>
                )}
          </div>
          {!mini && (
            <>
              <Slot />
              <div className="absolute inset-x-0 top-1/2 bottom-0 flex flex-col justify-between overflow-hidden px-[8cqw] pt-[8cqw] pb-[7px]">
                <span
                  className={cn(
                    "min-h-0 overflow-hidden font-display leading-[0.88] break-words uppercase",
                    badge.name.length > 22 || longest > 11
                      ? "text-[15cqw]"
                      : badge.name.length > 16 || longest > 9
                        ? "text-[16cqw]"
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
        {seal && !mini && <Seal />}
      </div>
    </div>
  );
}
