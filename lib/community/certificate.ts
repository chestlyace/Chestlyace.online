import type { Messages } from "@/content/messages";
import { localizedPath, type Lang } from "@/lib/i18n";
import { format } from "@/lib/i18n/format";
import { eventPath } from "./paths";
import type { PublicCertificate, PublicCommunityEvent } from "./public";

// An event's certificate as the pages show it (design.md §13.88), with its words, in the
// page's language. Built from the public event, so one that is not shown is not here. Pure.

/** The certificate's own screen in its event, to link to. */
export const CERTIFICATE_ID = "certificate";

export type CertificateView = {
  slug: string;
  /** The event's title. */
  event: string;
  /** Its screen in the event. */
  href: string;
  url: string;
  width: number;
  height: number;
  title: string;
  /** "Certificate of Participation, volunteer, from Someone" */
  alt: string;
  /** "As volunteer. Someone, October 2026." */
  facts: string;
  word: PublicCertificate["word"];
  /** What the button to its event says. */
  go: "stepInside" | "seeEvent";
};

type Holds = Pick<
  PublicCommunityEvent,
  "slug" | "title" | "screens" | "certificate"
>;

export function certificateView(
  event: Holds,
  lang: Lang,
  { certificate: words }: Messages["community"],
): CertificateView | null {
  const { slug, certificate } = event;
  if (!certificate) return null;
  const { url, width, height, title, as, issuer, date, word } = certificate;
  const given = [issuer, date].filter(Boolean).join(", ");
  return {
    slug,
    event: event.title,
    href: `${localizedPath(eventPath(slug), lang)}#${CERTIFICATE_ID}`,
    url,
    width,
    height,
    title,
    alt: [title, as, issuer && format(words.from, { issuer })]
      .filter(Boolean)
      .join(", "),
    facts: [as && format(words.as, { as }), given && `${given}.`]
      .filter(Boolean)
      .join(" "),
    word,
    go: event.screens.length > 0 ? "stepInside" : "seeEvent",
  };
}

// ---- the pencil ----------------------------------------------------------------------

const STROKE =
  "M62 5C28 0 3 20 4 52c1 30 26 45 54 42 26-3 41-22 38-48C93 20 70 4 36 9";

/**
 * The hand-drawn circle around a word, drawn at the proportions of its box so that its
 * line has one thickness: one unit is a hundredth of the paper's width.
 */
export function pencil(
  { x, y, width, height }: NonNullable<PublicCertificate["word"]>,
  paper: { width: number; height: number },
) {
  const across = width * 1.44;
  const down = height * 2.1;
  const box = {
    width: across * 100,
    height: (down * 100 * paper.height) / paper.width,
  };
  let n = 0;
  const round = (value: number) => String(Math.round(value * 1000) / 1000);
  return {
    left: x - across / 2,
    top: y - down / 2,
    width: across,
    height: down,
    viewBox: `0 0 ${round(box.width)} ${round(box.height)}`,
    // The numbers come in pairs, across then down.
    path: STROKE.replace(
      /-?\d+/g,
      (number) =>
        ` ${round((Number(number) / 100) * (n++ % 2 ? box.height : box.width))}`,
    ),
  };
}
