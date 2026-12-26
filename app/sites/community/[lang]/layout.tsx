import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { CommunityDocument } from "@/components/community/CommunityDocument";
import { getCachedCommunitySocials } from "@/lib/community/cache";
import { LANGS, isLang } from "@/lib/i18n";
import { isHttpUrl } from "@/lib/links";
import { siteMetadata } from "@/lib/seo";
import "../../../globals.css";
import "@/components/community/community.css";

export const viewport: Viewport = { themeColor: "#04200F" };

export async function generateMetadata({
  params,
}: LayoutProps<"/sites/community/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  return siteMetadata("community", isLang(lang) ? lang : undefined);
}

// As on the other sites: both languages ahead of time, anything else is a 404.
export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export default async function CommunityLayout({
  children,
  params,
}: LayoutProps<"/sites/community/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const socials = await getCachedCommunitySocials();
  return (
    <CommunityDocument
      lang={lang}
      socials={socials.filter((social) => isHttpUrl(social.url))}
    >
      {children}
    </CommunityDocument>
  );
}
