import type { Metadata } from "next";
import type { HomepageData } from "@/lib/db";
import { getMessages } from "@/content/messages";
import { DEFAULT_LANG, OG_LOCALES, localizedPath, type Lang } from "@/lib/i18n";
import { format } from "@/lib/i18n/format";
import { isHttpUrl } from "@/lib/links";
import { COMMUNITY_PUBLIC, siteUrl, type PublicSiteKey } from "@/lib/sites";

// What search engines and link previews see (ia-content.md §4). Per-site titles,
// descriptions, canonical URLs and Open Graph tags; JSON-LD built from the
// database rows; and the text of each host's sitemap.xml and robots.txt.

// Nothing is indexable until the owner turns indexing on at launch (Phase 8):
// SITE_INDEXING=main (or "main,blog") opens those sites, "on" or "all" opens
// every public site. Vercel previews never are, whatever the variable says.
export function indexingEnabled(
  site: PublicSiteKey,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (env.VERCEL_ENV === "preview") return false;
  // Not even by name, until its last step opens it (D98).
  if (site === "community" && !COMMUNITY_PUBLIC) return false;
  const value = (env.SITE_INDEXING ?? "").toLowerCase();
  if (value === "on" || value === "all") return true;
  return value
    .split(",")
    .map((name) => name.trim())
    .includes(site);
}

export const PERSON_NAME = "Chestly Ace";
export const PERSON_LEGAL_NAME = "Amahndong Chestly";

// Both name forms stay in titles, descriptions and structured data: the old site
// deliberately targeted both.
const SITE_COPY: Record<
  PublicSiteKey,
  { title: string; description: string; image?: OgImage }
> = {
  main: {
    title: `${PERSON_NAME} (${PERSON_LEGAL_NAME}) — Software Engineer`,
    description: `${PERSON_NAME} (${PERSON_LEGAL_NAME}) is a software engineer building fast, reliable web applications, backends, and APIs. Open to remote roles.`,
    image: { path: "/og/main.webp", width: 1200, height: 1600 },
  },
  creatives: {
    title: `${PERSON_NAME} — Design & Photography`,
    description: `Graphic design, branding, and photography by ${PERSON_NAME} (${PERSON_LEGAL_NAME}).`,
  },
  community: {
    title: `${PERSON_NAME} — Community`,
    description: getMessages(DEFAULT_LANG).communityDefaults.seoDescription,
    image: { path: "/og/community.png", width: 1200, height: 630 },
  },
  blog: {
    title: `${PERSON_NAME} — Blog`,
    description:
      "Writing on software engineering, web development, and building things.",
  },
};

type OgImage = { path: string; width: number; height: number };

// The title and description of a site in a language. The main site's come from the
// dictionaries (docs/i18n.md §6), the blog's too; Creatives' follow with their step.
function siteCopy(site: PublicSiteKey, lang: Lang) {
  if (lang === DEFAULT_LANG) return SITE_COPY[site];
  if (site === "blog")
    return { ...SITE_COPY.blog, ...getMessages(lang).seo.blog };
  if (site === "creatives")
    return { ...SITE_COPY.creatives, ...getMessages(lang).seo.creatives };
  if (site === "community")
    return {
      title: `${PERSON_NAME} — ${getMessages(lang).chrome.siteNames.community}`,
      description: getMessages(lang).communityDefaults.seoDescription,
      image: { path: "/og/communaute.png", width: 1200, height: 630 },
    };
  const { title, description } = getMessages(lang).seo.main;
  const values = { name: PERSON_NAME, legalName: PERSON_LEGAL_NAME };
  return {
    ...SITE_COPY.main,
    title: format(title, values),
    description: format(description, values),
  };
}

export function siteOrigin(site: PublicSiteKey): string {
  return new URL(siteUrl(site)).origin;
}

// An image address from the database: a full URL (Cloudinary) stays as it is, a
// file name from the old site is served from the site root.
export function imagePath(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `/${url.replace(/^\/+/, "")}`;
}

export function robotsMeta(
  site: PublicSiteKey,
  env: NodeJS.ProcessEnv = process.env,
) {
  return indexingEnabled(site, env)
    ? { index: true, follow: true }
    : { index: false, follow: false };
}

// The blog's feed, for readers that look for it in <head> (design.md §14.17).
const feedLinks = (site: PublicSiteKey, lang: Lang) =>
  site === "blog"
    ? { types: { "application/rss+xml": localizedPath("/rss.xml", lang) } }
    : {};

/**
 * The language alternates of a page that exists in both languages (docs/i18n.md §6):
 * `hreflang` for each and `x-default` = English. Relative to `metadataBase`.
 */
export function languageAlternates(path: string): Record<string, string> {
  const en = localizedPath(path, "en");
  return { en, fr: localizedPath(path, "fr"), "x-default": en };
}

/**
 * The `alternates` of a site's home page: its canonical, the language alternates and
 * the blog's feed. The layout's metadata is for every page, so it cannot carry the
 * home's `hreflang` set (a page that sets no `languages` of its own would inherit it).
 */
export function homeAlternates(
  site: PublicSiteKey,
  lang: Lang,
): NonNullable<Metadata["alternates"]> {
  return {
    canonical: localizedPath("/", lang),
    languages: languageAlternates("/"),
    ...feedLinks(site, lang),
  };
}

// A site's layout metadata: its title and description, the canonical address of
// every page (relative to `metadataBase`), and the Open Graph and Twitter tags.
export function siteMetadata(
  site: PublicSiteKey,
  lang: Lang = DEFAULT_LANG,
): Metadata {
  const { title, description, image } = siteCopy(site, lang);
  const images = image
    ? [{ url: image.path, width: image.width, height: image.height }]
    : undefined;
  return {
    metadataBase: new URL(siteOrigin(site)),
    title,
    description,
    alternates: {
      canonical: localizedPath("/", lang),
      ...feedLinks(site, lang),
    },
    robots: robotsMeta(site),
    openGraph: {
      type: "website",
      siteName: PERSON_NAME,
      title,
      description,
      url: localizedPath("/", lang),
      locale: OG_LOCALES[lang],
      images,
    },
    // The main image is portrait, so the small card is the one that shows it whole.
    twitter: {
      card:
        image && image.height > image.width ? "summary" : "summary_large_image",
      title,
      description,
      images: image ? [image.path] : undefined,
    },
  };
}

/** A home page whose description is the owner's own (Community, design.md §14.32). */
export function homeMetadata(
  site: PublicSiteKey,
  lang: Lang,
  description: string,
): Metadata {
  const { openGraph, twitter } = siteMetadata(site, lang);
  return {
    description,
    alternates: homeAlternates(site, lang),
    openGraph: { ...openGraph, description },
    twitter: { ...twitter, description },
  };
}

// A page of a site: its own title and description, and its own canonical address.
export function pageMetadata(
  site: PublicSiteKey,
  page: {
    path: string;
    title: string;
    description: string;
    image?: string | null;
    /** The size of `image`, when it was cut to one. */
    imageSize?: { width: number; height: number };
    /**
     * The page's Share card (design.md §13.72, D95): its address (`cardPath`), with its
     * alt text. It takes the place of `image` in link previews.
     */
    card?: { path: string; alt: string };
    /** An article (a blog post), with its dates and tags. */
    article?: { publishedTime: string; modifiedTime: string; tags: string[] };
    /** An absolute canonical address, when the page is cross-posted. */
    canonical?: string | null;
    /** The language of the page (its address gets the language's prefix). */
    lang?: Lang;
    /**
     * Whether the page also exists in the other language (default: yes). `false` for a
     * page that has no counterpart, such as a post without a French version.
     */
    translated?: boolean;
  },
): Metadata {
  const lang = page.lang ?? DEFAULT_LANG;
  const path = localizedPath(page.path, lang);
  const own = siteCopy(site, lang).image;
  const images:
    | { url: string; width?: number; height?: number; alt?: string }[]
    | undefined = page.card
    ? [
        {
          url: page.card.path,
          width: 1200,
          height: 630,
          alt: page.card.alt,
        },
      ]
    : page.image
      ? [{ url: imagePath(page.image), ...page.imageSize }]
      : own
        ? [{ url: own.path }]
        : undefined;
  return {
    title: page.title,
    description: page.description,
    alternates: {
      canonical: page.canonical ?? path,
      ...(page.translated === false
        ? {}
        : { languages: languageAlternates(page.path) }),
      ...feedLinks(site, lang),
    },
    openGraph: {
      ...(page.article
        ? {
            type: "article" as const,
            publishedTime: page.article.publishedTime,
            modifiedTime: page.article.modifiedTime,
            tags: page.article.tags,
          }
        : { type: "website" as const }),
      siteName: PERSON_NAME,
      title: page.title,
      description: page.description,
      url: path,
      locale: OG_LOCALES[lang],
      images,
    },
    twitter: {
      card:
        page.card || page.image || (own && own.width > own.height)
          ? "summary_large_image"
          : "summary",
      title: page.title,
      description: page.description,
      images: images?.map((image) => image.url),
    },
  };
}

type JsonLd = Record<string, unknown>;

// Person + WebSite + FAQPage for the main site, as one @graph. Built on the
// server from the database rows; the old site built it in the browser.
export function mainJsonLd(
  data: Pick<HomepageData, "profile" | "socials" | "faqs">,
  origin: string = siteOrigin("main"),
  lang: Lang = DEFAULT_LANG,
): JsonLd | null {
  const { profile, socials, faqs } = data;
  if (!profile) return null;

  const personId = `${origin}/#person`;
  const sameAs = socials
    .map((social) => social.url)
    .filter((url) => isHttpUrl(url));

  const person: JsonLd = {
    "@type": "Person",
    "@id": personId,
    name: profile.name,
    alternateName: profile.legalName ?? undefined,
    jobTitle: getMessages(lang).seo.main.jobTitle,
    url: `${origin}${localizedPath("/", lang)}`,
    image: profile.heroImageUrl
      ? new URL(imagePath(profile.heroImageUrl), origin).toString()
      : undefined,
    sameAs: sameAs.length > 0 ? sameAs : undefined,
  };

  const graph: JsonLd[] = [
    person,
    {
      "@type": "WebSite",
      "@id": `${origin}/#website`,
      url: `${origin}${localizedPath("/", lang)}`,
      name: siteCopy("main", lang).title,
      description: siteCopy("main", lang).description,
      inLanguage: lang,
      publisher: { "@id": personId },
    },
  ];

  if (faqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${origin}/#faq`,
      mainEntity: faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faq.answer },
      })),
    });
  }

  return { "@context": "https://schema.org", "@graph": graph };
}

// JSON for a <script type="application/ld+json">: `<` is escaped so no value
// from the database can close the tag.
export function jsonLdText(value: JsonLd): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

const xmlEscape = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** A sitemap address, with the other-language versions of the same page (`hreflang`). */
export type SitemapEntry =
  string | { loc: string; alternates: { lang: string; href: string }[] };

/**
 * A page that exists in both languages: one entry per language, each listing both
 * addresses and `x-default` (English), as search engines ask (docs/i18n.md §6).
 */
export function bothLanguages(
  site: PublicSiteKey,
  path: string,
): SitemapEntry[] {
  const en = siteUrl(site, localizedPath(path, "en"));
  const fr = siteUrl(site, localizedPath(path, "fr"));
  const alternates = [
    { lang: "en", href: en },
    { lang: "fr", href: fr },
    { lang: "x-default", href: en },
  ];
  return [
    { loc: en, alternates },
    { loc: fr, alternates },
  ];
}

export function sitemapXml(urls: readonly SitemapEntry[]): string {
  const alternate = urls.some((url) => typeof url !== "string");
  const entries = urls
    .map((url) => {
      const { loc, alternates } =
        typeof url === "string" ? { loc: url, alternates: [] } : url;
      const links = alternates
        .map(
          (link) =>
            `\n    <xhtml:link rel="alternate" hreflang="${xmlEscape(link.lang)}" href="${xmlEscape(link.href)}"/>`,
        )
        .join("");
      return `  <url>\n    <loc>${xmlEscape(loc)}</loc>${links}\n  </url>`;
    })
    .join("\n");
  const namespaces = alternate
    ? ' xmlns:xhtml="http://www.w3.org/1999/xhtml"'
    : "";
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${namespaces}>\n${entries}\n</urlset>\n`;
}

// The host's robots.txt: everything open and the sitemap listed once indexing is
// on; otherwise everything closed. (The admin has its own file: always closed.)
export function robotsTxt(
  site: PublicSiteKey,
  env: NodeJS.ProcessEnv = process.env,
): string {
  if (!indexingEnabled(site, env)) {
    return "User-agent: *\nDisallow: /\n";
  }
  return `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${siteUrl(site, "/sitemap.xml")}\n`;
}

export function textResponse(body: string, type: string): Response {
  return new Response(body, {
    headers: { "Content-Type": `${type}; charset=utf-8` },
  });
}
