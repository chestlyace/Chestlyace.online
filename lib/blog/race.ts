import type { Race, RaceSizes } from "./blocks";

// The sums of the `race` block: how long a gallery takes on a made-up network, the plain
// way and with habits that can be switched off. The sizes are measured and written in the
// post; the network is a model. Pure, so the block, the DEV export and the tests share it.

export const HABITS = ["cut", "format", "near", "blur"] as const;
export type Habit = (typeof HABITS)[number];
export type Habits = Record<Habit, boolean>;

export const PLAIN: Habits = {
  cut: false,
  format: false,
  near: false,
  blur: false,
};
export const ALL_HABITS: Habits = {
  cut: true,
  format: true,
  near: true,
  blur: true,
};

export type NetworkId = "3g" | "slow4g" | "fast4g";
export type Network = {
  id: NetworkId;
  /** Bytes a second. */
  speed: number;
  /** Seconds before the first byte. */
  wait: number;
  /** Photos a browser starts for a phone, on the screen and below it. */
  near: number;
};

// Chrome DevTools' own throttling presets, so a reader can check them on a real page.
// Chrome starts lazy pictures 1,250px before the screen on 4G and 2,500px on slower
// connections (web.dev, "Browser-level image lazy loading"): about 6 and 10 photos of a
// phone's one-column gallery.
export const NETWORKS: readonly Network[] = [
  { id: "3g", speed: (400 * 1000) / 8, wait: 2, near: 10 },
  { id: "slow4g", speed: (1440 * 1000) / 8, wait: 0.5625, near: 10 },
  { id: "fast4g", speed: (8100 * 1000) / 8, wait: 0.165, near: 6 },
];

/** Pictures downloaded at once. */
const AT_ONCE = 10;

/** One photo's bytes with these habits. */
export function bytesOf(sizes: RaceSizes, { cut, format }: Habits): number {
  const kilobytes =
    cut && format
      ? sizes.both
      : cut
        ? sizes.cut
        : format
          ? sizes.format
          : sizes.stored;
  return kilobytes * 1000;
}

export type Span = { start: number; end: number; bytes: number };
export type Run = {
  /** When each photo starts and ends, in seconds; only the ones that load. */
  spans: Span[];
  /** When every photo on the screen is there. */
  sharp: number;
  /** When the last photo is. */
  done: number;
  bytes: number;
};

/** Downloads that share a line equally, `AT_ONCE` at a time, starting at `from`. */
function share(sizes: readonly number[], speed: number, from: number): Span[] {
  const spans = sizes.map((bytes) => ({ start: from, end: from, bytes }));
  const left = [...sizes];
  let active: number[] = [];
  let next = 0;
  let now = from;
  while (next < sizes.length || active.length > 0) {
    while (active.length < AT_ONCE && next < sizes.length) {
      spans[next].start = now;
      active.push(next++);
    }
    const least = Math.min(...active.map((index) => left[index]));
    now += (least * active.length) / speed;
    for (const index of active) {
      left[index] -= least;
      if (left[index] < 0.5) spans[index].end = now;
    }
    active = active.filter((index) => left[index] >= 0.5);
  }
  return spans;
}

/** What is on the screen goes first, then the rest, as browsers do. */
export function runRace(race: Race, network: Network, habits: Habits): Run {
  const loaded = habits.near
    ? Math.min(Math.max(network.near, race.photos.length), race.total)
    : race.total;
  const shown = race.photos.map((photo) => bytesOf(photo.sizes, habits));
  const below = new Array<number>(loaded - shown.length).fill(
    bytesOf(race.rest, habits),
  );
  const first = share(shown, network.speed, network.wait);
  const sharp = Math.max(...first.map((span) => span.end));
  const spans = [...first, ...share(below, network.speed, sharp)];
  return {
    spans,
    sharp,
    done: Math.max(...spans.map((span) => span.end)),
    bytes: spans.reduce((sum, span) => sum + span.bytes, 0),
  };
}

/** How much of a photo has arrived at `time`, from 0 to 1. */
export const partOf = (span: Span | undefined, time: number): number =>
  !span || time <= span.start
    ? 0
    : time >= span.end
      ? 1
      : (time - span.start) / (span.end - span.start);

/** What one phone has at `time`. */
export function progress(run: Run, time: number) {
  let photos = 0;
  let bytes = 0;
  for (const span of run.spans) {
    const part = partOf(span, time);
    bytes += span.bytes * part;
    if (part === 1) photos++;
  }
  return { photos, bytes };
}

export type Verdict = "same" | "sameBlur" | "lighter" | "faster";

/** What the race shows: which sentence is true of these two runs. */
export function verdictOf(plain: Run, mine: Run, habits: Habits): Verdict {
  if (plain.bytes - mine.bytes < 1) return habits.blur ? "sameBlur" : "same";
  return plain.sharp - mine.sharp < 0.05 ? "lighter" : "faster";
}
