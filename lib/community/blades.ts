// The camera's shutter as a `clip-path` (design.md §13.81). Pure.

const BLADES = 7;

/** The screen with a seven-sided hole of `radius` in its middle, turned by `angle`. */
export function shutterHole(
  width: number,
  height: number,
  radius: number,
  angle: number,
): string {
  const px = (x: number, y: number) => `${x.toFixed(1)}px ${y.toFixed(1)}px`;
  const corners = Array.from({ length: BLADES + 1 }, (_, blade) => {
    const at = angle + (blade * Math.PI * 2) / BLADES;
    return px(
      width / 2 + Math.cos(at) * radius,
      height / 2 + Math.sin(at) * radius,
    );
  });
  const edge = [px(0, 0), px(width, 0), px(width, height), px(0, height)];
  return `polygon(evenodd, ${[...edge, edge[0], ...corners, edge[0]].join(", ")})`;
}

/** Wide enough that the whole screen is inside the hole. */
export const openRadius = (width: number, height: number) =>
  Math.hypot(width, height) * 0.6;
