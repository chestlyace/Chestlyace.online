import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Darkroom } from "@/components/darkroom/Darkroom";
import { getMessages } from "@/content/messages";
import { getCachedDarkroomPage, getCachedPrint } from "@/lib/darkroom/cache";
import { printMetadata } from "@/lib/darkroom/meta";
import { isCode } from "@/lib/darkroom/rules";
import { isLang } from "@/lib/i18n";
import { languageLabels } from "@/lib/i18n/labels";

// One answer's own address (design.md §14.33): the print first, in colour, then the tray.
type Props = PageProps<"/sites/darkroom/[lang]/[code]">;

async function find({ params }: Props) {
  const { lang, code } = await params;
  if (!isLang(lang) || !isCode(code)) return null;
  const print = await getCachedPrint(code);
  return print ? { lang, print } : null;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await find(props);
  return found ? printMetadata(found.print, found.lang) : {};
}

export default async function Page(props: Props) {
  const found = await find(props);
  if (!found) notFound();
  const { lang, print } = found;
  const { isOpen, line, lineFr, prints } = await getCachedDarkroomPage();
  const words = getMessages(lang).darkroom;
  return (
    <Darkroom
      key={print.code}
      words={words}
      languages={languageLabels(lang)}
      line={(lang === "fr" ? lineFr : line) ?? words.line}
      isOpen={isOpen}
      prints={prints.filter(({ code }) => code !== print.code)}
      shown={print}
    />
  );
}
