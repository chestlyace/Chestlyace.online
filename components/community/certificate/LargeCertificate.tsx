"use client";

import { ChevronRight } from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import type { Messages } from "@/content/messages";
import type { CertificateView } from "@/lib/community/certificate";
import { prefersReducedMotionNow } from "@/lib/media";
import { EventLink } from "../EventLink";
import { Paper } from "./Paper";

export type CertificateWords = Messages["community"]["certificate"];

/** How far a mouse may move and still be a tap. */
const TAP = 5;

// A certificate read large (design.md §13.88), the same from a badge, from its event and
// from the home page. A native modal dialog, so it opens above the badge in the hand,
// focus stays in it and Escape closes it.
export function LargeCertificate({
  certificate,
  opener,
  inside = false,
  words,
  onClose,
  onStepIn,
}: {
  certificate: CertificateView;
  /** What opened it: it grows from there, and the focus goes back there. */
  opener: HTMLElement;
  /** The page is the certificate's own event. */
  inside?: boolean;
  words: CertificateWords;
  onClose: () => void;
  onStepIn?: () => void;
}) {
  const { event: title, facts, word, width, height } = certificate;
  const dialog = useRef<HTMLDialogElement>(null);
  const roll = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    const element = dialog.current!;
    if (!element.open) element.showModal();
    close.current?.focus({ preventScroll: true });
    if (!prefersReducedMotionNow() && paper.current) {
      const from = opener.getBoundingClientRect();
      const to = paper.current.getBoundingClientRect();
      const x = from.left + from.width / 2 - to.left - to.width / 2;
      const y = from.top + from.height / 2 - to.top - to.height / 2;
      const scale = Math.min(1, Math.max(0.1, from.width / to.width));
      paper.current.animate(
        [
          {
            transform: `translate(${x}px, ${y}px) scale(${scale})`,
            opacity: 0.4,
          },
          { transform: "none", opacity: 1 },
        ],
        { duration: 420, easing: "cubic-bezier(.2,.9,.3,1)" },
      );
    }
    return () => opener.focus({ preventScroll: true });
  }, [opener]);

  // Zoomed in, the circled word is in the middle.
  useLayoutEffect(() => {
    const box = roll.current!;
    const sheet = paper.current!;
    if (!zoomed) return;
    const { x, y } = word ?? { x: 0.5, y: 0.5 };
    box.scrollTo({
      left: sheet.offsetLeft + sheet.offsetWidth * x - box.clientWidth / 2,
      top: sheet.offsetTop + sheet.offsetHeight * y - box.clientHeight / 2,
      behavior: "instant",
    });
  }, [zoomed, word]);

  // A finger pans by itself; a mouse takes hold of the paper.
  const held = useRef<{ x: number; y: number; moved: number } | null>(null);

  return (
    <dialog
      ref={dialog}
      aria-label={`${title}. ${certificate.title}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="large-certificate fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden text-white outline-none"
    >
      <div className="flex size-full flex-col">
        <div
          ref={roll}
          data-zoomed={zoomed || undefined}
          onClick={(event) => {
            if (event.target === roll.current) onClose();
          }}
          className="certificate-roll"
          style={{ "--ratio": width / height } as CSSProperties}
        >
          <button
            ref={paper}
            type="button"
            aria-pressed={zoomed}
            onPointerDown={(event) => {
              held.current =
                event.pointerType === "mouse"
                  ? { x: event.clientX, y: event.clientY, moved: 0 }
                  : null;
            }}
            onPointerMove={(event) => {
              const from = held.current;
              if (!from || !event.buttons) return;
              const x = event.clientX - from.x;
              const y = event.clientY - from.y;
              held.current = {
                x: event.clientX,
                y: event.clientY,
                moved: from.moved + Math.abs(x) + Math.abs(y),
              };
              roll.current!.scrollBy({
                left: -x,
                top: -y,
                behavior: "instant",
              });
            }}
            onClick={() => {
              if ((held.current?.moved ?? 0) <= TAP) setZoomed(!zoomed);
              held.current = null;
            }}
            className="certificate-zoom"
          >
            <Paper
              picture={certificate}
              sizes={zoomed ? "max(210vw, 1200px)" : "96vw"}
              lit
            />
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3.5 bg-night px-[18px] pt-4 pb-5 [@media(max-height:480px)]:flex-nowrap [@media(max-height:480px)]:py-2">
          <div className="min-w-0">
            <h2 className="font-display text-[30px] leading-none break-words uppercase [@media(max-height:480px)]:text-[22px]">
              {title}
            </h2>
            {facts && (
              <p className="mt-1.5 text-base leading-[1.4] font-medium break-words [@media(max-height:480px)]:mt-0.5">
                {facts}
              </p>
            )}
          </div>
          <div className="flex shrink-0 gap-2.5">
            <button
              ref={close}
              type="button"
              onClick={onClose}
              className="pill bg-night/60 text-white ring-2 ring-white/70 ring-inset"
            >
              {words.close}
            </button>
            {!inside && (
              <EventLink
                slug={certificate.slug}
                onEnter={onStepIn}
                className="pill bg-sun text-ink"
              >
                {words[certificate.go]}
                <ChevronRight
                  aria-hidden="true"
                  strokeWidth={1.8}
                  className="size-[22px] shrink-0"
                />
              </EventLink>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}
