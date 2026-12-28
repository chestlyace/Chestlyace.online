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

/** A certificate with its rosette, on the 24 grid of the other icons. */
export const CertificateIcon = ({ className }: { className?: string }) => (
  <svg
    aria-hidden="true"
    viewBox="8 9.5 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path d="M18 26h-6a2 2 0 0 1-2-2V14a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5M14.5 17h9M14.5 21h4" />
    <circle cx="26" cy="23" r="3" />
    <path d="M24 26v5l2-1.5 2 1.5v-5" />
  </svg>
);

/** On a badge whose event has a certificate (design.md §13.88): over its top right corner. */
export const Seal = () => (
  <span
    data-seal=""
    className="pointer-events-none absolute -top-[6.9cqw] -right-[6.9cqw] z-10 grid size-[31cqw] place-items-center text-ink drop-shadow-[0_2px_3px_rgb(0_0_0/0.4)]"
  >
    <svg viewBox="0 0 40 40" className="col-start-1 row-start-1 size-full">
      <path
        fill="#ffc928"
        d="M20 1l4.3 3.9 5.7-1 1.9 5.5 5.5 1.9-1 5.7L40 20l-3.6 3 1 5.7-5.5 1.9-1.9 5.5-5.7-1L20 39l-4.3-3.9-5.7 1-1.9-5.5-5.5-1.9 1-5.7L0 20l3.6-3-1-5.7 5.5-1.9 1.9-5.5 5.7 1z"
      />
    </svg>
    <CertificateIcon className="col-start-1 row-start-1 size-[60%] [stroke-width:2.6]" />
  </span>
);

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
        className="absolute -inset-px text-[#0a0a0a]/60"
        style={corners(4.5)}
      />
      <span className="absolute inset-0 text-[#ffc928]" style={corners(2.5)} />
    </span>
  );
}
