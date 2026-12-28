import { getMessages } from "@/content/messages";
import { certificateView } from "@/lib/community/certificate";
import type { CommunityCopy } from "@/lib/community/copy";
import type { PublicCommunityEvent } from "@/lib/community/public";
import { rackBadge } from "@/lib/community/rackBadge";
import { wallTiles } from "@/lib/community/wall";
import type { Lang } from "@/lib/i18n";
import { CertificateLine } from "./certificate/CertificateLine";
import { Invitation } from "./Invitation";
import { Marquee } from "./Marquee";
import { weave } from "./marks";
import { Opening } from "./Opening";
import { Wall } from "./Wall";

// Without JavaScript the badges are a plain list of links over the photo.
const NO_SCRIPT = `
.rack[data-waiting] { visibility: visible; position: relative; display: flex; flex-wrap: wrap; justify-content: center; gap: 16px; padding: 96px 18px 24px; }
.rack[data-waiting]:has([data-ribbon]) { row-gap: 44px; padding-bottom: 52px; }
.rack[data-waiting] > li { position: static; width: 132px; }
.rack[data-waiting] a { position: relative; }
.rack-title { position: relative; }
section:has(> .rack[data-waiting]) { height: auto; display: flex; flex-direction: column-reverse; justify-content: flex-start; }
`;

const BAND = ["#141414", "#ffc928", "#141414"] as const;

// The Community home page (design.md §14.29).
export function CommunityHome({
  lang,
  events,
  copy,
  contact,
}: {
  lang: Lang;
  events: readonly PublicCommunityEvent[];
  copy: CommunityCopy;
  contact: { email: string | null; whatsappNumber: string | null };
}) {
  const m = getMessages(lang);
  const { events: list, blank, held, openEvent, invite } = m.community;
  const words = m.community.certificate;
  const certificates = events.flatMap(
    (event) => certificateView(event, lang, m.community) ?? [],
  );
  return (
    <>
      <noscript>
        <style>{NO_SCRIPT}</style>
      </noscript>
      <Opening
        badges={events.map((event) => rackBadge(event, lang, m.community))}
        hero={copy.hero}
        title={m.chrome.siteNames.community}
        intro={copy.intro}
        words={{ events: list, blank, held, certificate: words }}
      />
      <div aria-hidden="true" className="h-[34px]" style={weave(...BAND, 34)} />
      <Marquee words={copy.marqueeWords} />
      <Wall
        tiles={wallTiles(events)}
        title={copy.wallTitle}
        text={copy.wallText}
        open={openEvent}
      />
      {certificates.length > 0 && (
        <CertificateLine
          certificates={certificates}
          title={copy.certificatesTitle}
          text={copy.certificatesText}
          words={words}
        />
      )}
      <Invitation
        title={copy.inviteTitle}
        text={copy.inviteText}
        contact={contact}
        words={invite}
      />
    </>
  );
}
