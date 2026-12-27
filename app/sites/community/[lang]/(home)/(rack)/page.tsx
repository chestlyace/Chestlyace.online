import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { preconnect } from "react-dom";
import { CommunityHome } from "@/components/community/CommunityHome";
import { JsonLd } from "@/components/shared/JsonLd";
import {
  getCachedCommunityContact,
  getCachedCommunityCopy,
  getCachedCommunityEvents,
} from "@/lib/community/cache";
import { isLang } from "@/lib/i18n";
import { homeJsonLd } from "@/lib/community/meta";
import { homeMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: PageProps<"/sites/community/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLang(lang)) return {};
  // The owner's own search description, when there is one (design.md §14.32).
  const { seoDescription } = await getCachedCommunityCopy(lang);
  return homeMetadata("community", lang, seoDescription);
}

export default async function Page({
  params,
}: PageProps<"/sites/community/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  preconnect("https://res.cloudinary.com");
  const [events, copy, contact] = await Promise.all([
    getCachedCommunityEvents(lang),
    getCachedCommunityCopy(lang),
    getCachedCommunityContact(),
  ]);
  return (
    <>
      <JsonLd data={homeJsonLd(events, copy, lang)} />
      <CommunityHome
        lang={lang}
        events={events}
        copy={copy}
        contact={contact}
      />
    </>
  );
}
