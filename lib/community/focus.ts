// Keeping a picture's focus point in view (design.md §13.82, §13.87). Pure.

export type Point = { x: number; y: number };

/** How much of a picture's height the brackets frame; `usual` when it was never set. */
export const FOCUS_SIZE = { min: 0.1, max: 0.6, usual: 0.26 } as const;

/** How much of a picture's height a face on the wall takes. */
export const FACE_SIZE = { min: 0.1, max: 1, usual: 0.35 } as const;

/** The brackets' size in pixels, for a picture drawn `height` high in the area it is seen in. */
export const framePixels = (
  focusSize: number | null | undefined,
  height: number,
  seen: { width: number; height: number },
): number =>
  Math.round(
    Math.min(
      seen.width * 0.94,
      // A tall picture on a wide screen is drawn much higher than the screen.
      seen.height * 0.9,
      Math.max(56, (focusSize ?? FOCUS_SIZE.usual) * height),
    ),
  );

export const clampShare = (value: number) =>
  Math.min(1, Math.max(0, Math.round(value * 1000) / 1000));

/**
 * The `object-position` that puts the focus point as near the middle of the box as the
 * picture's edges allow, for a picture that covers its box (`object-fit: cover`). Ratios
 * are width over height.
 */
export function focusPosition(
  picture: { width: number; height: number; focusX: number; focusY: number },
  boxRatio: number,
): string {
  const ratio = picture.width / picture.height;
  if (!Number.isFinite(ratio) || ratio <= 0) return "50% 50%";
  // The part of the picture the box shows along each side.
  const seenX = Math.min(1, boxRatio / ratio);
  const seenY = Math.min(1, ratio / boxRatio);
  const along = (focus: number, seen: number) =>
    seen >= 1
      ? 50
      : Math.round(clampShare((focus - seen / 2) / (1 - seen)) * 1000) / 10;
  return `${along(picture.focusX, seenX)}% ${along(picture.focusY, seenY)}%`;
}

/** The picture placed by its view where it has one, not by its focus point. */
export const byView = <
  P extends {
    focusX: number;
    focusY: number;
    viewX?: number | null;
    viewY?: number | null;
  },
>(
  picture: P,
): P => ({
  ...picture,
  focusX: picture.viewX ?? picture.focusX,
  focusY: picture.viewY ?? picture.focusY,
});

/** "62% across, 40% down" */
export const pointText = ({ x, y }: Point) =>
  `${Math.round(x * 100)}% across, ${Math.round(y * 100)}% down`;

/** Where a key moves a point: arrows by 1%, 10% with Shift, Home to the centre. */
export function movedByKey(
  point: Point,
  key: string,
  shift: boolean,
): Point | null {
  const step = shift ? 0.1 : 0.01;
  const by: Record<string, [number, number]> = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowUp: [0, -step],
    ArrowDown: [0, step],
  };
  if (key === "Home") return { x: 0.5, y: 0.5 };
  if (!Object.hasOwn(by, key)) return null;
  return {
    x: clampShare(point.x + by[key][0]),
    y: clampShare(point.y + by[key][1]),
  };
}

/**
 * Where the focus point is in a box its picture covers, 0 to 1 each way, when the picture
 * is placed by `focusPosition` on its view. Ratios are width over height.
 */
export function focusInBox(
  picture: {
    width: number;
    height: number;
    focusX: number;
    focusY: number;
    viewX?: number | null;
    viewY?: number | null;
  },
  boxRatio: number,
): Point {
  const [x, y] = focusPosition(byView(picture), boxRatio)
    .split(" ")
    .map((part) => parseFloat(part) / 100);
  const ratio = picture.width / picture.height;
  // How many boxes long the picture is, each way.
  const wide = Math.max(1, ratio / boxRatio);
  const high = Math.max(1, boxRatio / ratio);
  return {
    x: picture.focusX * wide - x * (wide - 1),
    y: picture.focusY * high - y * (high - 1),
  };
}
