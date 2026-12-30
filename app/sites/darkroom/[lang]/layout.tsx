import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { DarkroomDocument } from "@/components/darkroom/DarkroomDocument";
import { homeMetadata } from "@/lib/darkroom/meta";
import { DEFAULT_LANG, LANGS, isLang } from "@/lib/i18n";
import "../../../globals.css";
import "@/components/darkroom/darkroom.css";

export const viewport: Viewport = { themeColor: "#240404" };

export async function generateMetadata({
  params,
}: LayoutProps<"/sites/darkroom/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  return homeMetadata(isLang(lang) ? lang : DEFAULT_LANG);
}

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export default async function DarkroomLayout({
  children,
  params,
}: LayoutProps<"/sites/darkroom/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  return <DarkroomDocument lang={lang}>{children}</DarkroomDocument>;
}
