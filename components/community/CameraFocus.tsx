"use client";

import { Fragment, useEffect, useState } from "react";
import {
  bracketSize,
  freePoints,
  nextLocks,
  stillLocks,
  type Lock,
  type Obstacle,
} from "@/lib/community/camera";
import { drawnScale, pointInView, type Box } from "@/lib/community/crop";
import type { Point } from "@/lib/community/focus";
import { FocusBrackets } from "./marks";

// The camera looking for people (design.md §13.79): brackets lock onto the points the
// owner tapped, a new one every 950ms and four at a time. The photo is grey, and shows its
// own colour inside each of them.

const EVERY = 950;

export function CameraFocus({
  points,
  picture,
  source,
  box,
  view,
  behind,
  running,
  still,
}: {
  /** 0 to 1 across and down the whole photo. */
  points: readonly Point[];
  picture: { width: number; height: number };
  /** The file the photo is showing; empty until it is there. */
  source: string;
  /** The part of the photo that is shown. */
  box: Box;
  /** The photo's box on the page. */
  view: { width: number; height: number };
  /** What hides a point, in that box: the badges, the title and the screen's edges. */
  behind: {
    cards: readonly Obstacle[];
    title: number;
    left: number;
    right: number;
  };
  running: boolean;
  still: boolean;
}) {
  const size = bracketSize(picture.height * drawnScale(box, view));
  const free = freePoints(
    points.flatMap((point) => pointInView(point, picture, box, view) ?? []),
    size,
    behind,
  );
  const key = JSON.stringify(free);
  const [locks, setLocks] = useState<Lock[]>([]);

  useEffect(() => {
    if (still || !running) return;
    const spots: Point[] = JSON.parse(key);
    if (spots.length === 0) return;
    let now: { locks: Lock[]; from: number } = { locks: [], from: 0 };
    const timer = setInterval(() => {
      if (document.hidden) return;
      now = nextLocks(now.locks, spots, now.from, size, Date.now());
      setLocks(now.locks);
    }, EVERY);
    return () => {
      clearInterval(timer);
      // The layout changed or a badge was picked up: these places may be wrong now.
      setLocks([]);
    };
  }, [key, size, running, still]);

  return (still ? stillLocks(free, size) : locks).map((lock) => (
    <Fragment key={lock.key}>
      {source && (
        <InColour lock={lock} size={size} view={view} source={source} />
      )}
      <FocusBrackets
        x={lock.x / view.width}
        y={lock.y / view.height}
        size={size}
        leaving={lock.leaving}
        className="focus-lock"
      />
    </Fragment>
  ));
}

/** The photo again, in colour, seen through a window the size of the bracket. */
function InColour({
  lock,
  size,
  view,
  source,
}: {
  lock: Lock;
  size: number;
  view: { width: number; height: number };
  source: string;
}) {
  // Whole pixels, so both copies are drawn on the same ones.
  const left = Math.round(lock.x - size / 2);
  const top = Math.round(lock.y - size / 2);
  return (
    <span
      aria-hidden="true"
      data-leaving={lock.leaving || undefined}
      className="focus-colour pointer-events-none absolute"
      style={{ left, top, width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- the file under it */}
      <img
        src={source}
        alt=""
        className="absolute max-w-none object-cover object-bottom"
        style={{
          left: -left,
          top: -top,
          width: view.width,
          height: view.height,
        }}
      />
    </span>
  );
}
