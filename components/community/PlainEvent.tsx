import { ArrowUpRight, ChevronLeft } from "lucide-react";
import { getMessages } from "@/content/messages";
import { Link } from "@/components/shared/Link";
import { fullDate } from "@/lib/community/dates";
import type { PublicCommunityEvent } from "@/lib/community/public";
import { albumLink } from "@/lib/community/rackBadge";
import { storyScreens } from "@/lib/community/story";
import { watchUrl } from "@/lib/community/video";
import { responsiveImage } from "@/lib/cloudinary";
import type { Lang } from "@/lib/i18n";
import { format } from "@/lib/i18n/format";
import { NEW_TAB } from "@/lib/i18n/ui";

// An event told plainly, until step 14b.4 brings the screens of design.md §14.30. It gets
// the public event, so nobody who has not agreed can be here.

const HEADING =
  "font-display text-[clamp(38px,9vw,64px)] leading-[0.9] uppercase";

export function PlainEvent({
  event,
  lang,
}: {
  event: PublicCommunityEvent;
  lang: Lang;
}) {
  const m = getMessages(lang).community;
  const album = albumLink(event.album, lang, m.held);
  const outward = (
    <>
      <ArrowUpRight aria-hidden="true" strokeWidth={1.8} className="size-5" />
      <span className="sr-only"> ({NEW_TAB[lang]})</span>
    </>
  );
  const tab = { target: "_blank", rel: "noopener noreferrer" } as const;
  return (
    <article className="mx-auto grid w-full max-w-[860px] gap-12 px-[18px] pt-28 pb-20 break-words min-[760px]:px-10 [&>*]:min-w-0">
      <header className="grid justify-items-start gap-4">
        <Link
          href="/"
          className="pill bg-night/60 pl-3.5 text-white ring-2 ring-white/70 ring-inset"
        >
          <ChevronLeft
            aria-hidden="true"
            strokeWidth={1.8}
            className="size-[22px]"
          />
          {m.event.back}
        </Link>
        <h1 className="max-w-full font-display text-[clamp(56px,15vw,120px)] leading-[0.85] text-sun uppercase">
          {event.title}
        </h1>
        <p className="text-lg font-semibold">
          {[fullDate(event, lang), event.place, event.role]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {album && (
          <a href={album.href} {...tab} className="pill bg-white text-ink">
            {album.label}
            {outward}
          </a>
        )}
      </header>

      {event.screens.map((screen, index) => (
        <section key={index} className="grid justify-items-start gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary, already sized */}
          <img
            {...responsiveImage(screen.url, [480, 1100, 2000])}
            sizes="(min-width: 860px) 780px, 100vw"
            width={screen.width}
            height={screen.height}
            alt={screen.alt}
            loading="lazy"
            className="h-auto max-h-[80svh] w-auto max-w-full rounded-[12px]"
          />
          {screen.tag && (
            <p className="rounded-[7px] bg-sun px-3 py-2 text-[15px] leading-none font-extrabold text-ink">
              {screen.tag}
            </p>
          )}
          {screen.heading && <h2 className={HEADING}>{screen.heading}</h2>}
          {screen.line && <p className="text-lg">{screen.line}</p>}
          {screen.quote && (
            <blockquote className="border-l-4 border-sun pl-4 text-xl">
              {screen.quote}
              {screen.quoteSource && (
                <footer className="mt-1 text-base text-muted">
                  {screen.quoteSource}
                </footer>
              )}
            </blockquote>
          )}
        </section>
      ))}

      {event.video && (
        <section className="grid justify-items-start gap-3">
          <h2 className={HEADING}>{m.event.video}</h2>
          {event.video.line && <p className="text-lg">{event.video.line}</p>}
          <a
            href={watchUrl(event.video)}
            {...tab}
            className="pill bg-sun text-ink"
          >
            {format(m.event.watch, {
              service: event.video.provider === "youtube" ? "YouTube" : "Vimeo",
            })}
            {outward}
          </a>
        </section>
      )}

      {event.story && (
        <section className="grid gap-4 text-xl leading-relaxed">
          <h2 className={HEADING}>{m.event.story}</h2>
          {storyScreens(event.story).map((screen, index) => (
            <p key={index}>
              {screen.parts.map((part, i) =>
                part.circled ? (
                  <em key={i} className="text-sun not-italic">
                    {part.text}
                  </em>
                ) : (
                  part.text
                ),
              )}
            </p>
          ))}
        </section>
      )}

      {event.people.length > 0 && (
        <section className="grid gap-6">
          <h2 className={HEADING}>{m.event.people}</h2>
          {event.people.map((person, index) => (
            <div key={index} className="grid justify-items-start gap-2">
              {person.photo && (
                // eslint-disable-next-line @next/next/no-img-element -- Cloudinary, already sized
                <img
                  {...responsiveImage(person.photo.url, [240, 480])}
                  sizes="160px"
                  width={person.photo.width}
                  height={person.photo.height}
                  alt={person.photo.alt}
                  loading="lazy"
                  className="h-auto w-40 rounded-[12px]"
                />
              )}
              <h3 className="font-display text-4xl text-sun uppercase">
                {person.name}
              </h3>
              {person.who && <p className="font-hand text-2xl">{person.who}</p>}
              {person.how && (
                <p className="text-lg whitespace-pre-line">{person.how}</p>
              )}
              {person.link && (
                <a
                  href={person.link}
                  {...tab}
                  className="inline-flex min-h-11 items-center gap-1 font-bold text-sun underline underline-offset-4"
                >
                  {m.event.sayHello}
                  {outward}
                </a>
              )}
            </div>
          ))}
        </section>
      )}
    </article>
  );
}
