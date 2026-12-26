import { en } from "@/content/messages/en";
import { fr } from "@/content/messages/fr";
import { LOCALES, type Lang } from "@/lib/i18n";
import { format } from "@/lib/i18n/format";

// An event's date in words (design.md §13.77, §13.80). A date the owner typed ("2019 or
// 2020") is shown as it is. Calendar dates: no time zone is involved. Pure.

export type EventDates = {
  startDate: string | null;
  endDate: string | null;
  dateLabel: string | null;
};

// Written out, because "Sept" and "Sep" differ between versions of Node.
const SHORT_MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(
  " ",
);

const RANGE: Record<Lang, string> = {
  en: en.community.dateRange,
  fr: fr.community.dateRange,
};

const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);

const words = (
  iso: string,
  lang: Lang,
  options: Intl.DateTimeFormatOptions,
): string =>
  new Intl.DateTimeFormat(LOCALES[lang], {
    ...options,
    timeZone: "UTC",
  }).format(utc(iso));

/** The badge's: "Sep 2026", "sept. 2026". */
export function badgeDate(event: EventDates, lang: Lang = "en"): string {
  if (event.dateLabel) return event.dateLabel;
  if (!event.startDate) return "";
  if (lang === "en") {
    const [year, month] = event.startDate.split("-").map(Number);
    return `${SHORT_MONTHS[month - 1]} ${year}`;
  }
  return words(event.startDate, lang, { month: "short", year: "numeric" });
}

/** In full: "3 March 2027", "3 to 5 March 2027", "30 March to 2 April 2027". */
export function fullDate(event: EventDates, lang: Lang = "en"): string {
  if (event.dateLabel) return event.dateLabel;
  const { startDate: start, endDate: end } = event;
  if (!start) return "";
  const long = { day: "numeric", month: "long", year: "numeric" } as const;
  if (!end || end === start) return words(start, lang, long);
  const from =
    start.slice(0, 7) === end.slice(0, 7)
      ? String(utc(start).getUTCDate())
      : start.slice(0, 4) === end.slice(0, 4)
        ? words(start, lang, { day: "numeric", month: "long" })
        : words(start, lang, long);
  return format(RANGE[lang], { from, to: words(end, lang, long) });
}
