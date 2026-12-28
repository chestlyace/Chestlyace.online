// What a draft may hold (docs/content-schema.md §5b), for the server and the editor alike.

/** The most pictures one press reads. */
export const MAX_PICTURES = 60;

/** The most the owner can tell about the day. */
export const MAX_WORDS = 1500;

/** The texts of a picture and the longest each may be, as the event's own limits (§5a). */
export const FIELDS = { alt: 200, heading: 80, line: 240, tag: 40 } as const;
export type DraftField = keyof typeof FIELDS;
export const FIELD_NAMES = Object.keys(FIELDS) as DraftField[];
