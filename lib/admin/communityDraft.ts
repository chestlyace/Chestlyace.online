import { COMMUNITY_TEXT_FIELDS } from "@/lib/community/copy";
import { ribbonOf } from "@/lib/community/ribbon";
import type { ListName } from "@/lib/translate/request";
import {
  FRENCH_TEXTS,
  SCREEN_TEXTS,
  type CommunityForm,
  type FrenchText,
  type PersonForm,
  type ScreenForm,
  type SettingsForm,
} from "./communityForm";
import { fieldLines, type Filled, type Line } from "./frenchDraft";

// The Translate button in the two Community editors (design.md §13.75, §14.31–14.32):
// the French of an event, its photos, its certificate and its people, and of the settings, as lines, and
// where an answer goes. A row is known by its key, so one that moved or went while the
// model was writing never gets another's French. Pure.

const PERSON_PARTS = {
  who: ["who", "whoFr"],
  how: ["how", "howFr"],
  alt: ["photoAlt", "photoAltFr"],
} as const;
type PersonPart = keyof typeof PERSON_PARTS;

type ScreenPart = "alt" | (typeof SCREEN_TEXTS)[number];
const SCREEN_PARTS: readonly ScreenPart[] = ["alt", ...SCREEN_TEXTS];

export const rowKey = (list: ListName, row: string, part: string) =>
  `${list}:${row}:${part}`;

const line = (
  list: ListName,
  item: string,
  part: string,
  english: string,
  french: string,
): Line => ({
  key: rowKey(list, item, part),
  english,
  french,
  at: { list, item, part },
});

/** The ribbon's word, which has one place in an event. */
export const RIBBON_KEY = rowKey("ribbon", "badge", "part");

/** What a certificate says in French: the title stays as printed, the issuer is a name. */
export const CERTIFICATE_FRENCH = { as: "asFr", date: "dateFr" } as const;
type CertificatePart = keyof typeof CERTIFICATE_FRENCH;
export const certificateKey = (part: CertificatePart) =>
  rowKey("certificate", "event", part);

/** Whether a text is part of the event as it stands: a part that is off is not saved. */
export const isUsed = (form: CommunityForm, name: FrenchText) =>
  (name !== "dateLabel" || form.undated) &&
  (name !== "videoLine" || form.have.video) &&
  (name !== "story" || form.have.story);

export function eventLines(form: CommunityForm): Line[] {
  const names = FRENCH_TEXTS.filter((name) => isUsed(form, name));
  return [
    ...fieldLines(
      "community-events",
      names,
      (name) => form[name as FrenchText],
      (name) => form.french[name as FrenchText],
    ),
    ...(form.part
      ? [
          line(
            "ribbon",
            "badge",
            "part",
            ribbonOf(form, "en")!.text,
            form.partFr,
          ),
        ]
      : []),
    ...(form.have.photos ? form.screens : []).flatMap((screen) =>
      SCREEN_PARTS.filter(
        (part) => screen.isQuote || !part.startsWith("quote"),
      ).map((part) =>
        line("screens", screen.key, part, screen[part], screen[`${part}Fr`]),
      ),
    ),
    ...(form.have.certificate && form.certificate
      ? (Object.keys(CERTIFICATE_FRENCH) as CertificatePart[]).map((part) =>
          line(
            "certificate",
            "event",
            part,
            form.certificate![part],
            form.certificate![CERTIFICATE_FRENCH[part]],
          ),
        )
      : []),
    ...(form.have.people ? form.people : []).flatMap((person) =>
      (Object.keys(PERSON_PARTS) as PersonPart[])
        .filter((part) => part !== "alt" || person.photo)
        .map((part) => {
          const [english, french] = PERSON_PARTS[part];
          return line(
            "people",
            person.key,
            part,
            person[english],
            person[french],
          );
        }),
    ),
  ];
}

/** Puts French by key into an event. Everything else stays, `agreed` first of all. */
export function fillEvent(form: CommunityForm, filled: Filled): CommunityForm {
  const own = (key: string) =>
    Object.hasOwn(filled, key) ? String(filled[key]) : undefined;
  const french = { ...form.french };
  for (const name of FRENCH_TEXTS) french[name] = own(name) ?? french[name];
  return {
    ...form,
    french,
    partFr: own(RIBBON_KEY) ?? form.partFr,
    certificate: form.certificate && {
      ...form.certificate,
      asFr: own(certificateKey("as")) ?? form.certificate.asFr,
      dateFr: own(certificateKey("date")) ?? form.certificate.dateFr,
    },
    screens: form.screens.map((screen) => {
      const next: ScreenForm = { ...screen };
      for (const part of SCREEN_PARTS)
        next[`${part}Fr`] =
          own(rowKey("screens", screen.key, part)) ?? next[`${part}Fr`];
      return next;
    }),
    people: form.people.map((person) => {
      const next: PersonForm = { ...person };
      for (const [part, [, name]] of Object.entries(PERSON_PARTS))
        next[name] = own(rowKey("people", person.key, part)) ?? next[name];
      return next;
    }),
  };
}

export const settingsLines = (form: SettingsForm): Line[] => [
  ...fieldLines(
    "community-settings",
    [...COMMUNITY_TEXT_FIELDS, "marqueeWords"],
    (name) => form[name as "intro" | "marqueeWords"],
    (name) => form.french[name as "intro" | "marqueeWords"],
  ),
  ...(form.hero
    ? [line("images", form.hero.url, "alt", form.heroAlt, form.heroAltFr)]
    : []),
];

export function fillSettings(form: SettingsForm, filled: Filled): SettingsForm {
  const key = form.hero ? rowKey("images", form.hero.url, "alt") : "";
  const { [key]: heroAlt, ...texts } = filled;
  return {
    ...form,
    heroAltFr: heroAlt === undefined ? form.heroAltFr : String(heroAlt),
    french: { ...form.french, ...(texts as Partial<SettingsForm["french"]>) },
  };
}
