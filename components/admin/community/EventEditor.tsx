"use client";

import { ArrowUpRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { flushSync } from "react-dom";
import { EventBadge } from "@/components/community/EventBadge";
import { Button } from "@/components/shared/Button";
import {
  PARTS,
  communityBody,
  communityProblems,
  emptyCommunityEvent,
  formBadge,
  keptForm,
  communityFormFromRow,
  removedBySaving,
  withPart,
  withTitle,
  type CommunityForm,
  type CreativesEvent,
  type EventText,
  type Part,
} from "@/lib/admin/communityForm";
import { eventLines, fillEvent } from "@/lib/admin/communityDraft";
import type { AdminRow } from "@/lib/admin/config";
import { BADGE_SETS } from "@/lib/community/badge";
import { COMMUNITY_PARTS, ribbonOf } from "@/lib/community/ribbon";
import { eventPath } from "@/lib/community/paths";
import { storyScreens } from "@/lib/community/story";
import { localizedPath } from "@/lib/i18n";
import { siteUrl } from "@/lib/sites";
import { cn } from "@/lib/cn";
import { SaveBar } from "../SaveBar";
import { Switch } from "../Switch";
import { AiDraftMark } from "../TranslateButton";
import { useFrenchDraft } from "../useFrenchDraft";
import { useCentredPhotos } from "./CentreOnFaces";
import { CertificateField } from "./CertificateField";
import { CreativesPicker } from "./CreativesPicker";
import { DraftPanel, useEventDraft } from "./DraftWithAi";
import { EventFrench } from "./EventFrench";
import { FocusControl } from "./FocusControl";
import { PeopleField } from "./PeopleField";
import { PhotosField } from "./PhotosField";
import {
  EditorFrame,
  Field,
  LanguageTabs,
  Section,
  useCommunityEditor,
} from "./editorParts";
import { OnePicture, useRunningUploads } from "./uploads";

// The editor of a Community event (design.md §14.31), made for a phone first: what the
// badge says, what there is from the event, and the badge as it will hang.

const ROLES = ["Tech Photographer"];

const PART_NAMES: Record<Part, [label: string, helper: string]> = {
  photos: ["Photos", "Up to 30, each on its own screen."],
  video: ["Video", "One from YouTube or Vimeo."],
  story: ["Story", "In your own words."],
  people: ["People I met", "Shown only if they said yes."],
  certificate: ["Certificate", "One, the one that says the most."],
};

const SET_NAMES = [
  "Blue strap, yellow card",
  "Orange strap, green card",
  "Purple strap, white card",
  "Indigo strap, red card",
  "Yellow strap, white card",
  "Red strap, yellow card",
  "Green strap, cream card",
  "Dark strap, green card",
  "Cream strap, green card",
];

function Chip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "h-11 rounded-full px-4 text-sm font-medium transition-colors duration-150",
        pressed
          ? "bg-primary text-primary-foreground"
          : "bg-surface text-foreground hover:bg-tile-hover",
      )}
    >
      {children}
    </button>
  );
}

const HREF = "/community/events";

export function EventEditor({
  row,
  creatives,
  faces = false,
  drafting = false,
}: {
  /** The event being edited; none for a new one. */
  row?: AdminRow;
  creatives: CreativesEvent[];
  /** Whether the server can find faces, and draft; nothing of it shows without either (§13.89). */
  faces?: boolean;
  drafting?: boolean;
}) {
  const router = useRouter();
  const uploads = useRunningUploads();
  const [start] = useState(() =>
    row ? communityFormFromRow(row) : emptyCommunityEvent(),
  );
  // The address and the badge name follow the title of a new event until typed.
  const [follow, setFollow] = useState({ slug: !row, badgeName: !row });
  const {
    form,
    setForm,
    dirty,
    errors,
    formError,
    lang,
    setLang,
    saving,
    savedRecently,
    formRef,
    cancel,
    save: saveForm,
  } = useCommunityEditor<CommunityForm>({
    start,
    toBody: communityBody,
    problems: communityProblems,
    kept: keptForm,
    api: "/api/admin/community-events",
    itemId: row?.id,
    creating: !row,
    uploading: uploads.total,
    back: HREF,
  });

  // Translate with AI: drafts the French, unsaved (design.md §13.75).
  const draft = useFrenchDraft({
    resource: "community-events",
    id: row?.id,
    lines: eventLines(form),
    onFill: (filled) => setForm((current) => fillEvent(current, filled)),
  });
  const onScreens = (
    change: (screens: CommunityForm["screens"]) => CommunityForm["screens"],
  ) => setForm((current) => ({ ...current, screens: change(current.screens) }));
  // Finds the faces and puts the camera on them, unsaved (design.md §13.89).
  const centre = useCentredPhotos({ screens: form.screens, onScreens });
  // Drafts the event from its pictures, unsaved (design.md §13.89).
  const album = creatives.find((event) => event.id === form.photoEventId);
  const aiDraft = useEventDraft({
    form,
    onForm: setForm,
    eventId: row?.id,
    album,
    access: { faces, drafting },
  });
  const [allPhotos, setAllPhotos] = useState(false);
  const goToPhoto = (key: string) => {
    // It is on the page only once its section and its list are open.
    flushSync(() => {
      setAllPhotos(true);
      setForm((current) => ({
        ...current,
        have: { ...current.have, photos: true },
      }));
    });
    const photo = document.getElementById(`photo-${key}`);
    photo?.scrollIntoView({ block: "start" });
    photo?.focus({ preventScroll: true });
  };
  // The first save of a new event opens its own page, and the draft would be lost.
  const waiting = !row && aiDraft.busy;
  const save = async (message: string) => {
    const settled = [draft.saving(), centre.saving(), aiDraft.saving()];
    const saved = await saveForm(message);
    if (saved) settled.forEach((done) => done());
    return saved;
  };

  const set = (change: Partial<CommunityForm>) =>
    setForm((current) => ({ ...current, ...change }));

  const message = form.isPublished
    ? "Saved and published."
    : "Saved. It's a draft, so it isn't on the site.";
  const onSave = async () => {
    if (!dirty || waiting) return;
    const saved = await save(message);
    if (!saved) return;
    if (row) router.refresh();
    else router.replace(`${HREF}/${saved.id}`);
  };
  const onPreview = async () => {
    const id = dirty || !row ? (await save(message))?.id : row.id;
    if (!id) return;
    // From a new event, "back" then goes to the list, not to an empty form.
    if (row) router.push(`${HREF}/${id}/preview`);
    else router.replace(`${HREF}/${id}/preview`);
  };

  const text = (
    name: EventText,
    label: string,
    max: number,
    more: {
      helper?: string;
      optional?: boolean;
      placeholder?: string;
      type?: "text" | "long";
    } = {},
  ) => (
    <Field
      type="text"
      name={name}
      label={label}
      max={max}
      {...more}
      value={form[name]}
      errors={errors}
      draft={name === "story" ? aiDraft.field(name, form.story) : undefined}
      onChange={(value: string) => {
        if (name === "title") {
          setForm((current) => withTitle(current, value, follow));
          return;
        }
        if (name === "badgeName") setFollow({ ...follow, badgeName: false });
        set({ [name]: value });
      }}
    />
  );
  const day = (name: "startDate" | "endDate", label: string) => (
    <Field
      type="date"
      name={name}
      label={label}
      optional={name === "endDate"}
      value={form[name]}
      errors={errors}
      onChange={(value: string) => set({ [name]: value })}
    />
  );

  const removing = removedBySaving(form);
  const storyLength = storyScreens(form.story).length;
  const note =
    uploads.total > 0
      ? `Uploading ${uploads.total} ${uploads.total === 1 ? "picture" : "pictures"}…`
      : dirty && removing
        ? `Saving removes ${removing}`
        : null;
  const underWay = aiDraft.busy && (
    <span>
      {waiting ? "Drafting. Save when it is done." : "Drafting…"}{" "}
      <button
        type="button"
        onClick={aiDraft.cancel}
        className="link-inline relative rounded-sm font-medium before:absolute before:-inset-x-2 before:-inset-y-3"
      >
        Cancel the draft
      </button>
    </span>
  );

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,45rem)_9rem] lg:gap-8 xl:grid-cols-[minmax(0,1fr)_12rem]">
      <div className={cn("lg:order-2 lg:mb-0", form.part ? "mb-14" : "mb-8")}>
        {/* The outline is for a white ribbon, on this page's white. */}
        <div className="mx-auto w-32 lg:sticky lg:top-0 lg:w-full [&:has([data-ribbon])]:drop-shadow-[0_0_1px_rgb(0_0_0/0.45)]">
          <EventBadge
            badge={formBadge(form, lang)}
            strap={40}
            seal={form.have.certificate && form.certificate?.shown === true}
          />
        </div>
      </div>

      {uploads.provider(
        <EditorFrame
          formRef={formRef}
          label={row ? "Edit event" : "New event"}
          onSave={onSave}
          error={formError}
        >
          <LanguageTabs lang={lang} onLang={setLang} translate={draft.button} />

          {/* Hidden, not removed: uploads that are running go on. */}
          <div hidden={lang === "fr"}>
            <Section>
              {creatives.length > 0 && (
                <CreativesPicker
                  events={creatives}
                  form={form}
                  onForm={setForm}
                  follow={follow}
                  errors={errors}
                />
              )}
              {text("title", "Event name", 120)}
              <Field
                type="slug"
                name="slug"
                label="Address"
                from="title"
                prefix="events/"
                helper={
                  row
                    ? "Changing the address breaks links to the old one."
                    : undefined
                }
                value={form.slug}
                errors={errors}
                onChange={(slug: string) => {
                  setFollow({ ...follow, slug: false });
                  set({ slug });
                }}
              />
              {text("badgeName", "Name on the badge", 28, {
                helper: "Short: it is set large.",
              })}
              {text("badgeNote", "Handwritten note", 30, {
                optional: true,
                helper:
                  "Goes on the badge where a picture would, until it has one.",
              })}
              <div className="grid gap-3">
                <p className="text-sm font-medium text-foreground">
                  How I took part
                </p>
                <div
                  role="group"
                  aria-label="How I took part"
                  className="flex flex-wrap gap-2"
                >
                  {[...COMMUNITY_PARTS, null].map((part) => (
                    <Chip
                      key={part ?? ""}
                      pressed={form.part === part}
                      onClick={() =>
                        setForm((current) => withPart(current, part))
                      }
                    >
                      {ribbonOf({ part }, "en")?.text ?? "No ribbon"}
                    </Chip>
                  ))}
                </div>
                <p className="text-sm text-muted">
                  Hangs as a ribbon under the badge.
                </p>
              </div>
              <div>
                {text("role", "What I did there", 40, {
                  optional: form.part !== null,
                })}
                <div
                  role="group"
                  aria-label="Suggested roles"
                  className="mt-3 flex flex-wrap gap-2"
                >
                  {ROLES.map((role) => (
                    <Chip
                      key={role}
                      pressed={form.role === role}
                      onClick={() => set({ role })}
                    >
                      {role}
                    </Chip>
                  ))}
                </div>
              </div>
              {form.undated ? (
                text("dateLabel", "Date to show", 30, {
                  placeholder: "2019 or 2020",
                })
              ) : (
                <div className="grid gap-6 sm:grid-cols-2">
                  {day("startDate", "First day")}
                  {day("endDate", "Last day")}
                </div>
              )}
              <Field
                type="switch"
                name="undated"
                label="I don't know the exact day"
                helper="Write the date in your own words instead."
                value={form.undated}
                errors={errors}
                onChange={(undated: boolean) => set({ undated })}
              />
              {text("place", "Place", 80, {
                optional: true,
                placeholder: "City, Country",
              })}
            </Section>

            <Section
              title="What do you have from this one?"
              helper="Turn on what there is. An event can start with nothing."
            >
              <ul className="grid gap-3 sm:grid-cols-2">
                {PARTS.map((part) => {
                  const [label, helper] = PART_NAMES[part];
                  return (
                    <li
                      key={part}
                      className="flex items-center justify-between gap-4 rounded-lg bg-surface p-4"
                    >
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          {label}
                        </p>
                        <p className="mt-0.5 text-sm text-muted">{helper}</p>
                      </div>
                      <Switch
                        checked={form.have[part]}
                        label={label}
                        onChange={(on) =>
                          setForm((current) => ({
                            ...current,
                            have: { ...current.have, [part]: on },
                          }))
                        }
                      />
                    </li>
                  );
                })}
              </ul>
            </Section>

            {faces && (
              <DraftPanel
                draft={aiDraft}
                form={form}
                album={album}
                onPicture={goToPhoto}
              />
            )}

            <div hidden={!form.have.photos}>
              <Section
                title="Photos"
                helper="In the order the event page shows them. The first is also on the badge, unless the badge has its own picture."
                error={errors.screens}
              >
                <PhotosField
                  screens={form.screens}
                  onScreens={onScreens}
                  errors={errors}
                  all={allPhotos}
                  onAll={setAllPhotos}
                  centre={faces && centre.button}
                  centred={centre.centred}
                  onPlaced={centre.placed}
                  draft={aiDraft}
                />
              </Section>
            </div>

            <div hidden={!form.have.video}>
              <Section title="Video">
                <Field
                  type="url"
                  name="videoUrl"
                  label="Link"
                  helper="YouTube or Vimeo."
                  value={form.videoUrl}
                  errors={errors}
                  onChange={(videoUrl: string) => set({ videoUrl })}
                />
                {text("videoLine", "Line under it", 140, { optional: true })}
                <div className="grid gap-2">
                  <p className="text-sm font-medium text-foreground">
                    Picture before it plays{" "}
                    <span className="font-normal text-muted">(optional)</span>
                  </p>
                  <OnePicture
                    picture={form.videoPoster}
                    onPicture={(videoPoster) => set({ videoPoster })}
                    label="picture before the video plays"
                  />
                </div>
              </Section>
            </div>

            <div hidden={!form.have.story}>
              <Section title="Story">
                {text("story", "Your story", 3000, {
                  type: "long",
                  helper: `${
                    storyLength === 0
                      ? ""
                      : `${storyLength} ${storyLength === 1 ? "screen" : "screens"} so far. `
                  }An empty line starts a new screen. Words between *stars* are circled.`,
                })}
              </Section>
            </div>

            <div hidden={!form.have.people}>
              <Section
                title="People I met"
                helper="Up to 12. Ask them first: nobody is shown until you say they agreed."
                error={errors.people}
              >
                <PeopleField
                  people={form.people}
                  onPeople={(change) =>
                    setForm((current) => ({
                      ...current,
                      people: change(current.people),
                    }))
                  }
                  errors={errors}
                />
              </Section>
            </div>

            <div hidden={!form.have.certificate}>
              <Section
                title="Certificate"
                helper="A picture or a PDF. Your badge gets a seal, and the event a screen to read it on."
                error={errors.certificate}
              >
                <CertificateField
                  certificate={form.certificate}
                  onCertificate={(change) =>
                    setForm((current) => ({
                      ...current,
                      certificate: change(current.certificate),
                    }))
                  }
                  errors={errors}
                />
              </Section>
            </div>

            <Section
              title="Badge"
              error={errors.badgeStyle ?? errors.badgeImage}
            >
              <fieldset className="min-w-0">
                <legend className="mb-3 text-sm font-medium text-foreground">
                  Colours
                </legend>
                <div className="grid w-fit grid-cols-5 gap-3 sm:grid-cols-9">
                  {BADGE_SETS.map((_, index) => {
                    const style = index + 1;
                    return (
                      <label
                        key={style}
                        className={cn(
                          "relative block w-12 cursor-pointer rounded-md p-1 has-focus-visible:outline-2 has-focus-visible:outline-ring",
                          form.badgeStyle === style && "ring-2 ring-primary",
                        )}
                      >
                        <input
                          type="radio"
                          name="badgeStyle"
                          aria-label={SET_NAMES[index]}
                          checked={form.badgeStyle === style}
                          onChange={() => set({ badgeStyle: style })}
                          className="absolute inset-0 cursor-pointer opacity-0"
                        />
                        <EventBadge
                          mini
                          badge={{
                            name: "",
                            date: "",
                            style,
                            picture: null,
                            note: null,
                            ribbon: null,
                          }}
                        />
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              <div className="grid gap-2">
                <p className="text-sm font-medium text-foreground">
                  Its own picture{" "}
                  <span className="font-normal text-muted">(optional)</span>{" "}
                  {form.badgeImage &&
                    aiDraft.placed("badge", form.badgeImage) && <AiDraftMark />}
                </p>
                <OnePicture
                  picture={form.badgeImage}
                  onPicture={(size) =>
                    set({
                      badgeImage: size && { ...size, focusX: 0.5, focusY: 0.5 },
                    })
                  }
                  label="picture on the badge"
                >
                  {form.badgeImage && (
                    <FocusControl
                      picture={form.badgeImage}
                      name="the badge picture"
                      crops={false}
                      onPoint={({ x, y }) =>
                        setForm((current) => ({
                          ...current,
                          badgeImage: current.badgeImage && {
                            ...current.badgeImage,
                            focusX: x,
                            focusY: y,
                          },
                        }))
                      }
                    />
                  )}
                </OnePicture>
              </div>
            </Section>
          </div>

          {lang === "fr" && (
            <EventFrench
              draft={draft}
              form={form}
              onForm={setForm}
              errors={errors}
            />
          )}

          <Section title="On the site" error={errors.isPublished}>
            <Field
              type="switch"
              name="isPublished"
              label="Published"
              helper="Off keeps it off the site without deleting it."
              value={form.isPublished}
              errors={{}}
              onChange={(isPublished: boolean) => set({ isPublished })}
            />
          </Section>

          <SaveBar
            dirty={dirty}
            saving={saving}
            savedRecently={savedRecently}
            onCancel={cancel}
            note={underWay || note}
            blocked={uploads.total > 0 || waiting}
            idle={
              row?.isPublished === true && (
                <a
                  href={siteUrl(
                    "community",
                    localizedPath(eventPath(String(row.slug)), lang),
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link-inline inline-flex min-h-11 items-center gap-1 rounded-sm text-sm font-medium"
                >
                  See it on the site
                  <ArrowUpRight aria-hidden="true" className="size-4" />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              )
            }
          >
            <Button
              variant="secondary"
              magnetic={false}
              disabled={saving || uploads.total > 0 || waiting}
              onClick={onPreview}
            >
              Preview
            </Button>
          </SaveBar>
        </EditorFrame>,
      )}
    </div>
  );
}
