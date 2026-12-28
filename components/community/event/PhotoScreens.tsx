"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  byView,
  focusInBox,
  focusPosition,
  framePixels,
} from "@/lib/community/focus";
import { PHOTO_SHARE, screenImage } from "@/lib/community/frames";
import type { EventScreen, EventPage } from "@/lib/community/screens";
import { placeholderUrl } from "@/lib/cloudinary";
import { cn } from "@/lib/cn";
import { FocusBrackets } from "../marks";
import { AlbumLink, Heading, Line, OpeningWords, Tag, TookPart } from "./parts";

// The photo and quote screens (design.md §13.82).

type PhotoOf<K> = Extract<EventScreen, { kind: K }>;
export type View = { width: number; height: number };

/** What the page tells a screen about its picture. */
export type PictureState = {
  /** The page's size; null until it is measured. */
  view: View | null;
  /** It has been on the screen. */
  seen: boolean;
  /** Its picture may load. */
  wanted: boolean;
  /** Its blurred copy may show. */
  near: boolean;
  /** Nothing over 1100 wide. */
  small: boolean;
  still: boolean;
  onLoaded: () => void;
  /** It is wider than the screen, so there is more to see. */
  onPannable: () => void;
};

const DRIFT = 2400;
const PANS = 80;

/** A picture that covers its area, placed on its people, to pan sideways. */
function Picture({
  picture,
  share,
  half = false,
  state,
  className,
}: {
  picture: PhotoOf<"photo">["picture"];
  /** Its share of the page's height, and whether it takes the left half from 760px. */
  share: number;
  half?: boolean;
  state: PictureState;
  className: string;
}) {
  const { view, seen, wanted, near, small, still } = state;
  const pan = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  /** The file the browser chose, for its copy in colour. */
  const [chosen, setChosen] = useState("");
  const ratio = picture.width / picture.height;
  const beside = half && view !== null && view.width >= 760;
  const area = view && {
    width: beside ? view.width / 2 : view.width,
    height: beside ? view.height : view.height * share,
  };
  const wide = area ? Math.max(area.width, area.height * ratio) : 0;
  const boxRatio = area ? wide / area.height : null;
  const at = boxRatio ? focusInBox(picture, boxRatio) : null;

  // Loaded before React was listening.
  const { onLoaded, onPannable } = state;
  const done = () => {
    setLoaded(true);
    setChosen(image.current?.currentSrc ?? "");
    onLoaded();
  };
  useEffect(() => {
    if (wanted && image.current?.complete && image.current.naturalWidth > 0)
      done();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when it may load
  }, [wanted]);

  // It drifts to its people once, then it is the visitor's to pan.
  const drifted = useRef(false);
  const span = area?.width ?? 0;
  // Its view, where it is placed by another spot than the brackets'.
  const viewed = byView(picture);
  const target = boxRatio
    ? focusInBox(viewed, boxRatio).x * wide - span / 2
    : 0;
  const most = wide - span;
  useEffect(() => {
    const box = pan.current;
    if (!box || most < 1) return;
    const end = Math.min(most, Math.max(0, target));
    if (still || drifted.current) {
      box.scrollLeft = end;
      if (seen && !drifted.current && most > PANS) onPannable();
      if (seen) drifted.current = true;
      return;
    }
    const start = Math.min(
      most,
      Math.max(0, end + (end > most / 2 ? -1 : 1) * Math.min(130, most * 0.4)),
    );
    box.scrollLeft = start;
    if (!seen) return;
    drifted.current = true;
    if (most > PANS) onPannable();
    let frame = 0;
    const from = performance.now();
    const stop = () => cancelAnimationFrame(frame);
    const move = (now: number) => {
      const part = Math.min(1, Math.max(0, (now - from) / DRIFT));
      box.scrollLeft = start + (end - start) * (1 - (1 - part) ** 3);
      if (part < 1) frame = requestAnimationFrame(move);
    };
    frame = requestAnimationFrame(move);
    const key = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") stop();
    };
    box.addEventListener("pointerdown", stop);
    box.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("keydown", key);
    return () => {
      stop();
      box.removeEventListener("pointerdown", stop);
      box.removeEventListener("wheel", stop);
      window.removeEventListener("keydown", key);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onPannable only counts
  }, [seen, still, most, target]);

  const blur = near ? placeholderUrl(picture.url) : null;
  const sized = screenImage(picture, { small, share, half });
  const position = boxRatio
    ? focusPosition(viewed, boxRatio)
    : `${viewed.focusX * 100}% ${viewed.focusY * 100}%`;
  return (
    <div
      ref={pan}
      data-pan=""
      tabIndex={-1}
      className={cn(
        "flex [scrollbar-width:none] overflow-x-auto overflow-y-hidden overscroll-x-contain outline-none [&::-webkit-scrollbar]:hidden",
        className,
      )}
    >
      <div
        className="event-photo relative h-full min-w-full shrink-0 overflow-hidden bg-coal bg-cover"
        style={{
          aspectRatio: ratio,
          backgroundImage: blur ? `url("${blur}")` : undefined,
          backgroundPosition: position,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary, already sized */}
        <img
          ref={image}
          {...(wanted && sized)}
          alt={picture.alt}
          draggable={false}
          onLoad={done}
          // A picture that fails must not hold the next one back.
          onError={onLoaded}
          className="event-picture absolute inset-0 size-full object-cover"
          style={{ objectPosition: position }}
        />
        {!wanted && (
          <noscript>
            {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary, already sized */}
            <img
              {...sized}
              alt=""
              loading="lazy"
              className="absolute inset-0 size-full object-cover"
              style={{ objectPosition: position }}
            />
          </noscript>
        )}
        {seen && chosen && !still && at && (
          // eslint-disable-next-line @next/next/no-img-element -- the file under it
          <img
            src={chosen}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="event-colour absolute inset-0 size-full object-cover"
            style={
              {
                objectPosition: position,
                "--focus": `${at.x * 100}% ${at.y * 100}%`,
              } as CSSProperties
            }
          />
        )}
        {seen && loaded && at && area && (
          <FocusBrackets
            x={at.x}
            y={at.y}
            size={framePixels(picture.focusSize, wide / ratio, area)}
            className="event-lock"
          />
        )}
      </div>
    </div>
  );
}

export function PhotoScreen({
  screen,
  album,
  state,
}: {
  screen: PhotoOf<"photo">;
  album: EventPage["album"];
  state: PictureState;
}) {
  const { opening, tag, heading, line } = screen;
  return (
    <>
      <Picture
        picture={screen.picture}
        share={PHOTO_SHARE}
        state={state}
        className="absolute inset-x-0 top-0 bottom-[17%]"
      />
      {state.seen && !state.still && (
        <div
          aria-hidden="true"
          className="event-thirds pointer-events-none absolute inset-x-0 top-0 bottom-[17%]"
        />
      )}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-[48%] bottom-0 bg-linear-to-b from-night/0 via-night/72 via-[42%] to-night to-[69%]"
      />
      <div className="event-words pointer-events-none absolute inset-x-0 bottom-0 max-w-[1000px]">
        {tag && <Tag>{tag}</Tag>}
        {opening ? (
          <OpeningWords opening={opening} heading={heading} line={line} />
        ) : (
          <>
            {heading && (
              <Heading as="h2" size={{ across: 14.5, high: 20, most: 112 }}>
                {heading}
              </Heading>
            )}
            {line && <Line>{line}</Line>}
          </>
        )}
        {opening && <AlbumLink album={album} className="mt-2" />}
      </div>
    </>
  );
}

export function QuoteScreen({
  screen,
  album,
  state,
}: {
  screen: PhotoOf<"quote">;
  album: EventPage["album"];
  state: PictureState;
}) {
  const { opening, tag, quote, source } = screen;
  return (
    <div
      data-ground="sun"
      className="flex min-h-[100cqh] flex-col bg-sun text-ink min-[760px]:flex-row"
    >
      <Picture
        picture={screen.picture}
        share={0.44}
        half
        state={state}
        className="h-[44cqh] shrink-0 min-[760px]:sticky min-[760px]:top-0 min-[760px]:h-[100cqh] min-[760px]:w-1/2"
      />
      <div className="flex min-w-0 flex-1 flex-col items-start justify-center gap-3.5 py-6 pr-[26px] pl-[18px] min-[760px]:pt-20 min-[760px]:pl-10">
        {opening && (
          <h1 className="font-display text-[clamp(24px,7cqw,40px)] leading-[0.95] break-words uppercase">
            {opening.title}
          </h1>
        )}
        {opening && <TookPart took={opening.took} ground="#ffc928" />}
        {tag && (
          <p className="w-fit rounded-[7px] bg-ink px-3 py-2 text-[15px] leading-none font-extrabold text-white">
            {tag}
          </p>
        )}
        <blockquote
          className="max-w-full font-display leading-[0.92] break-words uppercase"
          style={{
            fontSize: `clamp(30px, min(${
              state.view && state.view.width >= 760
                ? "5.4cqw, 11cqh"
                : "10.4cqw, 13cqh"
            }), 88px)`,
          }}
        >
          “{quote}”
        </blockquote>
        {source && <Line>{source}</Line>}
        {opening?.facts && <Line>{opening.facts}</Line>}
        {opening && <AlbumLink album={album} />}
      </div>
    </div>
  );
}
