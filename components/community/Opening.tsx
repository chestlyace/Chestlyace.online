"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { badgeColours } from "@/lib/community/badgeLook";
import {
  HERO_SHAPES,
  TALL_SCREEN,
  heroBox,
  heroSrcSet,
} from "@/lib/community/crop";
import type { CommunityCopy } from "@/lib/community/copy";
import { atRest, comingBack, swingingIn } from "@/lib/community/pendulum";
import { ABOVE, rackLayout, type RackLayout } from "@/lib/community/rack";
import type { RackBadge } from "@/lib/community/rackBadge";
import { cn } from "@/lib/cn";
import { usePrefersReducedMotion } from "@/lib/media";
import { CameraFocus } from "./CameraFocus";
import type { CertificateWords } from "./certificate/LargeCertificate";
import { BlankBadge, EventBadge, Strap } from "./EventBadge";
import { plainClick } from "./EventLink";
import { HeldBadge, type HeldWords } from "./HeldBadge";
import { weave } from "./marks";
import { startSwinging, type Body, type Swinging } from "./swinging";

// The opening of the home page (design.md §14.29): the photo, the rack of badges (§13.78),
// the camera focus (§13.79) and the badge picked up (§13.80).

const PATTERN = ["#171717", "#ffc928", "#141414"] as const;
const BLANK = { strap: "#ffc928", diamonds: "#141414", centres: "#ffc928" };

/** How far the photo goes past each side of the screen, so it can follow the mouse. */
const SPARE = 0.015;

// The badge someone stepped in from, to come back to it. It lives as long as the tab.
let visited: { slug: string; scroll: number } | null = null;

const subscribeShape = (onChange: () => void) => {
  const media = window.matchMedia(TALL_SCREEN);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};
const useTallScreen = () =>
  useSyncExternalStore(
    subscribeShape,
    () => window.matchMedia(TALL_SCREEN).matches,
    () => false,
  );

export function Opening({
  badges,
  hero,
  title,
  intro,
  words,
}: {
  badges: readonly RackBadge[];
  hero: CommunityCopy["hero"];
  title: string;
  intro: string;
  words: {
    events: string;
    blank: { text: string; next: string; label: string };
    held: HeldWords;
    certificate: CertificateWords;
  };
}) {
  const still = usePrefersReducedMotion();
  const tall = useTallScreen();
  const section = useRef<HTMLElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const foot = useRef<HTMLDivElement>(null);
  const rack = useRef<HTMLUListElement>(null);
  const photo = useRef<HTMLDivElement>(null);
  const crowd = useRef<HTMLImageElement>(null);
  const swinging = useRef<Swinging | null>(null);
  const hanging = useRef<Body[] | null>(null);
  const [size, setSize] = useState<{
    width: number;
    height: number;
    title: number;
    wide: boolean;
  } | null>(null);
  const [held, setHeld] = useState<{ index: number; from: DOMRect } | null>(
    null,
  );
  const [onScreen, setOnScreen] = useState(true);
  /** The file the browser chose for the photo: the brackets show the same one in colour. */
  const [chosen, setChosen] = useState("");
  const loaded = () => setChosen(crowd.current?.currentSrc ?? "");
  useEffect(() => {
    // Loaded before React was listening.
    if (crowd.current?.complete) loaded();
  }, []);

  useLayoutEffect(() => {
    const measure = () => {
      if (!screen.current || !foot.current) return;
      const { clientWidth: width, clientHeight: height } = screen.current;
      const title = foot.current.offsetHeight;
      const wide = window.matchMedia("(min-width: 760px)").matches;
      setSize((now) =>
        now?.width === width &&
        now.height === height &&
        now.title === title &&
        now.wide === wide
          ? now
          : { width, height, title, wide },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(screen.current!);
    observer.observe(foot.current!);
    return () => observer.disconnect();
  }, []);

  const ribbons = badges.some(({ badge }) => badge.ribbon);
  const layout = useMemo(
    () => size && rackLayout({ ...size, events: badges.length, ribbons }),
    [size, badges.length, ribbons],
  );

  // The physics, over the elements React has placed.
  useEffect(() => {
    if (!layout || !rack.current || !section.current) return;
    // The first layout swings the badges in. A later one, for a resize or a font that
    // arrived, goes on from where they were.
    const before = hanging.current;
    const back = visited !== null;
    const bodies = [...rack.current.children].map((item, index): Body => {
      const spot = layout.spots[index];
      const strap = spot.top + ABOVE;
      const { angle, speed, clip, clipSpeed } =
        before?.[index] ?? (still || back ? atRest() : swingingIn(index));
      return {
        angle,
        speed: speed + (back && !still ? comingBack(index, strap) : 0),
        clip,
        clipSpeed,
        x: spot.x,
        strap,
        hang: item as HTMLElement,
        card: item.querySelector<HTMLElement>("[data-card]")!,
      };
    });
    const swing = startSwinging(bodies, layout.card, { still });
    swinging.current = swing;
    hanging.current = bodies;

    const abort = new AbortController();
    let y = window.scrollY;
    window.addEventListener(
      "scroll",
      () => {
        const moved = Math.max(-40, Math.min(40, window.scrollY - y));
        y = window.scrollY;
        swing.push((_, index) => moved * 0.006 * (index % 2 ? 1 : -1));
      },
      { passive: true, signal: abort.signal },
    );
    let x: number | null = null;
    section.current.addEventListener(
      "pointermove",
      (event) => {
        if (event.pointerType !== "mouse" || event.buttons) return;
        const moved = x === null ? 0 : event.clientX - x;
        x = event.clientX;
        const down = event.clientY + window.scrollY;
        const by = Math.max(-30, Math.min(30, moved)) * 0.012;
        if (photo.current && !still)
          photo.current.style.transform = `translateX(${(0.5 - event.clientX / window.innerWidth) * 2.4}%)`;
        swing.push((body) =>
          Math.abs(body.x - event.clientX) < layout.card.width * 0.55 &&
          down < body.strap + layout.card.height
            ? -by
            : 0,
        );
      },
      { signal: abort.signal },
    );
    return () => {
      abort.abort();
      swing.stop();
      swinging.current = null;
      for (const body of bodies) body.hang.style.transform = "";
      for (const body of bodies) body.card.style.transform = "";
    };
  }, [layout, still]);

  useEffect(() => {
    if (!section.current) return;
    const observer = new IntersectionObserver(([entry]) =>
      setOnScreen(entry.isIntersecting),
    );
    observer.observe(section.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    swinging.current?.pause(!onScreen || held !== null);
  }, [onScreen, held, layout, still]);

  // Back from an event: the same place on the page, on the same badge.
  const placed = layout !== null;
  useEffect(() => {
    if (!placed || !visited) return;
    const { slug, scroll } = visited;
    visited = null;
    const frame = requestAnimationFrame(() => {
      window.scrollTo({ top: scroll, behavior: "instant" });
      cardOf(rack.current, slug)?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [placed]);

  const put = (index: number) => {
    setHeld(null);
    requestAnimationFrame(() => {
      cardOf(rack.current, badges[index].slug)?.focus({ preventScroll: true });
      swinging.current?.push((_, at) => (at === index ? 1.8 : 0));
    });
  };

  return (
    <section
      ref={section}
      aria-labelledby="community-title"
      className="relative h-svh min-h-[600px] overflow-hidden bg-coal"
      style={layout ? { height: layout.height } : undefined}
    >
      <div
        ref={screen}
        aria-hidden="true"
        className="invisible absolute inset-x-0 top-0 h-svh min-h-[600px]"
      />
      {hero ? (
        <div
          ref={photo}
          className="hero-photo absolute inset-y-0"
          style={{ left: `${-SPARE * 100}%`, right: `${-SPARE * 100}%` }}
        >
          <picture>
            <source
              media={TALL_SCREEN}
              srcSet={heroSrcSet(hero, "tall")}
              sizes={sizesFor("tall")}
            />
            <img
              ref={crowd}
              onLoad={loaded}
              srcSet={heroSrcSet(hero, "wide")}
              sizes={sizesFor("wide")}
              alt={hero.alt}
              fetchPriority="high"
              className="absolute inset-0 size-full object-cover object-bottom"
            />
          </picture>
          {layout && size && (
            <CameraFocus
              points={hero.points}
              picture={hero}
              source={chosen}
              box={heroBox(hero, tall ? "tall" : "wide")}
              view={{
                width: size.width * (1 + 2 * SPARE),
                height: layout.height,
              }}
              behind={obstacles(layout, size, badges)}
              running={onScreen && held === null}
              still={still}
            />
          )}
        </div>
      ) : (
        <div className="absolute inset-0" style={weave(...PATTERN, 64)} />
      )}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(10_10_10/0.5),rgb(23_23_23/0.1)_28%,rgb(23_23_23/0.08)_54%,rgb(10_10_10/0.9)_84%,var(--color-night))]" />

      <div
        ref={foot}
        className="rack-title pointer-events-none absolute inset-x-0 bottom-0 z-20 px-[18px] pt-2 pb-[18px] min-[760px]:flex min-[760px]:flex-wrap min-[760px]:items-end min-[760px]:justify-between min-[760px]:gap-[30px] min-[760px]:px-10 min-[760px]:pb-[26px] min-[1000px]:flex-nowrap"
      >
        <h1
          id="community-title"
          className={cn(
            "font-display leading-[0.88] whitespace-nowrap text-sun uppercase",
            // Ten letters in French, nine in English.
            title.length > 9
              ? "text-[min(21.4vw,40svh)] min-[760px]:text-[min(16vw,38svh)]"
              : "text-[min(25.6vw,40svh)] min-[760px]:text-[min(19vw,38svh)]",
          )}
        >
          {title}
        </h1>
        <p className="max-w-[34ch] text-[17px] leading-[1.35] font-semibold min-[760px]:min-w-[250px] min-[760px]:flex-[0_1_330px] min-[760px]:pb-[1.4vw] min-[760px]:text-xl min-[1000px]:min-w-[180px]">
          {intro}
        </p>
      </div>

      <ul
        ref={rack}
        role="list"
        aria-label={words.events}
        data-waiting={layout ? undefined : ""}
        className="rack absolute inset-0 isolate z-10"
      >
        {badges.map((entry, index) => (
          <Hanging
            key={entry.slug}
            layout={layout}
            index={index}
            colours={badgeColours(entry.badge.style)}
            hidden={held?.index === index}
          >
            <a
              data-card={entry.slug}
              href={entry.href}
              aria-label={entry.label}
              style={cardStyle(layout, index)}
              className={CARD}
              onClick={(event) => {
                if (!plainClick(event)) return;
                event.preventDefault();
                setHeld({
                  index,
                  from: event.currentTarget.getBoundingClientRect(),
                });
              }}
            >
              <EventBadge
                badge={entry.badge}
                seal={entry.certificate !== null}
              />
            </a>
          </Hanging>
        ))}
        {(!layout || layout.blank) && (
          <Hanging layout={layout} index={badges.length} colours={BLANK}>
            <a
              data-card=""
              href="#invitation"
              aria-label={words.blank.label}
              style={cardStyle(layout, badges.length)}
              className={CARD}
            >
              <BlankBadge text={words.blank.text} next={words.blank.next} />
            </a>
          </Hanging>
        )}
      </ul>

      {held && (
        <HeldBadge
          entry={badges[held.index]}
          from={held.from}
          words={words.held}
          certificateWords={words.certificate}
          still={still}
          onPutBack={() => put(held.index)}
          onStepIn={() => {
            visited = {
              slug: badges[held.index].slug,
              scroll: window.scrollY,
            };
          }}
        />
      )}
    </section>
  );
}

const CARD =
  "absolute block touch-pan-y rounded-[12px] text-left select-none [-webkit-touch-callout:none] origin-[50%_-14px]";

const cardStyle = (layout: RackLayout | null, index: number) =>
  layout
    ? {
        width: layout.card.width,
        left: -layout.card.width / 2,
        top: layout.spots[index].top + ABOVE,
      }
    : undefined;

function Hanging({
  layout,
  index,
  colours,
  hidden = false,
  children,
}: {
  layout: RackLayout | null;
  index: number;
  colours: Parameters<typeof Strap>[0]["colours"];
  hidden?: boolean;
  children: React.ReactNode;
}) {
  const spot = layout?.spots[index];
  return (
    <li
      className={cn("absolute w-0 origin-top-left", hidden && "invisible")}
      style={
        spot && {
          left: spot.x,
          top: -ABOVE,
          // A lower badge's strap passes behind the higher ones.
          zIndex: Math.round(1000 - spot.top),
        }
      }
    >
      {spot && <Strap length={spot.top + ABOVE - 6} colours={colours} />}
      {children}
    </li>
  );
}

const sizesFor = (shape: keyof typeof HERO_SHAPES) =>
  `max(${100 + 200 * SPARE}vw, ${Math.round(HERO_SHAPES[shape].ratio * 100)}svh)`;

const cardOf = (rack: HTMLElement | null, slug: string) =>
  [...(rack?.querySelectorAll<HTMLElement>("[data-card]") ?? [])].find(
    (card) => card.dataset.card === slug,
  );

/** What hides a point of the photo, from the photo's own left edge. */
function obstacles(
  { card, ribbon, spots, height }: RackLayout,
  size: { width: number; title: number },
  badges: readonly RackBadge[],
) {
  const spare = size.width * SPARE;
  return {
    cards: spots.map(({ x, top }, index) => ({
      left: spare + x - card.width / 2,
      right: spare + x + card.width / 2,
      top,
      bottom: top + card.height + (badges[index]?.badge.ribbon ? ribbon : 0),
    })),
    title: height - size.title,
    left: spare,
    right: spare + size.width,
  };
}
