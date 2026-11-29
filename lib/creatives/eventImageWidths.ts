// The widths an event's images are served at (each a `srcset` of design.md §13.51's
// shared rules), in one place so the pages and the warm-up (`warm.ts`) agree.

/** The cover, full width in the event's hero (§14.23). */
export const EVENT_HERO_WIDTHS = [960, 1400, 2000, 2800] as const;
/** The cover on an event tile: the Photography page and "Next event" (§13.54). */
export const EVENT_TILE_WIDTHS = [640, 960, 1400, 2000] as const;
/** A picture in the event's masonry (§13.51). */
export const PICTURE_TILE_WIDTHS = [480, 800, 1200, 1600] as const;
/** A picture in the event's lightbox (§13.55). */
export const PICTURE_LIGHTBOX_WIDTHS = [800, 1200, 1600, 2400] as const;
