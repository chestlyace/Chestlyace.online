import type { Point } from "./focus";

// Which points of the opening photo the camera's brackets lock onto, and when (design.md
// §13.79). Pixels of the photo's box. Pure.

export type Obstacle = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};
export type Lock = Point & { key: number; leaving?: boolean };

export const AT_ONCE = 4;
/** Above this is the header. */
const HEADER = 90;

/** A bracket, for a photo drawn `drawn` pixels high from its top to its bottom. */
export const bracketSize = (drawn: number): number =>
  Math.round(Math.max(30, drawn * 0.067));

/** The points nothing hides: not a badge, the title, the header or the screen's edge. */
export function freePoints(
  points: readonly Point[],
  size: number,
  {
    cards,
    title,
    left,
    right,
  }: {
    cards: readonly Obstacle[];
    /** Where the title starts. */
    title: number;
    left: number;
    right: number;
  },
): Point[] {
  const edge = size * 0.7;
  const near = size * 0.12;
  return points.filter(
    ({ x, y }) =>
      x >= left + edge &&
      x <= right - edge &&
      y >= HEADER &&
      y <= title - 30 &&
      !cards.some(
        (card) =>
          x > card.left - near &&
          x < card.right + near &&
          y > card.top - near &&
          y < card.bottom + near,
      ),
  );
}

const apart = (a: Point, b: Point, size: number) =>
  Math.hypot(a.x - b.x, a.y - b.y) >= size * 1.2;

/** A stride with no common factor visits every point before one comes back. */
const strideFor = (count: number) =>
  [11, 7, 5, 3, 2].find((n) => n < count && count % n !== 0) ?? 1;

/**
 * One tick: the next point that is clear of the locked ones takes a bracket, and the oldest
 * leaves when there are too many. When no point is left the oldest only leaves, and its
 * point is free at the next tick, so the brackets never freeze. `from` is where in the
 * points to go on, and comes back moved.
 */
export function nextLocks(
  locks: readonly Lock[],
  points: readonly Point[],
  from: number,
  size: number,
  key: number,
): { locks: Lock[]; from: number } {
  const staying = locks.filter((lock) => !lock.leaving);
  const letGo = (keep: number) =>
    staying.map((lock, index) =>
      index < staying.length - keep ? { ...lock, leaving: true } : lock,
    );
  const stride = strideFor(points.length);
  for (let tried = 1; tried <= points.length; tried++) {
    const at = (from + tried * stride) % points.length;
    if (!staying.every((lock) => apart(lock, points[at], size))) continue;
    return {
      locks: [...letGo(AT_ONCE - 1), { ...points[at], key }],
      from: at,
    };
  }
  return { locks: letGo(staying.length - 1), from };
}

/** For reduced motion: brackets that stay, spread over the points. */
export function stillLocks(points: readonly Point[], size: number): Lock[] {
  let locks: Lock[] = [];
  let from = 0;
  for (let n = 0; n < Math.min(AT_ONCE, points.length); n++) {
    const next = nextLocks(locks, points, from, size, n);
    if (next.locks.length <= locks.length) break;
    ({ locks, from } = next);
  }
  return locks;
}
