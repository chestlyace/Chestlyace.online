import type { ScreenForm } from "@/lib/admin/communityForm";
import type { Point } from "@/lib/community/focus";
import type { FocusOf } from "./faces";

// The browser's side of "Centre on faces" (design.md §13.89, D101): one call to
// POST /api/admin/community/faces, what its answer changes in the form, and the wording.
// No React here.

export type FacesPicture = {
  id: string;
  url: string;
  width: number;
  height: number;
};

export type FacesOutcome<T> =
  | { ok: true; answer: T }
  | { ok: false; problem: "cancelled" | "not-configured" | "failed" };

async function ask<T>(
  what: "focus" | "points",
  pictures: FacesPicture[],
  read: (body: Record<string, unknown>) => T[] | undefined,
  signal: AbortSignal,
  send: typeof fetch,
): Promise<FacesOutcome<T[]>> {
  try {
    const response = await send("/api/admin/community/faces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ for: what, pictures }),
      signal,
    });
    const body = (await response.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;
    const answer = response.ok ? read(body) : undefined;
    if (Array.isArray(answer)) return { ok: true, answer };
    return {
      ok: false,
      problem: response.status === 503 ? "not-configured" : "failed",
    };
  } catch {
    return { ok: false, problem: signal.aborted ? "cancelled" : "failed" };
  }
}

/** Where the camera should look in each picture. Never throws. */
export const askFocus = (
  pictures: FacesPicture[],
  signal: AbortSignal,
  send: typeof fetch = fetch,
) =>
  ask<FocusOf>(
    "focus",
    pictures,
    (body) => body.pictures as FocusOf[] | undefined,
    signal,
    send,
  );

/** A point on each face of the opening photo. Never throws. */
export const askPoints = (
  picture: Omit<FacesPicture, "id">,
  signal: AbortSignal,
  send: typeof fetch = fetch,
) =>
  ask<Point>(
    "points",
    [{ ...picture, id: "P01" }],
    (body) => body.points as Point[] | undefined,
    signal,
    send,
  );

// ---- an event's photos ---------------------------------------------------------------

export type Placed = Pick<ScreenForm, "focusX" | "focusY" | "focusSize">;

/** Still at the default centre: nobody placed it. */
export const atCentre = ({ focusX, focusY }: Placed) =>
  focusX === 0.5 && focusY === 0.5;

/** The pictures to ask about, named by their row. */
export const toCentre = (screens: readonly ScreenForm[]): FacesPicture[] =>
  screens
    .filter(atCentre)
    .map(({ key, url, width, height }) => ({ id: key, url, width, height }));

/**
 * What an answer changes in the photos as they are when it arrives: the focus point of
 * those still at the centre, and how much to frame where it was never set. A picture
 * without a face is left as it is.
 */
export function placesFrom(
  screens: readonly ScreenForm[],
  answer: readonly FocusOf[],
): Map<string, Placed> {
  const places = new Map<string, Placed>();
  for (const screen of screens) {
    const found = answer.find(({ id }) => id === screen.key);
    if (!found || found.note.faces === 0 || !atCentre(screen)) continue;
    places.set(screen.key, {
      focusX: found.focusX,
      focusY: found.focusY,
      focusSize: screen.focusSize ?? found.focusSize,
    });
  }
  return places;
}

export const withPlaces = (
  screens: ScreenForm[],
  places: ReadonlyMap<string, Placed>,
): ScreenForm[] =>
  screens.map((screen) => ({ ...screen, ...places.get(screen.key) }));

/** What those photos held before, for Undo. */
export const placesNow = (
  screens: readonly ScreenForm[],
  keys: Iterable<string>,
): Map<string, Placed> => {
  const wanted = new Set(keys);
  return new Map(
    screens
      .filter(({ key }) => wanted.has(key))
      .map(({ key, focusX, focusY, focusSize }) => [
        key,
        { focusX, focusY, focusSize },
      ]),
  );
};

// ---- the wording ---------------------------------------------------------------------

const counted = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

export const FACES_TEXT = {
  button: "Centre on faces",
  replace: "Replace my points",
  busy: "Finding faces…",
  photosHelper:
    "Looks for faces in the photos you haven't placed yet. Check them before you save.",
  pointsHelper:
    "Puts a point on each face, 40 at most. Look at them before you save.",
  allPlaced: "Every picture already has its focus point.",
  off: "Finding faces isn't set up.",
  failed: "Couldn't find faces.",
  working: (pictures: number) =>
    `Finding faces in ${counted(pictures, "picture")}`,
  noFace: "No face found. Nothing changed.",
  ownPoints: "You placed points meanwhile, so they stay.",
  points: (faces: number) =>
    `${counted(faces, "face")} found. Look at them, then save.`,
  ask: (points: number) =>
    `Replace your ${counted(points, "point")} with the faces found?`,
} as const;

/** "8 pictures centred, no face found in 2, 1 couldn't be read." */
export function centredText(
  asked: number,
  answer: readonly FocusOf[],
  placed: number,
): string {
  const none = answer.filter(({ note }) => note.faces === 0).length;
  const unread = asked - answer.length;
  const parts = [
    placed > 0
      ? `${counted(placed, "picture")} centred`
      : "No picture was centred",
    ...(none > 0 ? [`no face found in ${none}`] : []),
    ...(unread > 0 ? [`${unread} couldn't be read`] : []),
  ];
  return `${parts.join(", ")}.${placed > 0 ? " Check them, then save." : ""}`;
}
