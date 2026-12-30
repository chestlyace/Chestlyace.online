import type { PostSummary } from "@/lib/blog/data";
import type { ProjectPageData } from "@/lib/db";
import { localizedPath, type Lang } from "@/lib/i18n";
import { siteUrl } from "@/lib/sites";
import {
  cardTemplateOf,
  cardVersion,
  isGeneratedArt,
  type CardData,
} from "./card";

// What a post's or a project's Share card shows (design.md §13.72, D95), from the
// same cached reads as their pages.

function host(site: "blog" | "main"): string {
  return new URL(siteUrl(site)).host;
}

/** What a card needs of a post; a draft has no date and no number yet. */
type CardPost = Omit<PostSummary, "publishedAt" | "number"> & {
  publishedAt: string | null;
  number: number | null;
};

/**
 * A post's card. A post read on the French blog without a French version is the
 * English page (its `lang` is `en`), so its card is the English one.
 */
export function postCard(post: CardPost): CardData {
  return {
    kind: "post",
    template: cardTemplateOf(post.cardTemplate),
    lang: post.lang,
    title: post.title,
    tags: post.tags,
    host: host("blog"),
    path: localizedPath(`/${post.slug}`, post.lang),
    date: post.publishedAt,
    number: post.number,
    readingMinutes: post.readingMinutes,
    // A card that is the cover shows no other picture (D106).
    art: post.coverCard ? null : artOf(post.coverUrl),
  };
}

/**
 * The address of the card drawn as a published post's cover (design.md §13.72, D106), or
 * null when the card isn't its cover. The fingerprint is part of the path, so a change to
 * the card gives a new address, and `next/image` takes it with no configuration.
 */
export function cardCover(post: PostSummary): string | null {
  if (!post.coverCard) return null;
  return `/api/covers/${post.lang}/${post.slug}/${cardVersion(postCard(post))}`;
}

export function projectCard(data: ProjectPageData, lang: Lang): CardData {
  const { project } = data;
  return {
    kind: "project",
    template: cardTemplateOf(project.cardTemplate),
    lang,
    title: project.title,
    tags: project.techStack,
    host: host("main"),
    path: localizedPath(`/projects/${project.slug}`, lang),
    category: project.categoryLabel,
    art: artOf(project.imageUrl),
  };
}

function artOf(url: string | null | undefined): CardData["art"] {
  return url?.trim() ? { url, generated: isGeneratedArt(url) } : null;
}
