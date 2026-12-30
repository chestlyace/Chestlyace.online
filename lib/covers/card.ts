import { createHash } from "node:crypto";
import type { Lang } from "@/lib/i18n";
import { PERSON_NAME } from "@/lib/seo";
import type { CardTemplate } from "./templates";

// The Share card (design.md §13.72, D95): the 1200×630 image a post or a project
// shows when its link is shared. This file is the card's plain logic: the title's
// size, the labels and the pills. `render.tsx` draws it with next/og; the template
// list is in `templates.ts`.

export * from "./templates";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

// The card as a post's cover (D106): drawn at the cover frame's 16:9 (1200×675), then
// scaled up to this.
export const COVER_CARD_HEIGHT = 675;
export const COVER_WIDTH = 1600;
export const COVER_HEIGHT = 900;

/** Everything a card shows. Built from a post or a project (`data.ts`). */
export type CardData = {
  kind: "post" | "project";
  template: CardTemplate;
  lang: Lang;
  title: string;
  /** A post's tags, or a project's tech stack. */
  tags: string[];
  /** The site's host, e.g. `blog.chestlyace.me`. */
  host: string;
  /** The page's path, with its language prefix: `/fr/my-post`, `/projects/x`. */
  path: string;
  /** A post's publication date (ISO). */
  date?: string | null;
  /** A post's place among published posts, oldest first (1, 2, 3…). */
  number?: number | null;
  /** A post's reading time. */
  readingMinutes?: number | null;
  /** A project's category label. */
  category?: string | null;
  /**
   * The post's cover or the project's image, drawn held back (§13.72, "The artwork
   * layer"); none draws the code-drawn field instead.
   */
  art?: { url: string; generated: boolean } | null;
};

// The title's size follows its length: the image is drawn without measuring text
// (design.md §13.72). Lengths are in characters, sizes in pixels.
const TITLE_STEPS: Record<"wide" | "pills", readonly number[]> = {
  wide: [200, 128, 104, 88],
  pills: [240, 148, 120, 96],
};

export function titleSize(template: CardTemplate, title: string): number {
  const steps = TITLE_STEPS[template === "pills" ? "pills" : "wide"];
  const length = [...title.trim()].length;
  if (length <= 12) return steps[0];
  if (length <= 40) return steps[1];
  if (length <= 70) return steps[2];
  return steps[3];
}

/** The most pills each template shows. */
export const PILL_LIMIT: Record<CardTemplate, number> = {
  field: 4,
  pills: 4,
  light: 3,
};

export function cardPills(data: Pick<CardData, "template" | "tags">): string[] {
  return data.tags
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, PILL_LIMIT[data.template]);
}

const LABELS: Record<Lang, { blog: string; project: string; read: string }> = {
  en: { blog: "Blog", project: "Project", read: "min read" },
  fr: { blog: "Blog", project: "Projet", read: "min de lecture" },
};

const NAME = PERSON_NAME;

/** `2026-11-29` from an ISO date (the post meta's format, §13.27). */
export function cardDate(iso: string | null | undefined): string | null {
  const match = iso?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
}

/** `29.11`: the day and month, for the Light template's big date. */
export function cardDayMonth(iso: string | null | undefined): string | null {
  const match = iso?.match(/^\d{4}-(\d{2})-(\d{2})/);
  return match ? `${match[2]}.${match[1]}` : null;
}

/** `//012`: a post's number, three digits. */
export function cardNumber(n: number | null | undefined): string | null {
  return n && n > 0 ? `//${String(n).padStart(3, "0")}` : null;
}

function joined(...parts: (string | null | undefined)[]): string {
  return parts.filter(Boolean).join(" · ");
}

/** The text on the card's edges, per template (design.md §13.72). */
export function cardLabels(data: CardData) {
  const l = LABELS[data.lang];
  const isPost = data.kind === "post";
  const section = isPost ? l.blog : l.project;
  const date = isPost ? cardDate(data.date) : null;
  const category = data.category?.trim() || null;
  return {
    // Field: the ruled top line.
    fieldLeft: joined(NAME, section),
    fieldCentre: isPost ? cardNumber(data.number) : null,
    fieldRight: isPost ? date : category,
    // Pills: the top right.
    pillsRight: joined(section, isPost ? date : category),
    // Light: the top left, and the right-hand block.
    lightLeft: joined(section, NAME),
    lightBig: isPost ? cardDayMonth(data.date) : category,
    lightSmall:
      isPost && data.readingMinutes
        ? `[ ${data.readingMinutes} ${l.read} ]`
        : null,
    name: NAME,
    host: data.host,
    address: `${data.host}${data.path === "/" ? "" : data.path}`,
  };
}

/**
 * A short fingerprint of what the card shows. It is part of the card's address
 * (`cardPath`), so a change gives a new address and the networks fetch it again,
 * while the image itself can be cached for good.
 */
export function cardVersion(data: CardData): string {
  return createHash("sha256")
    .update(JSON.stringify(data))
    .digest("hex")
    .slice(0, 12);
}

/**
 * Where the card fetches its art from. A Cloudinary image comes cropped to the card,
 * as a JPEG (the renderer reads no WebP or AVIF), and grayscale unless it is generated
 * art, so an uploaded screenshot doesn't fight the blue. Other addresses stay as they
 * are; a bare file name from the old site is on the site itself.
 */
export function artSource(
  art: NonNullable<CardData["art"]>,
  origin: string,
): string {
  let url: URL;
  try {
    url = new URL(art.url, origin);
  } catch {
    return art.url;
  }
  if (
    url.hostname === "res.cloudinary.com" &&
    url.pathname.includes("/image/upload/")
  ) {
    const transform = [
      "c_fill,w_1200,h_630,g_auto",
      art.generated ? null : "e_grayscale",
      "f_jpg,q_85",
    ]
      .filter(Boolean)
      .join(",");
    url.pathname = url.pathname.replace(
      /\/image\/upload\/(?:[^/]*(?:f_auto|q_auto)[^/]*\/)?/,
      `/image/upload/${transform}/`,
    );
  }
  return url.toString();
}

/**
 * The card's address for a page's link preview (D107). WhatsApp shows no picture over
 * 600 KB, and the card's grain makes its PNG about 800 KB, so the address goes through
 * `next/image`, which gives the same 1200×630 picture at a third of that or less. The
 * width and quality are ones Next.js allows by default.
 */
export function cardPath(data: CardData): string {
  const slug = data.path.split("/").at(-1);
  const source = `/api/cards/${data.kind}/${data.lang}/${slug}/${cardVersion(data)}`;
  return `/_next/image?url=${encodeURIComponent(source)}&w=${CARD_WIDTH}&q=75`;
}
