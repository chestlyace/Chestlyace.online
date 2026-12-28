"use client";

import { ArrowDown, ArrowUp, GripVertical, Trash2 } from "lucide-react";
import { Reorder, useDragControls } from "motion/react";
import { useState, type ReactNode } from "react";
import { IconButton } from "@/components/shared/IconButton";
import { newScreen, type ScreenForm } from "@/lib/admin/communityForm";
import { COMMUNITY_LIMITS } from "@/lib/admin/schemas";
import { cn } from "@/lib/cn";
import { Chip } from "../Chip";
import { AiDraftMark } from "../TranslateButton";
import { AddButton, moved, replaced } from "../blog/formParts";
import { Dropzone } from "../BulkUpload";
import { FocusControl, WallFaces } from "./FocusControl";
import { Field, type Problems } from "./editorParts";
import type { useEventDraft } from "./DraftWithAi";
import { useCommunityUploads } from "./uploads";

// An event's photos (design.md §14.31): upload several, say where the camera looks in
// each and what goes with it, and put them in order. Three are open, the rest behind
// "Show all".

const OPEN = 3;
const MAX = COMMUNITY_LIMITS.screens;

type PhotoDraft = Pick<
  ReturnType<typeof useEventDraft>,
  "field" | "placed" | "again" | "goodForWall"
>;
type Change = (change: (screens: ScreenForm[]) => ScreenForm[]) => void;

export function PhotosField({
  screens,
  onScreens,
  errors,
  all,
  onAll: setAll,
  centre,
  centred,
  onPlaced,
  draft,
}: {
  screens: ScreenForm[];
  onScreens: Change;
  errors: Problems;
  /** Whether those behind "Show all" are open. */
  all: boolean;
  onAll: (all: boolean) => void;
  /** "Centre on faces" (design.md §13.89); none while finding faces is off. */
  centre?: ReactNode;
  /** The photos it placed and nobody has changed or saved since. */
  centred: ReadonlySet<string>;
  /** The owner placed this one. */
  onPlaced: (key: string) => void;
  /** What "Draft with AI" wrote, and "Draft again" (§13.89). */
  draft: PhotoDraft;
}) {
  const [skipped, setSkipped] = useState(0);
  const [said, setSaid] = useState("");
  const uploads = useCommunityUploads((size) =>
    onScreens((list) =>
      list.length < MAX ? [...list, newScreen(size)] : list,
    ),
  );
  const waiting = uploads.jobs.filter((job) => !job.error).length;
  const room = Math.max(0, MAX - screens.length - waiting);

  // A problem in a photo that is behind "Show all" opens them.
  const hidden = Object.keys(errors).some((key) => {
    const [field, index] = key.split(".");
    return field === "screens" && Number(index) >= OPEN;
  });
  const showAll = all || hidden;
  const shown = showAll ? screens : screens.slice(0, OPEN);

  const move = (from: number, to: number) => {
    // Moved past the last open one: open them, so it doesn't vanish.
    if (to >= OPEN) setAll(true);
    onScreens((list) => moved(list, from, to));
    setSaid(`Photo moved to position ${to + 1} of ${screens.length}`);
  };

  return (
    <div className="grid gap-4">
      {screens.length > 0 && centre}
      {screens.length > 0 && (
        <Reorder.Group
          as="ul"
          axis="y"
          values={shown.map((screen) => screen.key)}
          onReorder={(keys: string[]) =>
            onScreens((list) => [
              ...keys.flatMap((key) => list.filter((s) => s.key === key)),
              ...list.filter((s) => !keys.includes(s.key)),
            ])
          }
          className="grid gap-4"
        >
          {shown.map((screen, index) => (
            <Photo
              key={screen.key}
              screen={screen}
              index={index}
              total={screens.length}
              errors={errors}
              centred={centred.has(screen.key)}
              onPlaced={() => onPlaced(screen.key)}
              draft={draft}
              onChange={(next) =>
                onScreens((list) =>
                  replaced(
                    list,
                    list.findIndex((s) => s.key === screen.key),
                    next,
                  ),
                )
              }
              onMove={(to) => move(index, to)}
              onRemove={() => {
                onScreens((list) => list.filter((s) => s.key !== screen.key));
                setSaid(`Photo ${index + 1} removed`);
              }}
            />
          ))}
        </Reorder.Group>
      )}
      {screens.length > OPEN && !hidden && (
        <AddButton icon={<></>} onClick={() => setAll(!all)}>
          {all ? "Show the first 3" : `Show all ${screens.length} photos`}
        </AddButton>
      )}
      {room > 0 || uploads.jobs.length > 0 ? (
        <Dropzone
          use="community"
          multiple
          label="Upload photos of the event"
          onFiles={(files) => {
            setSkipped(Math.max(0, files.length - room));
            uploads.add(files.slice(0, room));
          }}
          jobs={uploads.jobs}
          onDismiss={uploads.dismiss}
        />
      ) : (
        <p className="text-sm text-muted">That is the most ({MAX}).</p>
      )}
      {skipped > 0 && (
        <p role="status" className="text-sm text-muted">
          Only {MAX} photos fit; {skipped} not added.
        </p>
      )}
      <p role="status" className="sr-only">
        {said}
      </p>
    </div>
  );
}

const WALL = [
  ["", "Off"],
  ["close", "Close"],
  ["wide", "Wide"],
  ["faces", "Faces"],
] as const;

function Photo({
  screen,
  index,
  total,
  errors,
  centred,
  onPlaced,
  draft,
  onChange,
  onMove,
  onRemove,
}: {
  screen: ScreenForm;
  index: number;
  total: number;
  errors: Problems;
  centred: boolean;
  onPlaced: () => void;
  draft: PhotoDraft;
  onChange: (screen: ScreenForm) => void;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const controls = useDragControls();
  // The owner's own point is no draft.
  const place = (change: Partial<ScreenForm>) => {
    onPlaced();
    onChange({ ...screen, ...change });
  };
  const name = `photo ${index + 1}`;
  const at = (field: string) => `screens.${index}.${field}`;
  const text = (
    field: "alt" | "tag" | "heading" | "quoteSource" | "line" | "quote",
    label: string,
    max: number,
    more: { helper?: string; optional?: boolean; placeholder?: string } = {},
  ) => (
    <Field
      type={max > 200 ? "long" : "text"}
      name={at(field)}
      label={label}
      max={max}
      {...more}
      value={screen[field]}
      errors={errors}
      draft={draft.field(`${screen.key}.${field}`, screen[field])}
      onChange={(value: string) => onChange({ ...screen, [field]: value })}
    />
  );
  // Whatever is wrong with the file itself has no field of its own.
  const other = [
    "url",
    "width",
    "height",
    "focusX",
    "focusY",
    "focusSize",
    "viewX",
    "viewY",
    "wall",
    "wallFaces",
  ]
    .map((field) => errors[at(field)])
    .find(Boolean);

  return (
    <Reorder.Item
      as="li"
      value={screen.key}
      dragListener={false}
      dragControls={controls}
      whileDrag={{ zIndex: 2, boxShadow: "var(--shadow-float-lifted)" }}
      id={`photo-${screen.key}`}
      tabIndex={-1}
      className="relative scroll-mt-20 rounded-lg bg-surface-raised p-3 shadow-[inset_0_0_0_1px_var(--border)] sm:p-4 [&_textarea]:min-h-24"
    >
      <div className="mb-3 flex items-center gap-1">
        {/* The buttons beside it do the same from the keyboard. */}
        <span
          aria-hidden="true"
          onPointerDown={(event) => controls.start(event)}
          className="-ml-2 grid size-11 shrink-0 cursor-grab touch-none place-items-center text-muted active:cursor-grabbing"
        >
          <GripVertical className="size-5" />
        </span>
        <p className="type-label mr-auto text-muted">
          Photo {index + 1} of {total}
        </p>
        <IconButton
          label={`Move ${name} up`}
          iconKey="up"
          disabled={index === 0}
          onClick={() => onMove(index - 1)}
        >
          <ArrowUp className="size-[1.125rem]" />
        </IconButton>
        <IconButton
          label={`Move ${name} down`}
          iconKey="down"
          disabled={index === total - 1}
          onClick={() => onMove(index + 1)}
        >
          <ArrowDown className="size-[1.125rem]" />
        </IconButton>
        <IconButton
          label={`Remove ${name}`}
          iconKey="remove"
          onClick={onRemove}
          className="hover:text-danger focus-visible:text-danger"
        >
          <Trash2 className="size-[1.125rem]" />
        </IconButton>
      </div>
      <div className="grid gap-5 [&>*]:min-w-0">
        {other && (
          <p
            role="alert"
            data-problem=""
            tabIndex={-1}
            className="text-sm text-danger outline-none"
          >
            {other}
          </p>
        )}
        <FocusControl
          picture={screen}
          name={name}
          mark={
            (centred || draft.placed(screen.key, screen)) && <AiDraftMark />
          }
          onPoint={({ x, y }) => place({ focusX: x, focusY: y })}
          onSize={(focusSize) => place({ focusSize })}
          onReset={() =>
            place({
              focusX: 0.5,
              focusY: 0.5,
              focusSize: undefined,
              viewX: undefined,
              viewY: undefined,
            })
          }
        />
        {draft.again(screen, name)}
        {text("alt", "Description", 200, {
          helper:
            "What it shows, for people who can't see it. Needed to publish.",
        })}
        <div className="grid gap-5 sm:grid-cols-2 [&>*]:min-w-0">
          {text("tag", "Tag", 40, { optional: true, placeholder: "On stage" })}
          {text("heading", "Heading", 80, { optional: true })}
        </div>
        {text("line", "Line", 240, { optional: true })}
        <Field
          type="switch"
          name={at("isQuote")}
          label="Show as a quote"
          helper="Someone's words over the photo."
          value={screen.isQuote}
          errors={errors}
          onChange={(isQuote: boolean) => onChange({ ...screen, isQuote })}
        />
        {screen.isQuote && (
          <>
            {text("quote", "Quote", 240)}
            {text("quoteSource", "Who said it", 80, { optional: true })}
          </>
        )}
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-foreground">
            Show on the wall{" "}
            {screen.wall === "" && draft.goodForWall(screen.key) && (
              <Chip tone="off">Good for the wall</Chip>
            )}
          </legend>
          <div className="inline-flex rounded-full bg-surface p-1">
            {WALL.map(([value, label]) => (
              <label
                key={value}
                className={cn(
                  "relative grid h-10 cursor-pointer place-items-center rounded-full px-5 text-sm font-medium transition-colors duration-150 has-focus-visible:outline-2 has-focus-visible:outline-ring",
                  screen.wall === value
                    ? "bg-primary text-primary-foreground"
                    : "text-muted hover:text-foreground",
                )}
              >
                <input
                  type="radio"
                  name={`wall-${screen.key}`}
                  checked={screen.wall === value}
                  onChange={() => onChange({ ...screen, wall: value })}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
                {label}
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-sm text-muted">
            The faces on the home page: close for one or two people, wide for a
            group, or tap up to three faces.
          </p>
          {screen.wall === "faces" && (
            <div className="mt-3">
              <WallFaces
                picture={screen}
                faces={screen.wallFaces}
                onFaces={(wallFaces) => onChange({ ...screen, wallFaces })}
                name={name}
              />
            </div>
          )}
        </fieldset>
      </div>
    </Reorder.Item>
  );
}
