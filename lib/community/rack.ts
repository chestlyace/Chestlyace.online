// Where the badges hang (design.md §13.78): one row on a laptop, rows of three on a phone,
// for any number of them. The opening grows taller before a badge gets too small to read.
// Pure.

import { bracketSize } from "./camera";

export const CARD_RATIO = 1.46;
export const MIN_CARD = 96;
/** The strap ends this far above the screen, so a swing never shows its end. */
export const ABOVE = 12;

/** How far a ribbon hangs under its card, in widths of the card. */
export const RIBBON = 0.2;

const LARGEST = { wide: 176, phone: 132 };
const PHONE_TOP = 84;
const EDGE = 12;
/** The least a badge keeps for itself when badges overlap by 40%. */
const SHOWN = 0.6;

// The mockup's stagger: how far down each badge hangs within its row, 0 to 1.
const WIDE_DROP = [0.35, 0.95, 0.1, 0.75, 0.2, 1, 0.05, 0.85, 0.15, 0.62];
const PHONE_DROP = [0.03, 0, 0.05, 0, -0.03, 0.04, 0, -0.02, 0];
const PHONE_X = [0.18, 0.5, 0.825];

export type Spot = {
  x: number;
  /** From the top of the opening to the top of the card. */
  top: number;
};
export type RackLayout = {
  card: { width: number; height: number };
  /** How far a ribbon hangs under a card; 0 when no event has one. */
  ribbon: number;
  /** Of the whole opening: the screen's, or more when the badges need it. */
  height: number;
  /** One for each event, then the blank badge's when it is shown. */
  spots: Spot[];
  blank: boolean;
};

export function rackLayout({
  wide: laptop,
  width,
  height,
  title,
  events,
  ribbons = false,
}: {
  /** From 760px, as the page's styles measure it: with the scrollbar. */
  wide: boolean;
  width: number;
  /** The opening's height before it grows. */
  height: number;
  /** How much the title and intro take at the bottom. */
  title: number;
  events: number;
  /** Any event has a ribbon: every card gets the room for one. */
  ribbons?: boolean;
}): RackLayout {
  return laptop
    ? wide(width, height, title, events + 1, ribbons)
    : phone(width, height, title, events, ribbons);
}

function wide(
  width: number,
  height: number,
  title: number,
  count: number,
  ribbons: boolean,
): RackLayout {
  const top = Math.max(PHONE_TOP - 6, height * 0.13);
  const largest = Math.min(LARGEST.wide, height * 0.24);
  // On a narrow laptop a little overlap keeps the badges large.
  const roomy = width < 1100 && height > 600 ? 1.4 : 1;
  const span = width - 2 * EDGE;
  let rows = 1;
  let card: number;
  for (;;) {
    const across = Math.ceil(count / rows);
    const least = MIN_CARD * ((across - 1) * SHOWN + 1);
    card = Math.min(largest, (width / (across + 0.55)) * roomy);
    if (card >= MIN_CARD) break;
    card = MIN_CARD;
    if (least <= span) break;
    rows += 1;
  }
  const cardHeight = card * CARD_RATIO;
  const ribbon = ribbons ? card * RIBBON : 0;
  const across = Math.ceil(count / rows);
  // A row needs its badges' height and some drop between them.
  const rowHeight = cardHeight * 1.3 + ribbon;
  const grown = Math.max(height, top + rows * rowHeight + title);
  const zone = (grown - title - top) / rows;
  const drop = zone - cardHeight - ribbon;
  const spots = Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / across);
    const place = index % across;
    const inRow = Math.min(across, count - row * across);
    return {
      x:
        inRow === 1
          ? width / 2
          : EDGE + card / 2 + (place * (span - card)) / (inRow - 1),
      top: top + row * zone + WIDE_DROP[index % WIDE_DROP.length] * drop,
    };
  });
  return {
    card: { width: card, height: cardHeight },
    ribbon,
    height: grown,
    spots,
    blank: true,
  };
}

function phone(
  width: number,
  height: number,
  title: number,
  events: number,
  ribbons: boolean,
): RackLayout {
  // The blank badge only fills a gap, or an empty rack.
  const blank = events % 3 !== 0 || events === 0;
  const count = events + (blank ? 1 : 0);
  const rows = Math.ceil(count / 3);
  const step = ribbons ? 0.99 : 0.96;
  const tall = 1 + step * (rows - 1) + 0.08;
  const ratio = CARD_RATIO + (ribbons ? RIBBON : 0);
  // Ribbons take the room the faces above the title had, so they get their own.
  const kept = (opening: number) => (ribbons ? bracketSize(opening) + 20 : 0);
  const fits = (height - title - PHONE_TOP - kept(height)) / tall / ratio;
  const card = Math.max(MIN_CARD, Math.min(LARGEST.phone, width * 0.3, fits));
  const cardHeight = card * CARD_RATIO;
  /** With its ribbon. */
  const full = card * ratio;
  const needs = PHONE_TOP + full * tall + title;
  let grown = Math.max(height, needs + kept(height));
  // A taller opening has a larger photo, and so larger brackets.
  if (ribbons) grown = Math.max(height, needs + kept(grown * 1.01));
  const room = grown - title - PHONE_TOP - full;
  const gaps = Math.max(1, rows - 1);
  // Close enough to read as one rack, and off the title by a row of faces with their
  // brackets, unless that would put the rows on top of each other.
  const faces = bracketSize(grown) + 20 + 0.04 * cardHeight;
  const between = Math.min(
    room / gaps,
    ribbons ? 1.2 * full : 1.25 * cardHeight,
    Math.max(ribbons ? step * full : 1.02 * cardHeight, (room - faces) / gaps),
  );
  const columns = count === 1 ? [0.5] : count === 2 ? [0.3, 0.7] : PHONE_X;
  const spots = Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / 3);
    const drop = row * between + PHONE_DROP[index % 9] * cardHeight;
    return {
      x: columns[index % 3] * width,
      top: PHONE_TOP + Math.min(room, Math.max(0, drop)),
    };
  });
  return {
    card: { width: card, height: cardHeight },
    ribbon: full - cardHeight,
    height: grown,
    spots,
    blank,
  };
}
