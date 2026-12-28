"use client";

import { ChevronLeft, LayoutGrid, MoveHorizontal } from "lucide-react";
import NextLink from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Link } from "@/components/shared/Link";
import { useLang } from "@/components/shared/LangProvider";
import { CERTIFICATE_ID } from "@/lib/community/certificate";
import { isSlow } from "@/lib/community/frames";
import { eventPath } from "@/lib/community/paths";
import type { EventPage } from "@/lib/community/screens";
import { localizeHref } from "@/lib/i18n";
import { format } from "@/lib/i18n/format";
import { usePrefersReducedMotion } from "@/lib/media";
import { cn } from "@/lib/cn";
import { weave } from "../marks";
import {
  LargeCertificate,
  type CertificateWords,
} from "../certificate/LargeCertificate";
import { CertificateScreen } from "./CertificateScreen";
import { ContactSheet } from "./ContactSheet";
import {
  AlbumLink,
  Heading,
  ICON,
  OPENING_SIZE,
  PATTERN,
  type EventWords,
} from "./parts";
import {
  PhotoScreen,
  QuoteScreen,
  type PictureState,
  type View,
} from "./PhotoScreens";
import {
  PersonScreen,
  StoryScreen,
  TitleScreen,
  VideoScreen,
} from "./WordScreens";

// An event, one screen at a time (design.md §14.30): a column that scrolls and snaps by
// itself, under a way back, the contact sheet's button and a strap that fills as you go.

const HINT = 2600;
const HINTS = 2;

const noChange = () => () => {};
const connection = () =>
  (navigator as { connection?: Parameters<typeof isSlow>[0] }).connection;
/** On the server the answer is unknown, so the first picture starts small. */
const useSlow = () =>
  useSyncExternalStore(
    noChange,
    () => isSlow(connection()),
    () => true,
  );

export function EventScreens({
  page,
  words,
  certificateWords,
  owner,
}: {
  page: EventPage;
  words: EventWords;
  certificateWords: CertificateWords;
  /** The admin's preview: where "back" goes, and what it says. */
  owner?: { back: string; label: string };
}) {
  const { screens, frames, album, next } = page;
  const lang = useLang();
  const router = useRouter();
  const still = usePrefersReducedMotion();
  const small = useSlow();
  const reel = useRef<HTMLElement>(null);
  const strap = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLButtonElement>(null);
  const sheetId = useId();

  const [view, setView] = useState<View | null>(null);
  const [current, setCurrent] = useState(0);
  const [seen, setSeen] = useState<ReadonlySet<number>>(new Set([0]));
  const [loaded, setLoaded] = useState<ReadonlySet<number>>(new Set());
  const [sheet, setSheet] = useState(false);
  /** What opened the certificate large. */
  const [large, setLarge] = useState<HTMLElement | null>(null);
  /** The screen whose picture has more to see. */
  const [hint, setHint] = useState<number | null>(null);
  const hints = useRef(0);

  // Which screen is up, and how far along the event it is.
  const measure = useCallback(() => {
    const box = reel.current;
    if (!box) return;
    const middle = box.scrollTop + box.clientHeight / 2;
    const items = [...box.children] as HTMLElement[];
    const at = Math.max(
      0,
      items.findLastIndex((item) => item.offsetTop <= middle),
    );
    setCurrent(at);
    setSeen((now) => (now.has(at) ? now : new Set(now).add(at)));
    const most = box.scrollHeight - box.clientHeight;
    const part = Math.min(
      1,
      (box.scrollTop + box.clientHeight * 0.1) / (most || 1),
    );
    if (strap.current)
      strap.current.style.transform = `translateY(${(part - 1) * 100}%)`;
  }, []);

  useEffect(() => {
    const box = reel.current!;
    const observer = new ResizeObserver(() => {
      setView({ width: box.clientWidth, height: box.clientHeight });
      measure();
    });
    observer.observe(box);
    // From the certificate on the home page.
    if (window.location.hash === `#${CERTIFICATE_ID}`) {
      const item = document.getElementById(CERTIFICATE_ID);
      if (item) box.scrollTo({ top: item.offsetTop, behavior: "instant" });
    }
    // The keys work at once, and a screen reader starts here.
    box.focus({ preventScroll: true });
    return () => observer.disconnect();
  }, [measure]);

  useEffect(() => {
    if (hint === null) return;
    const timer = setTimeout(() => setHint(null), HINT);
    return () => clearTimeout(timer);
  }, [hint]);

  const back = owner?.back ?? "/";
  const closeSheet = useCallback(() => {
    setSheet(false);
    counter.current?.focus({ preventScroll: true });
  }, []);

  // Where the last key press is heading, while the page is still on its way there.
  const heading = useRef<{ index: number; until: number } | null>(null);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const box = reel.current;
      if (!box || event.defaultPrevented || large) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const { key } = event;
      if (key === "Escape") {
        if (sheet) closeSheet();
        else router.push(owner ? back : localizeHref(back, lang));
        return;
      }
      if (sheet) return;
      const target = event.target as Element;
      if (key === " " && target.closest("button, a, input, select")) return;
      const behavior = still ? "instant" : "smooth";
      const items = [...box.children] as HTMLElement[];

      if (key === "ArrowLeft" || key === "ArrowRight") {
        const pan = items[current]?.querySelector("[data-pan]");
        if (!pan || pan.scrollWidth <= pan.clientWidth) return;
        event.preventDefault();
        const by = pan.clientWidth * 0.3 * (key === "ArrowLeft" ? -1 : 1);
        pan.scrollBy({ left: by, behavior });
        return;
      }
      const down =
        key === "ArrowDown" ||
        key === "PageDown" ||
        (key === " " && !event.shiftKey);
      const up =
        key === "ArrowUp" ||
        key === "PageUp" ||
        (key === " " && event.shiftKey);
      const end = key === "Home" ? 0 : key === "End" ? items.length - 1 : null;
      if (!down && !up && end === null) return;
      event.preventDefault();

      const now = performance.now();
      const moving =
        heading.current && heading.current.until > now ? heading.current : null;
      const from = moving?.index ?? current;
      const item = items[from];
      // A screen with more words than fit is read to its end first.
      if (end === null && !moving) {
        const below =
          item.offsetTop + item.offsetHeight - box.scrollTop - box.clientHeight;
        const above = box.scrollTop - item.offsetTop;
        const left = down ? below : above;
        if (left > 4) {
          const by = Math.min(left, box.clientHeight * 0.8);
          box.scrollBy({ top: down ? by : -by, behavior });
          return;
        }
      }
      const to = Math.min(
        items.length - 1,
        Math.max(0, end ?? from + (down ? 1 : -1)),
      );
      heading.current = { index: to, until: now + (still ? 0 : 450) };
      box.scrollTo({ top: items[to].offsetTop, behavior });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [large, sheet, closeSheet, router, back, owner, lang, still, current]);

  const choose = (index: number) => {
    setSheet(false);
    const box = reel.current!;
    const item = box.children[index] as HTMLElement;
    box.scrollTo({ top: item.offsetTop, behavior: "instant" });
    // After the column stops being inert.
    requestAnimationFrame(() => box.focus({ preventScroll: true }));
  };

  const hasPicture = (index: number) => index >= 0 && index < frames.length;
  // The one on the screen, then the next one once that has come.
  const mayLoad = (index: number) =>
    seen.has(index) ||
    (seen.has(index - 1) && (!hasPicture(index - 1) || loaded.has(index - 1)));
  const isNear = (index: number) => Math.abs(index - current) <= 2;

  const certificate = screens.flatMap((screen) =>
    screen.kind === "certificate" ? [screen.certificate] : [],
  )[0];
  const place = Math.min(current, frames.length - 1);
  const Go = owner ? NextLink : Link;
  return (
    <div className="event absolute inset-0 overflow-hidden bg-night text-white">
      <div className="pointer-events-none absolute top-3 right-[22px] left-3 z-20 flex items-center justify-between gap-2.5 *:pointer-events-auto">
        <Go href={back} className="pill bg-white pl-3 text-ink shadow-float">
          <ChevronLeft {...ICON} />
          {owner?.label ?? words.back}
        </Go>
        {frames.length > 0 && (
          <button
            ref={counter}
            type="button"
            aria-expanded={sheet}
            aria-controls={sheet ? sheetId : undefined}
            aria-label={format(words.sheet, {
              n: place + 1,
              total: frames.length,
            })}
            onClick={() => (sheet ? closeSheet() : setSheet(true))}
            className={cn(
              "pill pr-4 pl-3 text-ink tabular-nums shadow-float",
              sheet ? "bg-sun" : "bg-white",
            )}
          >
            <LayoutGrid {...ICON} />
            {place + 1} / {frames.length}
          </button>
        )}
      </div>

      {sheet && (
        <ContactSheet
          id={sheetId}
          page={page}
          current={place}
          seen={seen}
          words={words}
          onChoose={choose}
        />
      )}

      <main
        ref={reel}
        id="main"
        tabIndex={0}
        aria-label={page.title}
        inert={sheet}
        onScroll={measure}
        className="event-reel absolute inset-0 outline-none"
      >
        {screens.map((screen, index) => {
          const state: PictureState = {
            view,
            small,
            still,
            seen: seen.has(index),
            wanted: mayLoad(index),
            near: isNear(index),
            onLoaded: () =>
              setLoaded((now) =>
                now.has(index) ? now : new Set(now).add(index),
              ),
            onPannable: () => {
              if (hints.current >= HINTS) return;
              hints.current += 1;
              setHint(index);
            },
          };
          return (
            <section
              key={index}
              id={screen.kind === "certificate" ? CERTIFICATE_ID : undefined}
              data-screen
              aria-label={screen.label}
              // A photo is exactly one screen; words may need more.
              className={cn(
                "event-screen",
                screen.kind === "photo" && "h-full overflow-hidden",
              )}
            >
              {screen.kind === "photo" ? (
                <PhotoScreen screen={screen} album={album} state={state} />
              ) : screen.kind === "quote" ? (
                <QuoteScreen screen={screen} album={album} state={state} />
              ) : screen.kind === "video" ? (
                <VideoScreen
                  screen={screen}
                  album={album}
                  words={words}
                  near={state.near}
                />
              ) : screen.kind === "title" ? (
                <TitleScreen screen={screen} album={album} />
              ) : screen.kind === "story" ? (
                <StoryScreen
                  screen={screen}
                  seen={state.seen}
                  still={still || view === null}
                />
              ) : screen.kind === "certificate" ? (
                <CertificateScreen
                  certificate={screen.certificate}
                  words={certificateWords}
                  state={state}
                  onLarge={setLarge}
                />
              ) : (
                <PersonScreen
                  screen={screen}
                  badgeStyle={page.badgeStyle}
                  words={words}
                  near={state.near}
                  seen={state.seen}
                  still={still}
                />
              )}
            </section>
          );
        })}
        <section
          aria-label={words.end}
          className="event-screen"
          style={weave(...PATTERN, 64)}
        >
          <div className="flex min-h-[100cqh] flex-col items-start justify-center gap-3 bg-linear-to-b from-coal/70 to-night/94 to-80% py-20 pr-[26px] pl-[18px] min-[760px]:pl-10">
            {next && (
              <>
                <p className="text-[17px] font-medium">{words.next}</p>
                <Heading as="h2" size={OPENING_SIZE} className="text-sun">
                  {next.title}
                </Heading>
              </>
            )}
            <div className="mt-1 flex flex-wrap gap-3">
              {next && (
                <Go
                  href={eventPath(next.slug)}
                  className="pill bg-sun text-ink"
                >
                  {words.go}
                </Go>
              )}
              <Go
                href={back}
                className="pill bg-night/60 text-white ring-2 ring-white/70 ring-inset"
              >
                {owner?.label ?? words.backToBadges}
              </Go>
              <AlbumLink album={album} />
            </div>
          </div>
        </section>
      </main>

      <p
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute top-[72px] right-[22px] z-[5] flex items-center gap-2 rounded-full bg-night/80 px-3.5 py-2.5 text-[15px] font-bold transition-opacity duration-300",
          hint === current && !sheet ? "opacity-100" : "opacity-0",
        )}
      >
        <MoveHorizontal {...ICON} />
        {words.lookAround}
      </p>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 z-[15] w-2.5 overflow-hidden bg-night/60"
      >
        <div
          ref={strap}
          className="absolute inset-0"
          style={{
            ...weave("#141414", "#ffc928", "#141414", 10),
            transform: "translateY(-100%)",
          }}
        />
      </div>
      {certificate && large && (
        <LargeCertificate
          certificate={certificate}
          opener={large}
          inside
          words={certificateWords}
          onClose={() => setLarge(null)}
        />
      )}
    </div>
  );
}
