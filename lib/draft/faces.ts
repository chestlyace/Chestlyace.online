import { z } from "zod";
import { COMMUNITY_LIMITS } from "@/lib/admin/schemas";
import type { Point } from "@/lib/community/focus";
import {
  faceFinder,
  noFaceAccess,
  type Face,
  type FindFaces,
} from "@/lib/rekognition";
import { focusFrom, pointsFrom, type FaceNote } from "./focus";
import { copyAddress, loadPicture, type LoadPicture } from "./pictures";

// Finding the faces of some pictures (D101, docs/content-schema.md §5b): the server's side
// of "Centre on faces". It reads and writes no row, and logs no address, picture or face.

/** The most pictures one press reads. */
export const MAX_PICTURES = 60;
/** The copy's long side: Rekognition wants a face about 40px wide in it. */
const SIDE = 1920;
/** Pictures in flight at once. */
const AT_ONCE = 5;

const side = z.number().int().positive().max(20_000);
const picture = z.strictObject({
  id: z.string().min(1).max(40),
  url: z.string().max(500),
  width: side,
  height: side,
});

const facesRequest = z
  .strictObject({
    for: z.enum(["focus", "points"]),
    pictures: z.array(picture).min(1).max(MAX_PICTURES),
  })
  .refine(
    (body) =>
      new Set(body.pictures.map(({ id }) => id)).size === body.pictures.length,
  )
  .refine((body) => body.for === "focus" || body.pictures.length === 1);

export type FacesRequest = z.infer<typeof facesRequest>;

export const readFacesRequest = (body: unknown): FacesRequest | null =>
  facesRequest.safeParse(body).data ?? null;

export type FocusOf = {
  id: string;
  focusX: number;
  focusY: number;
  focusSize?: number;
  note: FaceNote;
};

/** A picture that was refused or couldn't be read is left out. */
export type FacesAnswer = { pictures: FocusOf[] } | { points: Point[] };

export type FacesResult =
  | { ok: true; answer: FacesAnswer }
  | { ok: false; reason: "not-configured" | "invalid" | "failed" };

type Env = Record<string, string | undefined>;

export async function findFaces(
  request: FacesRequest,
  {
    env,
    signal,
    find = faceFinder(env),
    load = loadPicture,
  }: {
    env: Env;
    signal?: AbortSignal;
    /** The face finder; left out, it is Rekognition when a region is set. */
    find?: FindFaces | null;
    load?: LoadPicture;
  },
): Promise<FacesResult> {
  if (!find) return { ok: false, reason: "not-configured" };
  // Any address but this site's own is refused before anything is fetched.
  const jobs = request.pictures.flatMap((one) => {
    const address = copyAddress(one.url, env.CLOUDINARY_CLOUD_NAME, SIDE);
    return address ? [{ ...one, address }] : [];
  });
  if (jobs.length === 0) return { ok: false, reason: "invalid" };

  const found = new Map<string, Face[]>();
  let noAccess = false;
  let next = 0;
  const worker = async () => {
    while (next < jobs.length && !noAccess && !signal?.aborted) {
      const { id, address } = jobs[next++];
      try {
        const jpeg = await load(address, signal);
        if (jpeg) found.set(id, await find(jpeg, signal));
      } catch (error) {
        if (signal?.aborted) return;
        noAccess ||= noFaceAccess(error);
        const { name, message } = error as Error;
        console.error(`Finding faces failed: ${name}: ${message}`);
      }
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));

  if (noAccess) return { ok: false, reason: "not-configured" };
  if (found.size === 0 || signal?.aborted)
    return { ok: false, reason: "failed" };

  if (request.for === "points")
    return {
      ok: true,
      answer: {
        points: pointsFrom(
          found.get(jobs[0].id) ?? [],
          COMMUNITY_LIMITS.heroPoints,
        ),
      },
    };
  return {
    ok: true,
    answer: {
      pictures: jobs.flatMap((job) => {
        const faces = found.get(job.id);
        if (!faces) return [];
        const { x, y, focusSize, note } = focusFrom(faces, job);
        return [
          {
            id: job.id,
            focusX: x,
            focusY: y,
            ...(focusSize === undefined ? {} : { focusSize }),
            note,
          },
        ];
      }),
    },
  };
}
