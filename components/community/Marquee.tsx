import { cn } from "@/lib/cn";

/** Enough words in each half to be wider than any screen. */
const AT_LEAST = 16;

// The cities (design.md §13.86), solid and outlined in turn, in an endless line. Two equal
// halves, so the loop has no seam. Decorative.
export function Marquee({ words }: { words: readonly string[] }) {
  if (words.length === 0) return null;
  let times = Math.ceil(AT_LEAST / words.length);
  // An even number, so solid and outlined still alternate where the halves meet.
  if ((times * words.length) % 2) times += 1;
  const half = Array.from({ length: times }, () => words).flat();
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden bg-sun pt-4 pb-2.5 text-ink"
    >
      <div className="marquee-track">
        {[...half, ...half].map((word, index) => (
          <span
            key={index}
            className={cn(
              "pr-[0.35em] font-display text-[clamp(54px,12vw,110px)] leading-[0.95] whitespace-nowrap uppercase",
              index % 2 === 1 &&
                "text-transparent [-webkit-text-stroke:2px_var(--color-ink)]",
            )}
          >
            {word}
          </span>
        ))}
      </div>
    </div>
  );
}
