"use client";

import { Check } from "lucide-react";
import { useId, useState } from "react";
import { FormField, fieldControl } from "@/components/shared/FormField";
import { thumbnailUrl } from "@/lib/cloudinary";
import { cn } from "@/lib/cn";

export type PhotoGroup = {
  id: number;
  title: string;
  photos: { url: string; alt: string }[];
};

// The photo behind an answer (design.md §14.34): one of the owner's own from Creatives, by
// event, or none. Nothing is uploaded again.
export function PhotoPicker({
  groups,
  value,
  onChange,
}: {
  groups: PhotoGroup[];
  value: string | null;
  onChange: (url: string | null) => void;
}) {
  const id = useId();
  const [from, setFrom] = useState(
    () =>
      groups.find(({ photos }) => photos.some(({ url }) => url === value)) ??
      groups[0],
  );
  const cell =
    "relative block aspect-square w-full overflow-hidden rounded-md bg-tile outline-offset-2";

  return (
    <div className="grid gap-3">
      <FormField
        id={id}
        label="Your photo behind it"
        helper={
          groups.length
            ? "From your published photography on Creatives."
            : "Photos you publish on Creatives show up here."
        }
      >
        <select
          id={id}
          value={from?.id ?? ""}
          disabled={groups.length === 0}
          onChange={(event) =>
            setFrom(
              groups.find(({ id }) => String(id) === event.target.value) ??
                groups[0],
            )
          }
          className={cn(fieldControl, "h-12 px-4")}
        >
          {groups.map((group) => (
            <option key={group.id} value={group.id}>
              {group.title}
            </option>
          ))}
        </select>
      </FormField>
      <div
        role="group"
        aria-label="Photos"
        className="-m-1 grid max-h-80 grid-cols-4 gap-2 overflow-y-auto p-1 sm:grid-cols-5"
      >
        <button
          type="button"
          aria-pressed={value === null}
          onClick={() => onChange(null)}
          className={cn(
            cell,
            "text-sm font-medium text-muted",
            value === null && "ring-3 ring-primary",
          )}
        >
          No photo
        </button>
        {from?.photos.map(({ url, alt }, i) => (
          <button
            key={url}
            type="button"
            aria-pressed={value === url}
            aria-label={alt || `Photo ${i + 1} of ${from.title}`}
            onClick={() => onChange(url)}
            className={cn(cell, value === url && "ring-3 ring-primary")}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={thumbnailUrl(url, 160)}
              alt=""
              loading="lazy"
              className="size-full object-cover"
            />
            {value === url && (
              <span className="absolute right-1 bottom-1 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
                <Check className="size-3.5" aria-hidden="true" />
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
