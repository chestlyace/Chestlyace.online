import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PlainEvent } from "@/components/community/PlainEvent";
import { getMessages } from "@/content/messages";
import { getCachedCommunityEvents } from "@/lib/community/cache";
import { fullDate } from "@/lib/community/dates";
import { eventPath } from "@/lib/community/paths";
import { isLang } from "@/lib/i18n";
import { PERSON_NAME, pageMetadata } from "@/lib/seo";

type Props = PageProps<"/sites/community/[lang]/events/[slug]">;

// Published events only: a draft's address is a 404.
async function find({ params }: Props) {
  const { lang, slug } = await params;
  if (!isLang(lang)) return null;
  const events = await getCachedCommunityEvents(lang);
  const event = events.find((one) => one.slug === slug);
  return event ? { lang, event } : null;
}

export async function generateStaticParams() {
  return (await getCachedCommunityEvents("en")).map(({ slug }) => ({ slug }));
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await find(props);
  if (!found) return {};
  const { lang, event } = found;
  return pageMetadata("community", {
    path: eventPath(event.slug),
    title: `${event.title} — ${getMessages(lang).chrome.siteNames.community} — ${PERSON_NAME}`,
    description: [event.role, fullDate(event, lang), event.place]
      .filter(Boolean)
      .join(" · "),
    lang,
  });
}

export default async function Page(props: Props) {
  const found = await find(props);
  if (!found) notFound();
  return <PlainEvent event={found.event} lang={found.lang} />;
}
