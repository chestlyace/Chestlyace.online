import { FOCUS_SIZE, clampShare, type Point } from "@/lib/community/focus";
import type { Face } from "@/lib/rekognition";

// Where the camera should look, worked out from the faces in a picture (D101,
// docs/content-schema.md §5b). Pure. The boxes go in and only a point, a size and a note
// without positions come out.

type Size = { width: number; height: number };

/** How good a picture is for its faces. It says nothing about where they are. */
export type FaceNote = {
  faces: number;
  /** Of the best ones, three at most. */
  sharp: number;
  smiling: number;
  eyesClosed: number;
};

export type FocusFound = Point & {
  /** Absent with no face. */
  focusSize?: number;
  note: FaceNote;
};

/** How much of a picture a phone's screen shows (design.md §13.87). */
const PHONE = 390 / 700;
/** The brackets around a face, by its height. */
const ROOM = 1.6;
/** How good a face must be, beside the best, to be framed with it. */
const NEAR = 0.55;
const SHARP = 0.5;

const middle = (face: Face): Point => ({
  x: face.x + face.width / 2,
  y: face.y + face.height / 2,
});

/** Large, sharp, eyes open, smiling, nothing in front. */
const score = (face: Face) =>
  face.height *
  (0.2 + 0.8 * face.sharpness) *
  (face.eyesOpen ? 1 : 0.6) *
  (face.smiling ? 1.15 : 1) *
  (face.covered ? 0.6 : 1);

/** The box around some faces and the square the brackets need for it, in pixels. */
function around(faces: readonly Face[], picture: Size) {
  const left = Math.min(...faces.map((f) => f.x)) * picture.width;
  const top = Math.min(...faces.map((f) => f.y)) * picture.height;
  const right = Math.max(...faces.map((f) => f.x + f.width)) * picture.width;
  const bottom = Math.max(...faces.map((f) => f.y + f.height)) * picture.height;
  const tallest = Math.max(...faces.map((f) => f.height)) * picture.height;
  return {
    x: (left + right) / 2 / picture.width,
    y: (top + bottom) / 2 / picture.height,
    // One face gets 1.6 times its height; a group the same room at its edges.
    side:
      Math.max(faces.length > 1 ? right - left : 0, bottom - top) +
      (ROOM - 1) * tallest,
  };
}

/** The focus point of a picture: its best face, or the best two or three together. */
export function focusFrom(faces: readonly Face[], picture: Size): FocusFound {
  const ranked = [...faces].sort((a, b) => score(b) - score(a));
  const best = ranked
    .slice(0, 3)
    .filter((face) => score(face) >= NEAR * score(ranked[0]));
  const note: FaceNote = {
    faces: faces.length,
    sharp: best.filter((face) => face.sharpness >= SHARP).length,
    smiling: best.filter((face) => face.smiling).length,
    eyesClosed: best.filter((face) => !face.eyesOpen).length,
  };
  if (best.length === 0) return { x: 0.5, y: 0.5, note };

  // As many of them as a phone shows at once, inside the largest brackets.
  const fits = Math.min(
    picture.width,
    picture.height * PHONE,
    picture.height * FOCUS_SIZE.max,
  );
  const groups = [
    best,
    ...(best.length === 3 ? [best.slice(0, 2), [best[0], best[2]]] : []),
  ];
  const group = groups.find(
    (some) => some.length > 1 && around(some, picture).side <= fits,
  );
  const frame = around(group ?? [best[0]], picture);
  return {
    x: clampShare(frame.x),
    y: clampShare(frame.y),
    focusSize:
      Math.round(
        Math.min(
          FOCUS_SIZE.max,
          Math.max(FOCUS_SIZE.min, frame.side / picture.height),
        ) * 100,
      ) / 100,
    note,
  };
}

/** A point on each face, the largest first, `most` at most: the opening photo's. */
export const pointsFrom = (faces: readonly Face[], most: number): Point[] =>
  [...faces]
    .sort((a, b) => b.height - a.height)
    .slice(0, most)
    .map(middle)
    .map(({ x, y }) => ({ x: clampShare(x), y: clampShare(y) }));
