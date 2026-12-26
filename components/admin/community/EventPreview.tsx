import { AdminLink as Link } from "@/components/admin/AdminLink";
import { EventBadge } from "@/components/community/EventBadge";
import { badgeOf } from "@/lib/community/badge";
import { fullDate } from "@/lib/community/dates";
import type { PreviewEvent } from "@/lib/community/preview";
import { storyScreens } from "@/lib/community/story";
import { resizedUrl } from "@/lib/cloudinary";
import type { Lang } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { Chip } from "../Chip";

// The owner's preview (design.md §14.31): everything the event page will say, plainly,
// until step 14b.4 brings that page's own screens.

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
  const badge = badgeOf({ ...event, screens: event.screens }, lang);
  const waiting = event.people.filter((person) => !person.agreed).length;
  return (
    <article className="max-w-[45rem]">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-surface p-4">
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <Chip tone={event.isPublished ? "on" : "off"}>
            {event.isPublished ? "Published" : "Draft"}
          </Chip>
          Preview: only you can see this page.
        </p>
        <Link
          href={here}
          className="link-inline rounded-sm text-sm font-medium"
        >
          Back to editing
        </Link>
      </div>

      <nav
        aria-label="Language"
        className="mb-8 inline-flex rounded-full border border-border bg-tile p-1"
      >
        {(["en", "fr"] as const).map((code) => (
          <Link
            key={code}
            href={`${here}/preview${code === "fr" ? "?lang=fr" : ""}`}
            aria-current={lang === code ? "page" : undefined}
            className={cn(
              "type-label grid h-9 place-items-center rounded-full px-5",
              lang === code
                ? "bg-primary text-primary-foreground"
                : "text-muted hover:text-foreground",
            )}
          >
            {code === "fr" ? "Français" : "English"}
          </Link>
        ))}
      </nav>

      <div lang={lang} className="grid gap-12 break-words">
        <header className="flex flex-col items-start gap-6 sm:flex-row sm:items-end">
          <EventBadge badge={badge} strap={32} className="w-36 shrink-0" />
          <div className="min-w-0">
            <h1 className="text-title text-foreground">{event.title}</h1>
            <p className="mt-2 text-body text-muted">
              {[event.role, fullDate(event, lang), event.place]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
        </header>

        {event.screens.map((screen, index) => (
          <section key={index} className="grid gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary, already sized */}
            <img
              src={resizedUrl(screen.url, 1100)}
              width={screen.width}
              height={screen.height}
              alt={screen.alt}
              loading="lazy"
              className="h-auto max-h-[70dvh] w-auto max-w-full rounded-lg"
            />
            {screen.tag && (
              <p className="type-label text-muted">{screen.tag}</p>
            )}
            {screen.heading && <h2 className="text-h3">{screen.heading}</h2>}
            {screen.line && <p className="text-body">{screen.line}</p>}
            {screen.quote && (
              <blockquote className="border-l-2 border-primary pl-4 text-lead">
                {screen.quote}
                {screen.quoteSource && (
                  <footer className="mt-1 text-sm text-muted">
                    {screen.quoteSource}
                  </footer>
                )}
              </blockquote>
            )}
          </section>
        ))}

        {event.video && (
          <section className="grid gap-3">
            <h2 className="text-h3">Video</h2>
            <p className="text-body">
              {event.video.provider === "youtube" ? "YouTube" : "Vimeo"},{" "}
              {event.video.id}
            </p>
            {event.video.line && (
              <p className="text-body text-muted">{event.video.line}</p>
            )}
            {event.video.poster && (
              // eslint-disable-next-line @next/next/no-img-element -- Cloudinary, already sized
              <img
                src={resizedUrl(event.video.poster.url, 800)}
                alt=""
                loading="lazy"
                className="max-h-80 w-fit max-w-full rounded-lg"
              />
            )}
          </section>
        )}

        {event.story && (
          <section className="grid gap-3">
            <h2 className="text-h3">Story</h2>
            {storyScreens(event.story).map((screen, index) => (
              <p key={index} className="rounded-lg bg-surface p-4 text-lead">
                {screen.parts.map((part, i) =>
                  part.circled ? <em key={i}>{part.text}</em> : part.text,
                )}
              </p>
            ))}
          </section>
        )}

        {event.people.length > 0 && (
          <section className="grid gap-4">
            <h2 className="text-h3">People I met</h2>
            {waiting > 0 && (
              <p lang="en" className="text-sm text-muted">
                {waiting === 1
                  ? "One person here is not on the site."
                  : `${waiting} people here are not on the site.`}
              </p>
            )}
            {event.people.map((person, index) => (
              <div key={index} className="grid gap-2 rounded-lg bg-surface p-4">
                {!person.agreed && (
                  <p lang="en">
                    <Chip tone="danger">Draft: hidden until they say yes</Chip>
                  </p>
                )}
                {person.photo && (
                  // eslint-disable-next-line @next/next/no-img-element -- Cloudinary, already sized
                  <img
                    src={resizedUrl(person.photo.url, 480)}
                    alt={person.photo.alt}
                    loading="lazy"
                    className="max-h-60 w-fit max-w-full rounded-sm"
                  />
                )}
                <h3 className="text-body font-medium">{person.name}</h3>
                {person.who && (
                  <p className="text-sm text-muted">{person.who}</p>
                )}
                {person.how && <p className="text-body">{person.how}</p>}
                {person.link && (
                  <a
                    href={person.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="link-inline w-fit rounded-sm text-sm break-all"
                  >
                    {person.link}
                  </a>
                )}
              </div>
            ))}
          </section>
        )}

        {event.album && (
          <p lang="en" className="text-body text-muted">
            Its Creatives album is linked: {event.album.photoCount} photos.
          </p>
        )}
      </div>
    </article>
  );
}
