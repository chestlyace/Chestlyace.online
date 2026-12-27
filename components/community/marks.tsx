import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

// The Community site's drawn marks (design.md §13.76): the woven pattern and the camera's
// focus brackets. Decorative.

const hex = (colour: string) => colour.replace("#", "%23");

/** Diamonds with a smaller one inside, tiled at `size` pixels on a ground colour. */
export function weave(
  ground: string,
  diamonds: string,
  centres: string,
  size: number,
): CSSProperties {
  const svg = `%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpath fill='${hex(diamonds)}' d='M16 5l11 11-11 11L5 16z'/%3E%3Cpath fill='${hex(centres)}' d='M16 11l5 5-5 5-5-5z'/%3E%3C/svg%3E`;
  return {
    background: `${ground} url("data:image/svg+xml,${svg}") center top / ${size}px ${size}px`,
  };
}

// Eight strokes, two for each corner.
const corners = (stroke: number): CSSProperties => {
  const line = "linear-gradient(currentColor 0 0)";
  const across = `26% ${stroke}px no-repeat`;
  const down = `${stroke}px 26% no-repeat`;
  return {
    background: ["0 0", "100% 0", "0 100%", "100% 100%"]
      .flatMap((corner) => [
        `${line} ${corner} / ${across}`,
        `${line} ${corner} / ${down}`,
      ])
      .join(", "),
  };
};

/** Four corners around a point, with a darker line behind so they read on any picture. */
export function FocusBrackets({
  x,
  y,
  size = 44,
  leaving = false,
  className,
}: {
  /** 0 to 1 across and down the box they are placed in. */
  x: number;
  y: number;
  /** In pixels, or a share of the box's height: "26%". */
  size?: number | `${number}%`;
  /** On its way out (`.focus-lock`). */
  leaving?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      data-leaving={leaving || undefined}
      className={cn("pointer-events-none absolute", className)}
      style={
        typeof size === "number"
          ? {
              left: `calc(${x * 100}% - ${size / 2}px)`,
              top: `calc(${y * 100}% - ${size / 2}px)`,
              width: size,
              height: size,
            }
          : {
              left: `${x * 100}%`,
              top: `${y * 100}%`,
              height: size,
              aspectRatio: 1,
              translate: "-50% -50%",
            }
      }
    >
      <span
        className="absolute -inset-px text-[#04200f]/60"
        style={corners(4.5)}
      />
      <span className="absolute inset-0 text-[#ffc928]" style={corners(2.5)} />
    </span>
  );
}
