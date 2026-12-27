// Where the badges hang (design.md §13.78): one row on a laptop, rows of three on a phone,
// for any number of them. The opening grows taller before a badge gets too small to read.
// Pure.

import { bracketSize } from "./camera";

export const CARD_RATIO = 1.46;
export const MIN_CARD = 96;
/** The strap ends this far above the screen, so a swing never shows its end. */
export const ABOVE = 12;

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
}: {
  /** From 760px, as the page's styles measure it: with the scrollbar. */
  wide: boolean;
  width: number;
  /** The opening's height before it grows. */
  height: number;
  /** How much the title and intro take at the bottom. */
  title: number;
  events: number;
}): RackLayout {
  return laptop
    ? wide(width, height, title, events + 1)
    : phone(width, height, title, events);
}

function wide(
  width: number,
  height: number,
  title: number,
  count: number,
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
  const across = Math.ceil(count / rows);
  // A row needs its badges' height and some drop between them.
  const rowHeight = cardHeight * 1.3;
  const grown = Math.max(height, top + rows * rowHeight + title);
  const zone = (grown - title - top) / rows;
  const drop = zone - cardHeight;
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
): RackLayout {
  // The blank badge only fills a gap, or an empty rack.
  const blank = events % 3 !== 0 || events === 0;
  const count = events + (blank ? 1 : 0);
  const rows = Math.ceil(count / 3);
  const step = 0.96;
  const tall = 1 + step * (rows - 1) + 0.08;
  const fits = (height - title - PHONE_TOP) / tall / CARD_RATIO;
  const card = Math.max(MIN_CARD, Math.min(LARGEST.phone, width * 0.3, fits));
  const cardHeight = card * CARD_RATIO;
  const grown = Math.max(height, PHONE_TOP + cardHeight * tall + title);
  const room = grown - title - PHONE_TOP - cardHeight;
  const gaps = Math.max(1, rows - 1);
  // Close enough to read as one rack, and off the title by a row of faces with their
  // brackets, unless that would put the rows on top of each other.
  const faces = bracketSize(grown) + 20 + 0.04 * cardHeight;
  const between = Math.min(
    room / gaps,
    1.25 * cardHeight,
    Math.max(1.02 * cardHeight, (room - faces) / gaps),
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
    height: grown,
    spots,
    blank,
  };
}
