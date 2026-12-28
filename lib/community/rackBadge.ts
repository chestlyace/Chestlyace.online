import type { Messages } from "@/content/messages";
import { localizedPath, type Lang } from "@/lib/i18n";
import { format } from "@/lib/i18n/format";
import { siteUrl } from "@/lib/sites";
import { badgeOf, type Badge } from "./badge";
import { fullDate } from "./dates";
import { certificateView, type CertificateView } from "./certificate";
import { insideLine, opensOn } from "./inside";
import { eventPath } from "./paths";
import type { PublicCommunityEvent } from "./public";
import { tookPart } from "./ribbon";

// What the home page's browser code gets of an event: its badge and the words on the
// badge's back (design.md §13.80), in the page's language. Pure.

export type RackBadge = {
  slug: string;
  href: string;
  /** "<title>, Volunteer, <role>. Has a certificate. Open badge" */
  label: string;
  badge: Badge;
  title: string;
  /** What the owner did there, else how they took part. */
  role: string;
  when: string;
  where: string | null;
  inside: string;
  opens: ReturnType<typeof opensOn>;
  album: { href: string; label: string } | null;
  certificate: CertificateView | null;
};

export function albumLink(
  album: PublicCommunityEvent["album"],
  lang: Lang,
  words: Messages["community"]["held"],
): RackBadge["album"] {
  return (
    album && {
      href: siteUrl(
        "creatives",
        localizedPath(`/photography/${album.slug}`, lang),
      ),
      label:
        album.photoCount === 1
          ? words.albumOne
          : format(words.album, { n: album.photoCount }),
    }
  );
}

export function rackBadge(
  event: PublicCommunityEvent,
  lang: Lang,
  words: Messages["community"],
): RackBadge {
  const { title } = event;
  const certificate = certificateView(event, lang, words);
  return {
    slug: event.slug,
    href: localizedPath(eventPath(event.slug), lang),
    label: format(certificate ? words.openBadgeCertificate : words.openBadge, {
      title,
      did: tookPart(event),
    }),
    badge: badgeOf(event, lang),
    title,
    role: event.role || (event.ribbon?.text ?? ""),
    when: fullDate(event, lang),
    where: event.place,
    inside: insideLine(event, words.inside),
    opens: opensOn(event),
    album: albumLink(event.album, lang, words.held),
    certificate,
  };
}
