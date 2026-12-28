import { z } from "zod";
import { COMMUNITY_LIMITS } from "@/lib/admin/schemas";
import { COMMUNITY_PARTS } from "@/lib/community/ribbon";
import { MAX_PICTURES } from "./faces";

// What "Draft with AI" sends (docs/content-schema.md §5b): what the owner told, the event's
// own fields, and the pictures. It has no place for the people met, and any field this list
// does not name is refused. Pure.

const written = (max: number) => z.string().trim().max(max).optional();
const count = z.number().int().min(0).max(100);
const side = z.number().int().positive().max(20_000);

/** The most the owner can tell about the day. */
export const MAX_WORDS = 1500;

const picture = z.strictObject({
  // Written into the request as a label.
  id: z.string().regex(/^[\w-]{1,40}$/),
  url: z.string().max(500),
  width: side,
  height: side,
  note: z
    .strictObject({
      faces: count,
      sharp: count,
      smiling: count,
      eyesClosed: count,
    })
    .optional(),
  inEvent: z.boolean(),
  alt: written(200),
  heading: written(80),
  line: written(240),
  tag: written(40),
  caption: written(200),
});

const draftRequest = z
  .strictObject({
    eventId: z.number().int().positive().optional(),
    title: z.string().trim().max(120),
    dates: written(80),
    place: written(80),
    part: z.enum(COMMUNITY_PARTS).optional(),
    role: written(40),
    words: written(MAX_WORDS),
    asStory: z.boolean(),
    keep: z.number().int().min(0).max(COMMUNITY_LIMITS.screens),
    pictures: z.array(picture).min(1).max(MAX_PICTURES),
    only: z.string().optional(),
  })
  .refine(
    ({ pictures }) =>
      new Set(pictures.map(({ id }) => id)).size === pictures.length,
  )
  .refine(
    ({ only, pictures }) =>
      only === undefined || pictures.some(({ id }) => id === only),
  );

export type DraftRequest = z.infer<typeof draftRequest>;
export type DraftPicture = DraftRequest["pictures"][number];

export const readDraftRequest = (body: unknown): DraftRequest | null =>
  draftRequest.safeParse(body).data ?? null;
