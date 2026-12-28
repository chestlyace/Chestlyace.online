"use client";

import {
  ArrowUpRight,
  BookOpen,
  Camera,
  ChevronRight,
  Images,
  Video,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLang } from "@/components/shared/LangProvider";
import type { Messages } from "@/content/messages";
import { badgeColours } from "@/lib/community/badgeLook";
import { HELD_BADGE_WIDTH } from "@/lib/community/imageWidths";
import { atRest } from "@/lib/community/pendulum";
import { CARD_RATIO, RIBBON } from "@/lib/community/rack";
import type { RackBadge } from "@/lib/community/rackBadge";
import { NEW_TAB } from "@/lib/i18n/ui";
import { cn } from "@/lib/cn";
import { EventBadge, Ribbon, Slot, Strap } from "./EventBadge";
import { EventLink } from "./EventLink";
import {
  LargeCertificate,
  type CertificateWords,
} from "./certificate/LargeCertificate";
import { CertificateIcon, weave } from "./marks";
import { startSwinging, type Swinging } from "./swinging";

// A badge picked up from the rack (design.md §13.80): it flies to the middle, turns over
// and says what is inside. A native modal dialog, so focus stays in and Escape closes it.

export type HeldWords = Messages["community"]["held"];

const INSIDE_ICON = {
  stepInside: Camera,
  watchIt: Video,
  readIt: BookOpen,
  lookInside: CertificateIcon,
};
const ICON = { "aria-hidden": true, strokeWidth: 1.8 } as const;

type Frame = {
  width: number;
  height: number;
  /** The middle of the badge, from the left. */
  center: number;
  top: number;
  /** A phone on its side: the buttons stand beside the badge. */
  short: boolean;
  /** How much of the certificate behind it shows, halfway down; 0 without one. */
  tab: number;
};

/** The certificate's tab, in pixels: what it would like and the least it gets. */
const TAB = { most: 62, least: 40 };
/** Turned 4°, it sticks out more at its top than halfway down, by this much of the badge. */
const LEAN = 0.04;
/** The room of the buttons beside the badge, with an album's and without. */
const BESIDE = { album: 316, plain: 206 };

/** The largest badge that leaves room for its strap, its ribbon, its tab and the buttons. */
function frameFor({ album, badge, certificate }: RackBadge): Frame {
  const { innerWidth, innerHeight } = window;
  const short = innerHeight < 480;
  const ribbon = badge.ribbon ? RIBBON : 0;
  const buttons = short ? 0 : album ? 144 : 86;
  const width = Math.min(
    300,
    innerWidth * 0.76,
    (innerHeight - buttons - 62) / (CARD_RATIO + ribbon),
    certificate && !short
      ? (innerWidth / 2 - TAB.least - 4) / (0.5 + LEAN)
      : Infinity,
  );
  const height = width * CARD_RATIO;
  // How far right the tab may go: to the edge, or to the buttons beside it.
  const end = innerWidth - (short ? (album ? BESIDE.album : BESIDE.plain) : 4);
  const half = width * (0.5 + LEAN);
  const center = Math.min(
    innerWidth * (short ? 0.28 : 0.5),
    certificate ? end - TAB.least - half : Infinity,
  );
  return {
    width,
    height,
    center,
    top: Math.max(50, (innerHeight - height - width * ribbon - buttons) / 2),
    short,
    tab: certificate ? Math.min(TAB.most, end - center - half) : 0,
  };
}

export function HeldBadge({
  entry,
  from,
  words,
  certificateWords,
  still,
  onPutBack,
  onStepIn,
}: {
  entry: RackBadge;
  /** Where it was on the rack. */
  from: DOMRect;
  words: HeldWords;
  certificateWords: CertificateWords;
  still: boolean;
  onPutBack: () => void;
  onStepIn: () => void;
}) {
  const lang = useLang();
  const dialog = useRef<HTMLDialogElement>(null);
  const flight = useRef<HTMLDivElement>(null);
  const hang = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const [frame, setFrame] = useState(() => frameFor(entry));
  const [back, setBack] = useState(still);
  /** The tab, while the certificate is read large. */
  const [tab, setTab] = useState<HTMLElement | null>(null);
  const { certificate } = entry;

  useEffect(() => {
    const element = dialog.current!;
    if (!element.open) element.showModal();
    element.focus({ preventScroll: true });
    const onResize = () => setFrame(frameFor(entry));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [entry]);

  // From its place on the rack to the middle, then over to its back.
  useEffect(() => {
    if (still || !flight.current) return;
    const { width, top, center } = frameFor(entry);
    const scale = from.width / width;
    const x = from.left + from.width / 2 - center;
    const animation = flight.current.animate(
      [
        {
          transform: `translate(${x}px, ${from.top - top * scale}px) scale(${scale})`,
        },
        { transform: "none" },
      ],
      { duration: 420, easing: "cubic-bezier(.2,.9,.3,1)" },
    );
    const timer = setTimeout(() => setBack(true), 620);
    return () => {
      animation.cancel();
      clearTimeout(timer);
    };
  }, [entry, from, still]);

  const swing = useRef<Swinging | null>(null);
  useEffect(() => {
    if (!hang.current || !card.current) return;
    const swinging = startSwinging(
      [
        {
          ...atRest(),
          x: 0,
          strap: frame.top,
          hang: hang.current,
          card: card.current,
        },
      ],
      frame,
      { still },
    );
    // The hand's own movement, once.
    if (!swing.current)
      swinging.push(() => (from.left < window.innerWidth / 2 ? -0.9 : 0.9));
    swing.current = swinging;
    return () => swinging.stop();
  }, [frame, from, still]);

  const Inside = INSIDE_ICON[entry.opens];
  return (
    <>
      <dialog
        ref={dialog}
        tabIndex={-1}
        aria-label={entry.title}
        onCancel={(event) => {
          event.preventDefault();
          onPutBack();
        }}
        onClick={(event) => {
          if (event.target === dialog.current) onPutBack();
        }}
        className="held-badge fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden text-white outline-none"
      >
        <div
          ref={flight}
          className="absolute top-0 w-0 origin-top-left"
          style={{ left: frame.center }}
        >
          <div ref={hang} className="absolute w-0 origin-top-left">
            <Strap
              length={frame.top - 8}
              colours={badgeColours(entry.badge.style)}
              scale={1.5}
            />
            <div
              ref={card}
              className="absolute origin-[50%_-14px] touch-none select-none [perspective:1100px]"
              style={{
                width: frame.width,
                height: frame.height,
                left: -frame.width / 2,
                top: frame.top,
              }}
            >
              {certificate && (
                <button
                  type="button"
                  aria-label={certificateWords.see}
                  onClick={(event) => setTab(event.currentTarget)}
                  className="held-tab"
                  style={{
                    width: frame.width * 0.86,
                    height: frame.height * 0.74,
                    left: frame.width * (0.14 + LEAN) + frame.tab,
                    top: frame.height * 0.13,
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{ width: frame.tab + frame.width * LEAN }}
                  >
                    {certificateWords.name}
                  </span>
                </button>
              )}
              <div
                className="held-turn absolute inset-0 [transform-style:preserve-3d]"
                style={{ transform: back ? "rotateY(180deg)" : "none" }}
              >
                <div className="absolute inset-0 [backface-visibility:hidden]">
                  <EventBadge badge={entry.badge} width={HELD_BADGE_WIDTH} />
                </div>
                <Back entry={entry} words={words} frame={frame} shown={back}>
                  <Inside {...ICON} className="size-[22px] shrink-0" />
                </Back>
              </div>
              <button
                type="button"
                aria-label={words.flip}
                onClick={() => setBack(!back)}
                className="absolute inset-x-0 top-0 cursor-pointer rounded-[12px]"
                style={{
                  bottom: entry.badge.ribbon ? -RIBBON * frame.width : 0,
                }}
              />
            </div>
          </div>
        </div>

        <div
          className={cn(
            "pointer-events-none absolute flex gap-2.5 px-4 *:pointer-events-auto",
            frame.short
              ? "inset-y-0 right-0 flex-col items-end justify-center"
              : "inset-x-0 bottom-0 flex-wrap justify-center pb-[22px]",
          )}
        >
          {entry.album && (
            <>
              <a
                href={entry.album.href}
                target="_blank"
                rel="noopener noreferrer"
                className="pill bg-white text-ink"
              >
                <Images {...ICON} className="size-[22px] shrink-0" />
                {entry.album.label}
                <ArrowUpRight {...ICON} className="size-[22px] shrink-0" />
                <span className="sr-only"> ({NEW_TAB[lang]})</span>
              </a>
              {!frame.short && <span className="h-0 basis-full" />}
            </>
          )}
          <button
            type="button"
            onClick={onPutBack}
            className="pill bg-night/60 text-white ring-2 ring-white/70 ring-inset"
          >
            {words.putBack}
          </button>
          <EventLink
            slug={entry.slug}
            onEnter={onStepIn}
            className="pill bg-sun text-ink"
          >
            {words[entry.opens]}
            <ChevronRight {...ICON} className="size-[22px] shrink-0" />
          </EventLink>
        </div>
      </dialog>
      {certificate && tab && (
        <LargeCertificate
          certificate={certificate}
          opener={tab}
          words={certificateWords}
          onClose={() => setTab(null)}
          onStepIn={onStepIn}
        />
      )}
    </>
  );
}

const PATTERN = ["#141414", "#ffc928", "#141414"] as const;

function Back({
  entry,
  words,
  frame,
  shown,
  children,
}: {
  entry: RackBadge;
  words: HeldWords;
  frame: Frame;
  shown: boolean;
  children: React.ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  // Long words make everything a little smaller, until they fit; never under 13px (24px
  // for the handwriting).
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return;
    const fit = () => {
      for (let scale = 1; scale >= 0.4; scale -= 0.05) {
        element.style.setProperty("--fit", String(scale));
        if (element.scrollHeight <= element.clientHeight) break;
      }
    };
    fit();
    let gone = false;
    void document.fonts?.ready.then(() => !gone && fit());
    return () => {
      gone = true;
    };
  }, [entry, frame]);

  const facts = [
    [words.when, entry.when],
    [words.where, entry.where],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]));
  return (
    <div
      inert={!shown}
      className="@container absolute inset-0 [transform:rotateY(180deg)] text-ink [backface-visibility:hidden]"
    >
      {entry.badge.ribbon && (
        <Ribbon
          ribbon={entry.badge.ribbon}
          card={badgeColours(entry.badge.style).card}
        />
      )}
      <div className="absolute inset-0 overflow-hidden rounded-[12px] bg-white shadow-float-lifted">
        <Slot />
        <div
          ref={box}
          className={cn(
            "absolute inset-x-0 top-6 bottom-[22px] flex flex-col overflow-hidden px-5 pt-2.5 pb-3 break-words",
            frame.short ? "gap-1.5" : "gap-3",
          )}
        >
          <h2
            className="font-display leading-[0.92] uppercase"
            style={{
              fontSize: `max(16px, calc(var(--fit) * ${frame.width * 0.092}px))`,
            }}
          >
            {entry.title}
          </h2>
          <p
            className="origin-left -rotate-3 py-1 font-hand leading-[0.88] text-red"
            style={{
              fontSize: `max(24px, calc(var(--fit) * ${frame.width * 0.165}px))`,
            }}
          >
            {entry.role}
          </p>
          {!frame.short && (
            <dl
              className="grid gap-[0.5em] leading-tight"
              style={{ fontSize: "max(13px, calc(var(--fit) * 17px))" }}
            >
              {facts.map(([term, value]) => (
                <div key={term}>
                  <dt className="font-bold text-ash">{term}</dt>
                  <dd className="font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {entry.inside && (
            <p
              className="mt-auto flex items-center gap-2 leading-tight font-bold"
              style={{ fontSize: "max(13px, calc(var(--fit) * 16px))" }}
            >
              {children}
              <span className="min-w-0">{entry.inside}</span>
            </p>
          )}
        </div>
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-[22px]"
          style={weave(...PATTERN, 22)}
        />
      </div>
    </div>
  );
}
