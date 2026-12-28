import { AdminLink } from "@/components/admin/AdminLink";
import { EventScreens } from "@/components/community/event/EventScreens";
import { LangProvider } from "@/components/shared/LangProvider";
import { getMessages } from "@/content/messages";
import type { PreviewEvent } from "@/lib/community/preview";
import { eventPage } from "@/lib/community/screens";
import { communityFontVariables } from "@/lib/fontsCommunity";
import type { Lang } from "@/lib/i18n";
import { cn } from "@/lib/cn";

// The owner's preview (design.md §14.31): the event's real page under a banner, with the
// people who have not agreed marked as such.
export function EventPreview({
  event,
  id,
  lang,
}: {
  event: PreviewEvent;
  id: number;
  lang: Lang;
}) {
  const here = `/community/events/${id}`;
  const words = getMessages(lang).community;
  return (
    <div
      data-site="community"
      className={`${communityFontVariables} dark fixed inset-0 flex flex-col bg-night font-body text-white`}
      style={{ colorScheme: "dark" }}
    >
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b-2 border-dashed border-sun px-3.5 py-1.5">
        <p className="text-[15px] leading-tight font-semibold">
          <b className="text-sun">
            {event.isPublished ? "Published" : "Draft"}
          </b>{" "}
          · only you see this preview
        </p>
        <nav aria-label="Language" className="flex gap-1">
          {(["en", "fr"] as const).map((code) => (
            <AdminLink
              key={code}
              href={`${here}/preview${code === "fr" ? "?lang=fr" : ""}`}
              aria-label={code === "fr" ? "Français" : "English"}
              aria-current={lang === code ? "page" : undefined}
              className={cn(
                "grid size-11 place-items-center rounded-full text-[15px] font-bold",
                lang === code && "bg-sun text-ink",
              )}
            >
              {code.toUpperCase()}
            </AdminLink>
          ))}
        </nav>
      </div>
      <div lang={lang} className="relative flex-1">
        <LangProvider lang={lang}>
          <EventScreens
            key={lang}
            page={eventPage(event, lang, words, null)}
            words={words.event}
            certificateWords={words.certificate}
            owner={{ back: here, label: "Back to editing" }}
          />
        </LangProvider>
      </div>
    </div>
  );
}
