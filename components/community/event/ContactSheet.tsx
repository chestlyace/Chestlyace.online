"use client";

import { useEffect, useRef } from "react";
import type { EventPage } from "@/lib/community/screens";
import { AlbumLink, type EventWords } from "./parts";

// All the frames of an event on film (design.md §13.83). The button that opened it stays
// above it and closes it, so it is a region, not a dialog.
export function ContactSheet({
  id,
  page,
  current,
  seen,
  words,
  onChoose,
}: {
  id: string;
  page: EventPage;
  current: number;
  /** The screens that have been up: their pictures are in colour. */
  seen: ReadonlySet<number>;
  words: EventWords;
  onChoose: (index: number) => void;
}) {
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => sheet.current?.focus({ preventScroll: true }), []);
  return (
    <div
      ref={sheet}
      id={id}
      role="region"
      aria-label={words.sheetTitle}
      tabIndex={-1}
      className="absolute inset-0 z-10 overflow-y-auto overscroll-contain bg-[#0a0a0a] outline-none"
    >
      <div className="mx-auto grid max-w-[1240px] justify-items-start gap-3.5 pt-[84px] pr-6 pb-10 pl-3.5">
        <p
          aria-hidden="true"
          className="max-w-full font-[ui-monospace,Menlo,Consolas,monospace] text-base break-all text-[#d2d2d7]"
        >
          ~/community/{page.slug} $ <b className="text-white">ls</b>
        </p>
        <h2 className="max-w-full font-display text-[clamp(38px,9vw,80px)] leading-[0.88] break-words text-sun uppercase">
          {page.title}
        </h2>
        <AlbumLink album={page.album} />
        <ul className="mt-2 grid w-full grid-cols-3 gap-y-4 min-[760px]:grid-cols-5">
          {page.frames.map(({ src, position, label }, index) => (
            <li key={index}>
              <button
                type="button"
                aria-label={label}
                aria-current={index === current ? "true" : undefined}
                data-circled={index === current || undefined}
                data-lit={seen.has(index) || undefined}
                onClick={() => onChoose(index)}
                className="film-frame block w-full"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary, cut to the frame */}
                <img
                  src={src}
                  alt=""
                  className="film-picture aspect-3/2 w-full bg-[#262626] object-cover"
                  style={{ objectPosition: position }}
                />
                <span className="absolute bottom-[19px] left-2 rounded-[5px] bg-night/80 px-1.5 py-1 text-[13px] leading-none font-bold text-sun">
                  {index + 1}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
