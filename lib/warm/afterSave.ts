import { after } from "next/server";
import type { Row } from "@/lib/admin/api";
import { warmImages } from "./images";
import {
  communityEventUrls,
  communitySettingsUrls,
  photoEventUrls,
} from "./urls";

// An event's pictures, or Community's opening photo, are made in every size its pages use
// right after the answer is sent, so saving never waits on it. Called by the admin's
// routes and the MCP tools.

const URLS: Record<string, (row: never) => string[]> = {
  "photo-events": photoEventUrls,
  "community-events": communityEventUrls,
  "community-settings": communitySettingsUrls,
};

/** Schedules the pictures of a saved row; a resource without any is left alone. */
export function warmAfterSave(resource: string, row: Row | object) {
  if (!Object.hasOwn(URLS, resource)) return;
  // The row as the database has it: what the admin's schema let through.
  const urls = URLS[resource](row as never);
  if (urls.length === 0) return;
  after(async () => {
    const { failed } = await warmImages(urls);
    if (failed > 0)
      console.warn(`${resource}: ${failed} picture sizes could not be made`);
  });
}
