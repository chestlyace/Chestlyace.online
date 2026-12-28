"use client";

import { ArrowUpRight, Images } from "lucide-react";
import type { ReactNode } from "react";
import { useLang } from "@/components/shared/LangProvider";
import type { Messages } from "@/content/messages";
import { ribbonColours } from "@/lib/community/badgeLook";
import type { EventPage, Opening } from "@/lib/community/screens";
import { NEW_TAB } from "@/lib/i18n/ui";
import { cn } from "@/lib/cn";

// Shared by the screens of an event (design.md §13.82–13.85).

export type EventWords = Messages["community"]["event"];

export const ICON = {
  "aria-hidden": true,
  strokeWidth: 1.8,
  className: "size-[22px] shrink-0",
} as const;

/** The black pattern of the screens without a photo. */
export const PATTERN = ["#171717", "#ffc928", "#141414"] as const;

/**
 * Bebas at `across`% of the page's width, `high`% of its height at most, up to `most`
 * pixels. Long text and long words are set smaller, so they stay on the screen.
 */
export function displaySize(
  text: string,
  { across, high, most }: { across: number; high: number; most: number },
): string {
  const longest = Math.max(...text.split(/\s+/).map((word) => word.length));
  const scale = Math.min(
    text.length <= 32 ? 1 : text.length <= 48 ? 0.75 : 0.55,
    // A capital of Bebas is about 0.4em wide; 88% of the width is for the words.
    88 / (longest * 0.42 * across),
  );
  return `max(26px, min(${(across * scale).toFixed(1)}cqw, ${(high * scale).toFixed(1)}cqh, ${Math.round(most * scale)}px))`;
}

export function Heading({
  as: Tag,
  children,
  size,
  className,
}: {
  as: "h1" | "h2";
  children: string;
  size: Parameters<typeof displaySize>[1];
  className?: string;
}) {
  return (
    <Tag
      className={cn(
        "max-w-full font-display leading-[0.88] break-words uppercase",
        className,
      )}
      style={{ fontSize: displaySize(children, size) }}
    >
      {children}
    </Tag>
  );
}

export const OPENING_SIZE = { across: 20, high: 24, most: 132 };

export const Tag = ({ children }: { children: ReactNode }) => (
  <p className="w-fit rounded-[7px] bg-sun px-3 py-2 text-[15px] leading-none font-extrabold text-ink">
    {children}
  </p>
);

export function AlbumLink({
  album,
  className,
}: {
  album: EventPage["album"];
  className?: string;
}) {
  const lang = useLang();
  return (
    album && (
      <a
        href={album.href}
        target="_blank"
        rel="noopener noreferrer"
        className={cn("pill pointer-events-auto bg-white text-ink", className)}
      >
        <Images {...ICON} />
        {album.label}
        <ArrowUpRight {...ICON} />
        <span className="sr-only"> ({NEW_TAB[lang]})</span>
      </a>
    )
  );
}

/** How the owner took part, in the ribbon's colours, and what they did there. */
export function TookPart({
  took,
  ground = "",
}: {
  took: Opening["took"];
  /** The colour behind it, where that is not black. */
  ground?: string;
}) {
  return (
    took && (
      <p className="flex max-w-full flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[17px] leading-[1.2] font-bold">
        <span
          className="event-took px-3 pt-[7px] pb-1 font-display text-2xl leading-none font-normal tracking-[0.02em] uppercase"
          style={ribbonColours(took.ribbon.kind, ground)}
        >
          {took.ribbon.text}
        </span>
        {took.role && (
          <span className="min-w-0 break-words">
            <span className="sr-only">, </span>
            {took.role}
          </span>
        )}
      </p>
    )
  );
}

/** The event's title, how the owner took part, and its date and place, on the screen that opens it. */
export function OpeningWords({
  opening,
  heading = null,
  line = null,
}: {
  opening: Opening;
  /** The owner's own words for this screen, in place of the title and the facts. */
  heading?: string | null;
  line?: string | null;
}) {
  const words = line ?? opening.facts;
  return (
    <>
      {heading ? (
        <>
          <h1 className="sr-only">{opening.title}</h1>
          <Heading as="h2" size={OPENING_SIZE} className="text-sun">
            {heading}
          </Heading>
        </>
      ) : (
        <Heading as="h1" size={OPENING_SIZE} className="text-sun">
          {opening.title}
        </Heading>
      )}
      <TookPart took={opening.took} />
      {words && <Line>{words}</Line>}
    </>
  );
}

export const Line = ({ children }: { children: ReactNode }) => (
  <p className="max-w-[44ch] text-[17px] leading-[1.4] font-medium break-words">
    {children}
  </p>
);
