import type { BadgeImage } from "@/db/schema";
import type { Badge, Ribbon } from "./badgeLook";
import { badgeDate, type EventDates } from "./dates";
import type { Lang } from "@/lib/i18n";

// What an event's badge shows (design.md §13.77), from a public event, a stored row or the
// editor's form. Pure.

export * from "./badgeLook";

export type BadgeSource = EventDates & {
  badgeName: string;
  badgeNote: string | null;
  badgeStyle: number;
  badgeImage: BadgeImage | null;
  screens: readonly BadgeImage[];
  ribbon: Ribbon | null;
};

export function badgeOf(event: BadgeSource, lang: Lang = "en"): Badge {
  const from = event.badgeImage ?? event.screens[0];
  const picture = from
    ? {
        url: from.url,
        width: from.width,
        height: from.height,
        focusX: from.focusX,
        focusY: from.focusY,
      }
    : null;
  return {
    name: event.badgeName,
    date: badgeDate(event, lang),
    style: event.badgeStyle,
    picture,
    note: picture ? null : event.badgeNote,
    ribbon: event.ribbon,
  };
}
