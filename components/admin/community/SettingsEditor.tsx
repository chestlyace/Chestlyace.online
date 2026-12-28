"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  settingsBody,
  settingsFormFromRow,
  settingsProblems,
  type SettingsForm,
} from "@/lib/admin/communityForm";
import { fillSettings, settingsLines } from "@/lib/admin/communityDraft";
import type { AdminRow } from "@/lib/admin/config";
import { communityCopy, type CommunityTextField } from "@/lib/community/copy";
import { SaveBar } from "../SaveBar";
import { useFrenchDraft } from "../useFrenchDraft";
import { useFacePoints } from "./CentreOnFaces";
import { FocusControl, HeroPoints } from "./FocusControl";
import {
  EMPTY_FRENCH,
  EditorFrame,
  Field,
  LanguageTabs,
  Section,
  useCommunityEditor,
  type Problems,
} from "./editorParts";
import { OnePicture, useRunningUploads } from "./uploads";

// Community → Settings (design.md §14.32): the home page's opening photo, its wording and
// the city names. An empty text shows the built-in wording, which is the hint in its box.

const TEXTS: Record<CommunityTextField, [label: string, max: number]> = {
  intro: ["Intro line", 160],
  wallTitle: ["Title", 40],
  wallText: ["Line", 120],
  certificatesTitle: ["Title", 40],
  certificatesText: ["Line", 120],
  inviteTitle: ["Title", 40],
  inviteText: ["Line", 200],
  seoDescription: ["Search description", 200],
};

const SECTIONS: [title: string, fields: CommunityTextField[]][] = [
  ["The wall of faces", ["wallTitle", "wallText"]],
  ["The certificates", ["certificatesTitle", "certificatesText"]],
  ["The invitation", ["inviteTitle", "inviteText"]],
  ["Search results", ["seoDescription"]],
];

/** A list shows one message; a problem in one of its items is the list's. */
const onTheList = (errors: Problems): Problems => {
  const found = Object.entries(errors).find(([key]) =>
    /^(fr:)?marqueeWords/.test(key),
  );
  return found ? { ...errors, [found[0].split(".")[0]]: found[1] } : errors;
};

export function SettingsEditor({
  row,
  faces = false,
}: {
  row: AdminRow;
  /** Whether the server can find faces (design.md §13.89). */
  faces?: boolean;
}) {
  const router = useRouter();
  const uploads = useRunningUploads();
  const [start] = useState(() => settingsFormFromRow(row));
  const editor = useCommunityEditor<SettingsForm>({
    start,
    toBody: settingsBody,
    problems: settingsProblems,
    kept: settingsFormFromRow,
    api: "/api/admin/community-settings",
    uploading: uploads.total,
    back: "/",
  });
  const { form, setForm, dirty, lang, setLang } = editor;
  const errors = onTheList(editor.errors);
  const french = lang === "fr";
  const set = (change: Partial<SettingsForm>) =>
    setForm((current) => ({ ...current, ...change }));

  // Translate with AI: drafts the French, unsaved (design.md §13.75).
  const lines = settingsLines(form);
  const draft = useFrenchDraft({
    resource: "community-settings",
    lines,
    onFill: (filled) => setForm((current) => fillSettings(current, filled)),
  });
  // Puts the points on the faces it finds, unsaved (design.md §13.89, §14.32).
  const found = useFacePoints({
    picture: form.hero,
    points: form.points,
    onPoints: (points) => set({ points }),
  });
  const heroKey = lines.find(({ at }) => "list" in at)?.key ?? "";

  const onSave = async () => {
    if (!dirty) return;
    const settled = [draft.saving(), found.saving()];
    if (!(await editor.save("Saved."))) return;
    settled.forEach((done) => done());
    router.refresh();
  };

  // What the page would say with the box empty.
  const english = Object.fromEntries(
    Object.keys(TEXTS).map((name) => [name, form[name as CommunityTextField]]),
  );
  const fallback = french
    ? communityCopy(english as never, "fr")
    : communityCopy(null, "en");

  const text = (name: CommunityTextField) => {
    const [label, max] = TEXTS[name];
    return (
      <Field
        key={`${lang}-${name}`}
        type={max > 60 ? "long" : "text"}
        name={french ? `fr:${name}` : name}
        label={label}
        max={max}
        optional
        placeholder={fallback[name]}
        helper="Empty: the wording in the box is used."
        value={french ? form.french[name] : form[name]}
        errors={errors}
        draft={french ? draft.field(name, label) : undefined}
        onChange={(value: string) => {
          if (french) draft.edited(name);
          set(
            french
              ? { french: { ...form.french, [name]: value } }
              : { [name]: value },
          );
        }}
      />
    );
  };

  return uploads.provider(
    <EditorFrame
      formRef={editor.formRef}
      label="Community settings"
      onSave={onSave}
      error={editor.formError}
    >
      <LanguageTabs lang={lang} onLang={setLang} translate={draft.button} />
      <div className="[&_textarea]:min-h-24">
        <div hidden={french}>
          <Section error={errors.heroImage ?? errors.heroPoints}>
            <div className="grid gap-4">
              <h2 className="text-h3">Opening photo</h2>
              <p className="-mt-3 text-sm text-muted">
                The big one at the top of the home page. Without it the page
                opens on its pattern.
              </p>
              <OnePicture
                picture={form.hero}
                label="opening photo"
                onPicture={(size) => {
                  // Another photo has other faces.
                  found.forget();
                  set({
                    hero: size && { ...size, focusX: 0.5, focusY: 0.5 },
                    points: [],
                  });
                }}
              >
                {form.hero && (
                  <FocusControl
                    picture={form.hero}
                    name="the opening photo"
                    onPoint={({ x, y }) =>
                      setForm((current) => ({
                        ...current,
                        hero: current.hero && {
                          ...current.hero,
                          focusX: x,
                          focusY: y,
                        },
                      }))
                    }
                  />
                )}
              </OnePicture>
              {form.hero && (
                <>
                  <Field
                    type="text"
                    name="heroImage.alt"
                    label="Description"
                    max={200}
                    helper="What it shows, for people who can't see it."
                    value={form.heroAlt}
                    errors={errors}
                    onChange={(heroAlt: string) => set({ heroAlt })}
                  />
                  <div className="grid gap-2">
                    <div className="flex min-h-6 items-center gap-2">
                      <h3 className="text-sm font-medium text-foreground">
                        Faces the camera finds
                      </h3>
                      {found.mark}
                    </div>
                    <p className="mb-1 text-sm text-muted">
                      Tap each face. The brackets lock onto one after another.
                    </p>
                    <HeroPoints
                      picture={form.hero}
                      points={form.points}
                      onPoints={(points) => {
                        found.placed();
                        set({ points });
                      }}
                    />
                    {faces && found.button}
                  </div>
                </>
              )}
            </div>
          </Section>
        </div>
        {french && form.hero && (
          <Field
            type="text"
            name="heroImage.altFr"
            label="Opening photo description"
            max={200}
            optional
            helper={EMPTY_FRENCH}
            placeholder={form.heroAlt}
            value={form.heroAltFr}
            errors={errors}
            draft={draft.field(heroKey, "Opening photo description")}
            onChange={(heroAltFr: string) => {
              draft.edited(heroKey);
              set({ heroAltFr });
            }}
          />
        )}
        <Section title="Under the photo">
          {text("intro")}
          <Field
            key={`${lang}-words`}
            type="tags"
            name={french ? "fr:marqueeWords" : "marqueeWords"}
            label="City names"
            itemLabel="city"
            max={12}
            optional
            helper={
              french
                ? "Empty: the English ones are used."
                : "The moving line of names. Without any there is no line."
            }
            value={french ? form.french.marqueeWords : form.marqueeWords}
            errors={errors}
            draft={
              french ? draft.field("marqueeWords", "City names") : undefined
            }
            onChange={(marqueeWords: string[]) => {
              if (french) draft.edited("marqueeWords");
              set(
                french
                  ? { french: { ...form.french, marqueeWords } }
                  : { marqueeWords },
              );
            }}
          />
        </Section>
        {SECTIONS.map(([title, fields]) => (
          <Section key={title} title={title}>
            {fields.map(text)}
          </Section>
        ))}
      </div>
      <SaveBar
        dirty={dirty}
        saving={editor.saving}
        savedRecently={editor.savedRecently}
        onCancel={editor.cancel}
        note={uploads.total > 0 ? "Uploading a picture…" : null}
        blocked={uploads.total > 0}
      />
    </EditorFrame>,
  );
}
