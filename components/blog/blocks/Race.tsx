"use client";

import {
  memo,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import type { Race as Data, RacePhoto } from "@/lib/blog/blocks";
import {
  ALL_HABITS,
  HABITS,
  NETWORKS,
  PLAIN,
  partOf,
  progress,
  runRace,
  verdictOf,
  type Habit,
  type Habits,
  type NetworkId,
  type Run,
} from "@/lib/blog/race";
import { placeholderUrl, responsiveImage } from "@/lib/cloudinary";
import { useLang } from "@/components/shared/LangProvider";
import { LOCALES } from "@/lib/i18n";
import { format } from "@/lib/i18n/format";
import type { BlockText } from "@/lib/i18n/ui";
import { useBlockText } from "./useBlockText";

const NETWORK_TEXT: Record<NetworkId, keyof BlockText> = {
  "3g": "race3g",
  slow4g: "raceSlow4g",
  fast4g: "raceFast4g",
};
const HABIT_TEXT: Record<Habit, [keyof BlockText, keyof BlockText]> = {
  cut: ["raceCut", "raceCutWhy"],
  format: ["raceFormat", "raceFormatWhy"],
  near: ["raceNear", "raceNearWhy"],
  blur: ["raceBlur", "raceBlurWhy"],
};

/** A phone in the block is 130 to 215px wide. */
const PHOTO_WIDTHS = [240, 480];
/** Seconds the race takes once both screens are sharp, whatever is left to load. */
const TAIL = 3.5;

// `race` (design.md §13.94): two phones load one gallery on the same made-up network, the plain way and with
// the author's habits, which the reader switches off one at a time. The post holds the
// sizes (lib/blog/blocks.ts) and lib/blog/race.ts does the sums; nothing is measured or
// sent. Always dark, in both themes, like the terminal. The phones are decoration to a
// screen reader: the sentence under them says who won and by how much.
export function Race(props: { data: Data; note: ReactNode }) {
  // The key starts it again when the block changes under it, in the editor's preview.
  return <Track key={JSON.stringify(props.data)} {...props} />;
}

function Track({ data, note }: { data: Data; note: ReactNode }) {
  const t = useBlockText();
  const lang = useLang();
  const id = useId();
  const [networkId, setNetworkId] = useState<NetworkId>("slow4g");
  const [habits, setHabits] = useState<Habits>(ALL_HABITS);
  const [time, setTime] = useState(0);
  const [running, setRunning] = useState(false);
  /** Whether a race has been seen: before that, the answer would spoil it. */
  const [raced, setRaced] = useState(false);

  const network = NETWORKS.find((entry) => entry.id === networkId)!;
  const plain = useMemo(() => runRace(data, network, PLAIN), [data, network]);
  const mine = useMemo(
    () => runRace(data, network, habits),
    [data, network, habits],
  );
  const last = Math.max(plain.done, mine.done);

  const clock = useRef(0);
  useEffect(() => {
    if (!running) return;
    // Real seconds until both screens are sharp, then the rest at speed.
    const both = Math.max(plain.sharp, mine.sharp) + 0.6;
    const fast = Math.max(1, (last - both) / TAIL);
    let frame = 0;
    let before = performance.now();
    const tick = (now: number) => {
      const step = Math.min(0.1, (now - before) / 1000);
      before = now;
      clock.current += clock.current < both ? step : step * fast;
      if (clock.current >= last) {
        setTime(last);
        setRunning(false);
        setRaced(true);
        return;
      }
      setTime(clock.current);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, plain, mine, last]);

  const reset = () => {
    clock.current = 0;
    setTime(0);
    setRunning(false);
  };
  const press = () => {
    if (running) {
      setTime(last);
      setRunning(false);
      setRaced(true);
    } else {
      clock.current = 0;
      setTime(0);
      setRunning(true);
    }
  };

  const number = (value: number, digits: number) =>
    new Intl.NumberFormat(LOCALES[lang], {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value);
  const seconds = (value: number) =>
    format(t.raceSeconds, { count: number(value, 1) });
  const weight = (bytes: number) =>
    bytes < 999_500
      ? format(t.raceKb, { count: number(bytes / 1000, 0) })
      : format(t.raceMb, { count: number(bytes / 1_000_000, 1) });

  const values = {
    network: t[NETWORK_TEXT[networkId]],
    mine: seconds(mine.sharp),
    plain: seconds(plain.sharp),
    less: weight(mine.bytes),
    more: weight(plain.bytes),
  };
  const VERDICT_TEXT = {
    same: t.raceSame,
    sameBlur: t.raceSameBlur,
    lighter: t.raceLighter,
    faster: t.raceFaster,
  };
  const verdict = running
    ? format(t.raceRunning, values)
    : raced
      ? format(VERDICT_TEXT[verdictOf(plain, mine, habits)], values)
      : t.raceQuestion;

  const lane = (own: boolean, run: Run) => {
    const { photos, bytes } = progress(run, time);
    return (
      <div className="min-w-0">
        <div className="grid gap-1 text-[0.9375rem] leading-[1.3] font-semibold @min-[34rem]/race:flex @min-[34rem]/race:items-baseline @min-[34rem]/race:justify-between">
          <span className={cn(own && "text-primary-text")}>
            {own ? t.raceMine : t.racePlain}
          </span>
          <span
            className={cn(
              "font-display text-[1.75rem] leading-none font-normal whitespace-nowrap tabular-nums",
              own && "text-primary-text",
            )}
          >
            {seconds(Math.min(time, run.sharp))}
          </span>
        </div>
        <div className="mt-2 aspect-[412/880] overflow-hidden rounded-[18px] bg-white ring-4 ring-surface-raised">
          {data.photos.map((photo, index) => (
            <Shot
              key={index}
              photo={photo}
              part={partOf(run.spans[index], time)}
              // The newest formats arrive whole; a JPEG draws from the top.
              whole={own && habits.format}
              blur={own && habits.blur}
            />
          ))}
        </div>
        <Film total={data.total} filled={photos} own={own} />
        <p className="mt-2.5 text-[0.8125rem] leading-[1.4] text-muted tabular-nums">
          <span className="block text-lg font-semibold text-foreground">
            {weight(bytes)}
          </span>
          {format(t.raceCount, { count: photos, total: data.total })}
        </p>
      </div>
    );
  };

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="dark @container/race my-10 rounded-lg bg-background p-4 text-foreground sm:p-8"
    >
      <p
        id={data.title ? undefined : `${id}-title`}
        className="type-label text-muted"
      >
        {t.race}
      </p>
      {data.title && (
        <p
          id={`${id}-title`}
          className="mt-2 font-display text-[clamp(2rem,1.6rem+1.6vw,2.75rem)] leading-[0.95] text-balance uppercase"
        >
          {data.title}
        </p>
      )}

      <fieldset className="mt-5 grid grid-cols-3 gap-1 rounded-md bg-surface-raised p-1">
        <legend className="sr-only">{t.raceNetwork}</legend>
        {NETWORKS.map((entry) => (
          <label key={entry.id} className="relative cursor-pointer">
            <input
              type="radio"
              name={`${id}-network`}
              checked={entry.id === networkId}
              onChange={() => {
                setNetworkId(entry.id);
                reset();
              }}
              className="peer absolute inset-0 size-full cursor-pointer opacity-0"
            />
            <span className="grid min-h-11 place-items-center rounded-sm px-1 text-center text-[0.9375rem] font-medium text-muted transition-colors duration-150 peer-checked:bg-foreground peer-checked:text-background peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
              {t[NETWORK_TEXT[entry.id]]}
            </span>
          </label>
        ))}
      </fieldset>

      <div
        aria-hidden="true"
        className="mt-5 grid grid-cols-2 gap-3 @min-[34rem]/race:mx-auto @min-[34rem]/race:max-w-[460px] @min-[34rem]/race:gap-8"
      >
        {lane(false, plain)}
        {lane(true, mine)}
      </div>

      <div className="mt-5 grid justify-items-center">
        <button
          type="button"
          onClick={press}
          className="group/shutter flex min-w-30 flex-col items-center gap-2 rounded-md px-4 py-1 text-[0.9375rem] font-medium outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span
            aria-hidden="true"
            className="grid size-17 place-items-center rounded-full border-4 border-foreground"
          >
            <span
              className={cn(
                "size-13 bg-foreground transition-[scale,border-radius] duration-200 ease-out group-active/shutter:scale-[0.88] motion-reduce:transition-none",
                running ? "scale-50 rounded-sm" : "rounded-[26px]",
              )}
            />
          </span>
          {running ? t.raceSkip : raced ? t.raceAgain : t.raceStart}
        </button>
      </div>

      <p
        role="status"
        className="mt-5 min-h-[4.05em] text-[1.1875rem] leading-[1.35] font-semibold tracking-[-0.01em] text-pretty @min-[34rem]/race:min-h-[2.7em] @min-[34rem]/race:text-center"
      >
        {verdict}
      </p>

      <fieldset className="mt-5 min-w-0 border-t border-border">
        <legend className="sr-only">{t.raceHabits}</legend>
        <p
          aria-hidden="true"
          className="pt-5 pb-3 text-[0.9375rem] font-semibold"
        >
          {t.raceHabits}
        </p>
        <div className="grid grid-cols-1 @min-[34rem]/race:grid-cols-2 @min-[34rem]/race:gap-x-8">
          {HABITS.map((habit) => {
            const [name, why] = HABIT_TEXT[habit];
            return (
              <label
                key={habit}
                className="flex min-h-15 cursor-pointer items-center justify-between gap-4 border-b border-border py-2 text-[0.9375rem] leading-[1.35]"
              >
                <span>
                  {t[name]}
                  <span
                    id={`${id}-${habit}`}
                    className="block text-[0.8125rem] text-muted"
                  >
                    {format(t[why], {
                      near: Math.min(network.near, data.total),
                      total: data.total,
                    })}
                  </span>
                </span>
                <span className="relative h-8 w-13 shrink-0">
                  <input
                    type="checkbox"
                    role="switch"
                    checked={habits[habit]}
                    aria-label={t[name]}
                    aria-describedby={`${id}-${habit}`}
                    onChange={(event) => {
                      setHabits({ ...habits, [habit]: event.target.checked });
                      reset();
                    }}
                    className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-full bg-[#48484a] transition-colors duration-200 checked:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-[3px] left-[3px] size-6.5 rounded-full bg-white transition-[translate] duration-200 ease-out peer-checked:translate-x-5 motion-reduce:transition-none"
                  />
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      {note && (
        <p className="mt-4 text-[0.8125rem] leading-[1.55] text-muted">
          {note}
        </p>
      )}
    </section>
  );
}

// One photo on a phone's screen, as much of it as has arrived.
function Shot({
  photo,
  part,
  whole,
  blur,
}: {
  photo: RacePhoto;
  part: number;
  whole: boolean;
  blur: boolean;
}) {
  const image = responsiveImage(photo.url, PHOTO_WIDTHS);
  const placeholder = blur ? placeholderUrl(photo.url) : null;
  const ratio = Math.min(1.6, Math.max(0.75, photo.width / photo.height));
  return (
    <div
      style={{
        aspectRatio: String(ratio),
        backgroundImage: placeholder ? `url(${placeholder})` : undefined,
      }}
      className="relative mb-[3%] overflow-hidden bg-[#e8e8ed] bg-cover bg-center"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary, sized by srcset */}
      <img
        src={image.src}
        srcSet={image.srcSet}
        sizes="215px"
        width={photo.width}
        height={photo.height}
        alt=""
        loading="lazy"
        decoding="async"
        style={
          whole
            ? { opacity: part === 1 ? 1 : 0 }
            : { clipPath: `inset(0 0 ${(1 - part) * 100}% 0)` }
        }
        className={cn(
          "absolute inset-0 size-full object-cover",
          whole &&
            part === 1 &&
            "transition-opacity duration-250 motion-reduce:transition-none",
        )}
      />
    </div>
  );
}

// The whole gallery as small squares, filled as photos arrive. Drawn again only when
// one does, not at every frame.
const Film = memo(function Film({
  total,
  filled,
  own,
}: {
  total: number;
  filled: number;
  own: boolean;
}) {
  return (
    <div className="mt-3.5 grid grid-cols-[repeat(15,minmax(0,1fr))] gap-[3px]">
      {Array.from({ length: total }, (_, index) => (
        <span
          key={index}
          className={cn(
            "aspect-square rounded-[2px]",
            index >= filled
              ? "bg-surface-raised"
              : own
                ? "bg-[#3b82f6]"
                : "bg-foreground",
          )}
        />
      ))}
    </div>
  );
});
