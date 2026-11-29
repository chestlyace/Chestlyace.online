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
 * A short fingerprint of what the card shows. The pages add it to the card's address
 * (`og.png?v=…`), so a change gives a new address and the networks fetch it again,
 * while the image itself can be cached for good.
 */
export function cardVersion(data: CardData): string {
  return createHash("sha256")
    .update(JSON.stringify(data))
    .digest("hex")
    .slice(0, 12);
}

/** The card's address for a page: `<path>/og.png?v=…`. */
export function cardPath(data: CardData): string {
  const base = data.path === "/" ? "" : data.path;
  return `${base}/og.png?v=${cardVersion(data)}`;
}
