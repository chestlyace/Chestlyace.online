// The widths Community's pictures are served at, in one place so the pages and the
// warm-up (lib/warm/urls.ts) agree. The opening photo's are with its shapes (crop.ts).

/** A photo or quote screen (design.md §13.82); a slow phone takes the first two. */
export const SCREEN_WIDTHS = [480, 1100, 2000] as const;
/** A badge's picture (§13.77). */
export const BADGE_WIDTH = 480;
/** The same in the hand, where the card is up to 300px wide (§13.80). */
export const HELD_BADGE_WIDTH = 1100;
/** A video's still, before it plays (§13.82). */
export const POSTER_WIDTH = 1100;
/** Someone the owner met (§13.82). */
export const PERSON_WIDTH = 480;
/** A certificate (§13.88): on the home's line, on its own screen, read large. */
export const CERTIFICATE_WIDTHS = [480, 900, 1800] as const;
/** A frame of the contact sheet (§13.83). */
export const FRAME_WIDTH = 480;
/** A frame of the wall (§13.86). */
export const WALL_WIDTHS = [240, 480] as const;
