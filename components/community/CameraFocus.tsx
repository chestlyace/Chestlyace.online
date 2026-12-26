"use client";

import { useEffect, useState } from "react";
import { pointInView, type Box } from "@/lib/community/crop";
import type { Point } from "@/lib/community/focus";
import { FocusBrackets } from "./marks";

// The camera looking for people (design.md §13.79): brackets lock onto the points the
// owner tapped, a new one every 950ms and four at a time.

const EVERY = 950;
const AT_ONCE = 4;
const HEADER = 78;

type Lock = Point & { key: number; leaving?: boolean };

export type Obstacle = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

export function CameraFocus({
  points,
  picture,
  box,
  view,
  behind,
  running,
  still,
}: {
  /** 0 to 1 across and down the whole photo. */
  points: readonly Point[];
  picture: { width: number; height: number };
  /** The part of the photo that is shown. */
  box: Box;
  view: { width: number; height: number };
  /** What hides a point: the badges and the title. */
  behind: readonly Obstacle[];
  running: boolean;
  still: boolean;
}) {
  const size = Math.round(Math.min(64, Math.max(40, view.width * 0.045)));
  const near = size / 2 + 4;
  const free = points.flatMap((point) => {
    const at = pointInView(point, picture, box, view);
    if (!at) return [];
    const hidden =
      at.x < near ||
      at.x > view.width - near ||
      at.y < HEADER + near ||
      behind.some(
        (rect) =>
          at.x > rect.left - near &&
          at.x < rect.right + near &&
          at.y > rect.top - near &&
          at.y < rect.bottom + near,
      );
    return hidden ? [] : [at];
  });
  const key = JSON.stringify(free);
  const [locks, setLocks] = useState<Lock[]>([]);

  useEffect(() => {
    if (still || !running) return;
    const spots: Point[] = JSON.parse(key);
    if (spots.length === 0) return;
    let turn = 0;
    // A stride with no common factor visits every point before one comes back.
    const strides = [7, 5, 3, 2, 1];
    const stride =
      strides.find((n) => spots.length % n !== 0 && n < spots.length) ?? 1;
    const most = Math.min(AT_ONCE, spots.length);
    const next = () => {
      const spot = spots[(turn * stride) % spots.length];
      turn += 1;
      setLocks((now) => {
        const staying = now.filter((lock) => !lock.leaving);
        if (staying.some((lock) => lock.x === spot.x && lock.y === spot.y))
          return staying;
        const leaving = staying.length - most + 1;
        return [
          ...staying.map((lock, index) =>
            index < leaving ? { ...lock, leaving: true } : lock,
          ),
          { ...spot, key: Date.now() },
        ];
      });
    };
    const timer = setInterval(() => {
      if (!document.hidden) next();
    }, EVERY);
    return () => {
      clearInterval(timer);
      // The layout changed or a badge was picked up: these places may be wrong now.
      setLocks([]);
    };
  }, [key, running, still]);

  const shown: Lock[] = still
    ? spread(free, AT_ONCE).map((at, index) => ({ ...at, key: index }))
    : locks;
  return shown.map((lock) => (
    <FocusBrackets
      key={lock.key}
      x={lock.x / view.width}
      y={lock.y / view.height}
      size={size}
      leaving={lock.leaving}
      className="focus-lock"
    />
  ));
}

const spread = <T,>(items: readonly T[], most: number): T[] =>
  items.length <= most
    ? [...items]
    : Array.from(
        { length: most },
        (_, i) => items[Math.floor((i * items.length) / most)],
      );
