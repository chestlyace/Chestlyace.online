"use client";

import type {
  CommunityForm,
  FrenchText,
  PersonForm,
  ScreenForm,
} from "@/lib/admin/communityForm";
import {
  CERTIFICATE_FRENCH,
  RIBBON_KEY,
  certificateKey,
  isUsed,
  rowKey,
} from "@/lib/admin/communityDraft";
import { ribbonOf } from "@/lib/community/ribbon";
import { thumbnailUrl } from "@/lib/cloudinary";
import { replaced } from "../blog/formParts";
import type { FrenchDraft } from "../useFrenchDraft";
import { EMPTY_FRENCH, Field, type Problems } from "./editorParts";

// The French side of an event (design.md §13.63, §14.31): each text that is written in
// English, with the English as the hint. Empty shows the English on the French site.

const EVENT: [name: FrenchText, label: string, max: number][] = [
  ["title", "Event name", 300],
  ["badgeName", "Name on the badge", 28],
  ["badgeNote", "Note on the badge", 30],
  ["role", "What I did there", 300],
  ["dateLabel", "Date to show", 30],
  ["place", "Place", 300],
  ["videoLine", "Line under the video", 300],
  ["story", "Story", 20000],
];

const SCREEN = [
  ["alt", "Description", 200],
  ["tag", "Tag", 40],
  ["heading", "Heading", 80],
  ["line", "Line", 240],
  ["quote", "Quote", 240],
  ["quoteSource", "Who said it", 80],
] as const;

const hint = (text: string) => text.replace(/\s+/g, " ").trim().slice(0, 120);

export function EventFrench({
  form,
  onForm,
  errors,
  draft,
}: {
  draft: FrenchDraft;
  form: CommunityForm;
  onForm: (change: (form: CommunityForm) => CommunityForm) => void;
  errors: Problems;
}) {
  const field = (
    /** Its line in lib/admin/communityDraft.ts. */
    key: string,
    name: string,
    label: string,
    max: number,
    english: string,
    value: string,
    set: (value: string) => void,
    helper = EMPTY_FRENCH,
  ) =>
    // Nothing to translate, nothing to fill in.
    english.trim() || value.trim() ? (
      <Field
        key={name}
        type={max > 200 && max !== 300 ? "long" : "text"}
        name={name}
        label={label}
        max={max}
        optional
        helper={helper}
        placeholder={hint(english)}
        value={value}
        errors={errors}
        draft={draft.field(key, label)}
        onChange={(value: string) => {
          draft.edited(key);
          set(value);
        }}
      />
    ) : null;

  const setScreen = (index: number, next: Partial<ScreenForm>) =>
    onForm((f) => ({
      ...f,
      screens: replaced(f.screens, index, { ...f.screens[index], ...next }),
    }));
  const setPerson = (index: number, next: Partial<PersonForm>) =>
    onForm((f) => ({
      ...f,
      people: replaced(f.people, index, { ...f.people[index], ...next }),
    }));

  const texts = EVENT.filter(([name]) => isUsed(form, name)).map(
    ([name, label, max]) =>
      field(
        name,
        `fr:${name}`,
        label,
        max,
        form[name],
        form.french[name],
        (value) =>
          onForm((f) => ({ ...f, french: { ...f.french, [name]: value } })),
      ),
  );

  // Beside the role, as in English. The hint is the word the French site shows without it.
  if (form.part)
    texts.splice(
      EVENT.findIndex(([name]) => name === "role"),
      0,
      field(
        RIBBON_KEY,
        "partFr",
        "The ribbon in French",
        16,
        ribbonOf({ part: form.part }, "fr")!.text,
        form.partFr,
        (partFr) => onForm((f) => ({ ...f, partFr })),
        form.part === "volunteer" ? "Empty: “Bénévole” is shown." : undefined,
      ),
    );

  // The title on it stays as printed, and who gave it is a name.
  const certificate = form.have.certificate ? form.certificate : null;
  const paper = certificate
    ? (["as", "date"] as const).map((part) => {
        const own = CERTIFICATE_FRENCH[part];
        return field(
          certificateKey(part),
          `certificate.${own}`,
          part === "as" ? "What it says I was" : "Date",
          30,
          certificate[part],
          certificate[own],
          (value) =>
            onForm((f) => ({
              ...f,
              certificate: f.certificate && { ...f.certificate, [own]: value },
            })),
        );
      })
    : [];

  return (
    <div lang="fr" className="flex flex-col gap-6">
      {texts.some(Boolean) ? (
        texts
      ) : (
        <p lang="en" className="text-body text-muted">
          Write the English first. Each text then has its French here.
        </p>
      )}
      {form.have.photos &&
        form.screens.map((screen, index) => {
          const fields = SCREEN.filter(
            ([name]) => screen.isQuote || !name.startsWith("quote"),
          ).map(([name, label, max]) =>
            field(
              rowKey("screens", screen.key, name),
              `screens.${index}.${name}Fr`,
              label,
              max,
              screen[name],
              screen[`${name}Fr`],
              (value) => setScreen(index, { [`${name}Fr`]: value }),
            ),
          );
          return fields.some(Boolean) ? (
            <fieldset
              key={screen.key}
              className="grid min-w-0 gap-4 rounded-lg bg-surface p-4"
            >
              <legend className="sr-only">Photo {index + 1}</legend>
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary thumbnail */}
                <img
                  src={thumbnailUrl(screen.url, 160)}
                  alt=""
                  loading="lazy"
                  className="size-16 rounded-sm object-cover"
                />
                <p lang="en" className="type-label text-muted">
                  Photo {index + 1}
                </p>
              </div>
              {fields}
            </fieldset>
          ) : null;
        })}
      {paper.some(Boolean) && (
        <fieldset className="grid min-w-0 gap-4 rounded-lg bg-surface p-4">
          <legend className="sr-only">Certificate</legend>
          <p lang="en" className="type-label text-muted">
            Certificate
          </p>
          {paper}
        </fieldset>
      )}
      {form.have.people &&
        form.people.map((person, index) => {
          const at = `people.${index}`;
          const fields = [
            field(
              rowKey("people", person.key, "who"),
              `${at}.whoFr`,
              "Who they are to you",
              80,
              person.who,
              person.whoFr,
              (whoFr) => setPerson(index, { whoFr }),
            ),
            field(
              rowKey("people", person.key, "how"),
              `${at}.howFr`,
              "How you met",
              600,
              person.how,
              person.howFr,
              (howFr) => setPerson(index, { howFr }),
            ),
            person.photo &&
              field(
                rowKey("people", person.key, "alt"),
                `${at}.photo.altFr`,
                "Picture description",
                200,
                person.photoAlt,
                person.photoAltFr,
                (photoAltFr) => setPerson(index, { photoAltFr }),
              ),
          ];
          return fields.some(Boolean) ? (
            <fieldset
              key={person.key}
              className="grid min-w-0 gap-4 rounded-lg bg-surface p-4"
            >
              <legend className="sr-only">{person.name}</legend>
              <p className="type-label text-muted">
                {person.name || `Person ${index + 1}`}
              </p>
              {fields}
            </fieldset>
          ) : null;
        })}
    </div>
  );
}
