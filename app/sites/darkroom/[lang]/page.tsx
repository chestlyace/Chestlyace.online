import { notFound } from "next/navigation";
import { Darkroom } from "@/components/darkroom/Darkroom";
import { getMessages } from "@/content/messages";
import { getCachedDarkroomPage } from "@/lib/darkroom/cache";
import { isLang } from "@/lib/i18n";
import { languageLabels } from "@/lib/i18n/labels";

export default async function Page({
  params,
}: PageProps<"/sites/darkroom/[lang]">) {
  const { lang } = await params;
  if (!isLang(lang)) notFound();
  const { isOpen, line, lineFr, prints } = await getCachedDarkroomPage();
  const words = getMessages(lang).darkroom;
  return (
    <Darkroom
      words={words}
      languages={languageLabels(lang)}
      line={(lang === "fr" ? lineFr : line) ?? words.line}
      isOpen={isOpen}
      prints={prints}
    />
  );
}
