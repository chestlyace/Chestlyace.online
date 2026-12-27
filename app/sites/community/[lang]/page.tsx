import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { preconnect } from "react-dom";
import { CommunityHome } from "@/components/community/CommunityHome";
import {
  getCachedCommunityContact,
  getCachedCommunityCopy,
  getCachedCommunityEvents,
} from "@/lib/community/cache";
import { isLang } from "@/lib/i18n";
import { homeAlternates } from "@/lib/seo";

export async function generateMetadata({
  params,
}: PageProps<"/sites/community/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  return isLang(lang) ? { alternates: homeAlternates("community", lang) } : {};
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
    <CommunityHome lang={lang} events={events} copy={copy} contact={contact} />
  );
}
