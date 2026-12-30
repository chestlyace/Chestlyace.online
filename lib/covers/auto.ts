import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { BLOG_TAG } from "@/lib/blog/cache";
import { getDb } from "@/lib/db";
import { PORTFOLIO_TAG } from "@/lib/portfolio";
import {
  artConfigured,
  fillMissingArt,
  needsArt,
  type ArtKind,
} from "./generate";

// Automatic art (design.md §13.73, D95): once a post is published, or a project saved
// as published, with no image, its art is made right after the answer is sent, so
// publishing never waits on it. Called by the admin's routes and the MCP tools.

type Saved = {
  id: number;
  status?: string | null;
  isPublished?: boolean | null;
  coverUrl?: string | null;
  coverCard?: boolean | null;
  imageUrl?: string | null;
};

/** Schedules the art when the saved entry needs it; true when it was scheduled. */
export function artAfterSave(kind: ArtKind, saved: Saved): boolean {
  if (!needsArt(kind, saved) || !artConfigured(process.env)) return false;
  after(async () => {
    const done = await fillMissingArt(getDb(), kind, saved.id, {
      env: process.env,
    }).catch((error) => {
      console.error("Automatic cover failed:", error);
      return false;
    });
    if (done)
      revalidateTag(kind === "blog_post" ? BLOG_TAG : PORTFOLIO_TAG, {
        expire: 0,
      });
  });
  return true;
}
