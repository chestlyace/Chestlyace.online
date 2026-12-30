import { unstable_cache } from "next/cache";
import { getDb } from "@/lib/db";
import { getDarkroomPage, getPrint } from "./data";

// The public page's cached reads (as lib/community/cache.ts). Every write in the admin
// that a visitor could see refreshes the tag; a new message does not.
export const DARKROOM_TAG = "darkroom";

const deployment =
  process.env.GIT_COMMIT_SHA ?? process.env.VERCEL_GIT_COMMIT_SHA ?? "local";

function cached<Args extends unknown[], Result>(
  name: string,
  read: (...args: Args) => Promise<Result>,
) {
  if (process.env.NODE_ENV === "development") return read;
  return unstable_cache(read, ["darkroom", name, deployment], {
    tags: [DARKROOM_TAG],
  });
}

export const getCachedDarkroomPage = cached("page", () =>
  getDarkroomPage(getDb()),
);
export const getCachedPrint = cached("print", (code: string) =>
  getPrint(getDb(), code),
);
