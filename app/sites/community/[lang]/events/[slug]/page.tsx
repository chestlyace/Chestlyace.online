import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventScreens } from "@/components/community/event/EventScreens";
import { JsonLd } from "@/components/shared/JsonLd";
import { getMessages } from "@/content/messages";
import { getCachedCommunityEvents } from "@/lib/community/cache";
import {
  SHARE,
  eventDescription,
  eventJsonLd,
  eventTitle,
  shareImage,
} from "@/lib/community/meta";
import { eventPath } from "@/lib/community/paths";
import { eventPage, nextEvent } from "@/lib/community/screens";
import { isLang } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";

type Props = PageProps<"/sites/community/[lang]/events/[slug]">;

// Published events only: a draft's address is a 404.
async function find({ params }: Props) {
  const { lang, slug } = await params;
  if (!isLang(lang)) return null;
  const events = await getCachedCommunityEvents(lang);
  const event = events.find((one) => one.slug === slug);
  return event ? { lang, event, next: nextEvent(events, slug) } : null;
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
    title: eventTitle(event, lang),
    description: eventDescription(event, lang),
    image: shareImage(event),
    imageSize: SHARE,
    lang,
  });
}

export default async function Page(props: Props) {
  const found = await find(props);
  if (!found) notFound();
  const { event, lang, next } = found;
  const words = getMessages(lang).community;
  return (
    <div className="fixed inset-0">
      <JsonLd data={eventJsonLd(event, lang)} />
      <EventScreens
        // The next badge is a new event from its first screen.
        key={event.slug}
        page={eventPage(event, lang, words, next)}
        words={words.event}
        certificateWords={words.certificate}
      />
    </div>
  );
}
