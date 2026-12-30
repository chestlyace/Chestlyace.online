import type { Metadata } from "next";
import { getMessages } from "@/content/messages";
import { OG_LOCALES, localizedPath, type Lang } from "@/lib/i18n";
import { siteUrl } from "@/lib/sites";
import { CARD, cardPath, cardVersion } from "./cardVersion";
import type { Print } from "./data";

// What a link preview shows (design.md §13.93, §14.33). The page is never indexed (D104),
// so it has no part in lib/seo.ts, which is for the sites search engines read.

const card = (print: Print | null, lang: Lang) =>
  `${localizedPath(cardPath(print), lang)}?v=${cardVersion(print)}`;

function metadata(path: string, print: Print | null, lang: Lang): Metadata {
  const words = getMessages(lang).darkroom.seo;
  const title = print ? print.text.replace(/\s+/g, " ") : words.title;
  const description = print ? words.answer : words.description;
  const url = localizedPath(path, lang);
  const image = { url: card(print, lang), ...CARD, alt: title };
  return {
    metadataBase: new URL(siteUrl("darkroom")),
    title,
    description,
    alternates: { canonical: url },
    robots: { index: false, follow: false },
    openGraph: {
      type: "website",
      siteName: "Darkroom",
      title,
      description,
      url,
      locale: OG_LOCALES[lang],
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image.url],
    },
  };
}

export const homeMetadata = (lang: Lang) => metadata("/", null, lang);
export const printMetadata = (print: Print, lang: Lang) =>
  metadata(`/${print.code}`, print, lang);
