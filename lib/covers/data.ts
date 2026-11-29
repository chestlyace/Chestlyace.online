import type { PostPage } from "@/lib/blog/data";
import type { ProjectPageData } from "@/lib/db";
import { localizedPath, type Lang } from "@/lib/i18n";
import { siteUrl } from "@/lib/sites";
import { cardTemplateOf, isGeneratedArt, type CardData } from "./card";

// What a post's or a project's Share card shows (design.md §13.72, D95), from the
// same cached reads as their pages.

function host(site: "blog" | "main"): string {
  return new URL(siteUrl(site)).host;
}

/**
 * A published post's card. A post read on the French blog without a French version is
 * the English page (its `lang` is `en`), so its card is the English one.
 */
export function postCard(page: PostPage): CardData {
  const { post } = page;
  return {
    kind: "post",
    template: cardTemplateOf(post.cardTemplate),
    lang: post.lang,
    title: post.title,
    tags: post.tags,
    host: host("blog"),
    path: localizedPath(`/${post.slug}`, post.lang),
    date: post.publishedAt,
    number: page.number,
    readingMinutes: post.readingMinutes,
    art: artOf(post.coverUrl),
  };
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
