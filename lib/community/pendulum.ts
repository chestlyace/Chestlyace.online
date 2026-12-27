// A badge on its strap (design.md §13.78): a small pendulum, with a second, looser swing
// for the card on its clip. Angles in radians, lengths in pixels, time in seconds. Pure.

export type Swing = {
  /** The strap's angle and speed. */
  angle: number;
  speed: number;
  /** The card's own angle on its clip, and its speed. */
  clip: number;
  clipSpeed: number;
};

export const atRest = (): Swing => ({
  angle: 0,
  speed: 0,
  clip: 0,
  clipSpeed: 0,
});

/** How a badge starts when the page opens: held to one side, by its place on the rack. */
export const swingingIn = (index: number): Swing => ({
  ...atRest(),
  angle: (index % 2 ? 1 : -1) * (0.1 + 0.03 * (index % 4)),
});

/** The push a badge gets when someone comes back from an event: less on a long strap. */
export const comingBack = (index: number, strap: number): number =>
  (index % 2 ? 0.4 : -0.4) * Math.min(1, 160 / strap);

/** The longest step, so a slow frame can't throw a badge. */
export const MAX_STEP = 0.032;
export const MAX_ANGLE = 1;
export const MAX_SPEED = 6;
/** Less movement than this, in pixels, is a tap. */
export const DRAG_AFTER = 8;

const within = (value: number, most: number) =>
  Math.min(most, Math.max(-most, value));

export function step(swing: Swing, strap: number, seconds: number): void {
  const dt = Math.min(MAX_STEP, seconds);
  const pull =
    -(2600 / (strap + 60) + 6) * Math.sin(swing.angle) - 1.15 * swing.speed;
  swing.speed += pull * dt;
  swing.angle += swing.speed * dt;
  const follow =
    -70 * (swing.clip + swing.angle * 0.25) - 5 * swing.clipSpeed - pull * 0.35;
  swing.clipSpeed += follow * dt;
  swing.clip += swing.clipSpeed * dt;
}

export const isStill = (swing: Swing): boolean =>
  Math.abs(swing.angle) +
    Math.abs(swing.speed) +
    Math.abs(swing.clip) +
    Math.abs(swing.clipSpeed) <
  0.004;

/**
 * A finger moved a held badge: `dx` pixels from where it took hold, when the strap was at
 * `from`. `reach` is the distance from the hook to the middle of the card.
 */
export function drag(
  swing: Swing,
  from: number,
  dx: number,
  reach: number,
  seconds: number,
): void {
  const angle = within(from - Math.atan2(dx, reach), MAX_ANGLE);
  const moved = angle - swing.angle;
  swing.speed = swing.speed * 0.5 + (moved / Math.max(0.008, seconds)) * 0.5;
  swing.clipSpeed -= moved * 3;
  swing.clip *= 0.9;
  swing.angle = angle;
}

export function release(swing: Swing): void {
  swing.speed = within(swing.speed, MAX_SPEED);
}

export type Hanging = Swing & { x: number; strap: number };

/** A held badge pushes a neighbour it touches. */
export function nudge(
  held: Hanging,
  other: Hanging,
  card: { width: number; height: number },
): void {
  if (Math.abs(held.strap - other.strap) > card.height * 0.8) return;
  const side = Math.sign(other.x - held.x);
  const rest = Math.min(Math.abs(other.x - held.x), card.width);
  const at = (badge: Hanging) => badge.x - Math.sin(badge.angle) * badge.strap;
  const gap = side * (at(other) - at(held));
  if (gap < rest - 4) other.speed -= side * (rest - gap) * 0.0035;
}
