"use client";

import { Check } from "lucide-react";
import { useId, useState } from "react";
import { FormField, fieldControl } from "@/components/shared/FormField";
import { Button } from "@/components/shared/Button";
import {
  fromCreatives,
  withPictures,
  type CommunityForm,
  type CreativesEvent,
} from "@/lib/admin/communityForm";
import { COMMUNITY_LIMITS } from "@/lib/admin/schemas";
import { thumbnailUrl } from "@/lib/cloudinary";
import { cn } from "@/lib/cn";
import { AddButton } from "../blog/formParts";
import type { Problems } from "./editorParts";

// "Start from a Creatives event" (design.md §14.31): it fills what is empty and brings
// the ticked pictures. They are the same files: nothing is uploaded again.

export function CreativesPicker({
  events,
  form,
  onForm,
  follow,
  errors,
}: {
  events: CreativesEvent[];
  form: CommunityForm;
  onForm: (change: (form: CommunityForm) => CommunityForm) => void;
  /** Whether the address and the badge name still follow the title. */
  follow: { slug: boolean; badgeName: boolean };
  errors: Problems;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [ticked, setTicked] = useState<string[]>([]);
  const [said, setSaid] = useState("");
  const linked = events.find((event) => event.id === form.photoEventId);
  const here = new Set(form.screens.map((screen) => screen.url));
  const left = linked?.pictures.filter(({ url }) => !here.has(url)) ?? [];
  const room = COMMUNITY_LIMITS.screens - form.screens.length;
  const most = Math.min(room, left.length);

  const choose = (value: string) => {
    setTicked([]);
    setSaid("");
    const event = events.find((item) => String(item.id) === value);
    setOpen(Boolean(event));
    onForm((current) =>
      event
        ? fromCreatives(current, event, follow)
        : { ...current, photoEventId: null },
    );
  };

  const toggle = (url: string) =>
    setTicked((all) =>
      all.includes(url)
        ? all.filter((item) => item !== url)
        : all.length < room
          ? [...all, url]
          : all,
    );

  const bring = () => {
    // In the event's order, not the order they were ticked in.
    const pictures = left.filter(({ url }) => ticked.includes(url));
    onForm((current) => withPictures(current, pictures));
    setSaid(
      `${pictures.length} ${pictures.length === 1 ? "photo" : "photos"} added.`,
    );
    setTicked([]);
    setOpen(false);
  };

  return (
    <div className="grid gap-4 rounded-lg bg-surface p-4">
      <FormField
        id={id}
        label="Start from a Creatives event"
        optional
        error={errors.photoEventId}
        helper={
          linked && !linked.isPublished
            ? "A draft in Creatives: its album is linked here once it is published there."
            : "Fills what is empty here and brings its photos. Nothing is uploaded again."
        }
      >
        <select
          id={id}
          value={form.photoEventId ?? ""}
          aria-invalid={errors.photoEventId ? true : undefined}
          aria-describedby={errors.photoEventId ? `${id}-error` : `${id}-help`}
          onChange={(event) => choose(event.target.value)}
          className={cn(
            fieldControl,
            "h-12 px-4 [--field-fill:var(--surface-raised)]",
          )}
        >
          <option value="">None</option>
          {events.map((event) => (
            <option key={event.id} value={event.id}>
              {event.title}
              {event.isPublished ? "" : " (draft)"}
            </option>
          ))}
        </select>
      </FormField>

      {linked && !open && left.length > 0 && room > 0 && (
        <AddButton onClick={() => setOpen(true)}>Choose photos</AddButton>
      )}

      {linked && open && (
        <fieldset className="min-w-0">
          <legend className="sr-only">Photos of {linked.title}</legend>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted" aria-live="polite">
              {left.length === 0
                ? "All its photos are here already."
                : `${ticked.length} chosen, room for ${room}`}
            </p>
            {most > 0 && (
              <Button
                variant="ghost"
                size="sm"
                magnetic={false}
                onClick={() =>
                  setTicked(
                    ticked.length === most
                      ? []
                      : left.slice(0, most).map(({ url }) => url),
                  )
                }
              >
                {ticked.length === most
                  ? "Clear"
                  : most === left.length
                    ? "Select all"
                    : `Select the first ${most}`}
              </Button>
            )}
          </div>
          <ul className="grid max-h-[26rem] grid-cols-3 gap-2 overflow-y-auto p-1 sm:grid-cols-5">
            {linked.pictures.map((picture, index) => {
              const already = here.has(picture.url);
              const on = ticked.includes(picture.url);
              return (
                <li key={picture.url}>
                  <label
                    className={cn(
                      "relative block aspect-square overflow-hidden rounded-sm bg-surface-raised has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring",
                      already || (!on && ticked.length >= room)
                        ? "opacity-45"
                        : "cursor-pointer",
                      on && "ring-3 ring-primary",
                    )}
                  >
                    <input
                      type="checkbox"
                      className="absolute inset-0 opacity-0"
                      checked={on || already}
                      disabled={already || (!on && ticked.length >= room)}
                      onChange={() => toggle(picture.url)}
                      aria-label={`${picture.alt || `Photo ${index + 1}`}${already ? ", already here" : ""}`}
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary thumbnail */}
                    <img
                      src={thumbnailUrl(picture.url, 240)}
                      alt=""
                      loading="lazy"
                      className="size-full object-cover"
                    />
                    {(on || already) && (
                      <span className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground">
                        <Check className="size-4" aria-hidden="true" />
                      </span>
                    )}
                  </label>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button
              magnetic={false}
              disabled={ticked.length === 0}
              onClick={bring}
            >
              {ticked.length === 0
                ? "Add photos"
                : `Add ${ticked.length} ${ticked.length === 1 ? "photo" : "photos"}`}
            </Button>
            <Button
              variant="ghost"
              magnetic={false}
              onClick={() => setOpen(false)}
            >
              Not now
            </Button>
          </div>
        </fieldset>
      )}
      <p role="status" className={said ? "text-sm text-muted" : "sr-only"}>
        {said}
      </p>
    </div>
  );
}
