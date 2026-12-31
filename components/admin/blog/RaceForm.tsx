"use client";

import { type Race, type RacePhoto, type RaceSizes } from "@/lib/blog/blocks";
import { NumberInput } from "./CalculatorForm";
import {
  AddButton,
  Card,
  TextArea,
  TextInput,
  moved,
  replaced,
} from "./formParts";

// The gallery race's form (design.md §13.94): how many photos the gallery has, the
// ones on the screen and what each version of them weighs. The sizes are measured by the
// author and typed here.

const SIZE_LABELS: [keyof RaceSizes, string][] = [
  ["stored", "Stored, KB"],
  ["cut", "Cut to the screen, KB"],
  ["format", "Newest format, KB"],
  ["both", "Cut and newest, KB"],
];
const NO_SIZES: RaceSizes = { stored: 0, cut: 0, format: 0, both: 0 };

function Sizes({
  value,
  onChange,
}: {
  value: RaceSizes;
  onChange: (next: RaceSizes) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {SIZE_LABELS.map(([key, label]) => (
        <NumberInput
          key={key}
          label={label}
          value={value[key]}
          onChange={(next) => onChange({ ...value, [key]: next ?? 0 })}
        />
      ))}
    </div>
  );
}

export function RaceForm({
  data,
  onChange,
}: {
  data: Race;
  onChange: (next: Race) => void;
}) {
  const setPhotos = (photos: RacePhoto[]) => onChange({ ...data, photos });
  const setPhoto = (index: number, change: Partial<RacePhoto>) =>
    setPhotos(
      replaced(data.photos, index, { ...data.photos[index], ...change }),
    );

  return (
    <div className="grid gap-6">
      <TextInput
        label="Title"
        optional
        value={data.title ?? ""}
        onChange={(title) => onChange({ ...data, title: title || null })}
      />
      <NumberInput
        label="Photos in the whole gallery"
        value={data.total}
        onChange={(total) => onChange({ ...data, total: total ?? 0 })}
      />
      <fieldset className="min-w-0">
        <legend className="type-label mb-3 text-muted">
          What a photo below the screen weighs
        </legend>
        <Sizes
          value={data.rest}
          onChange={(rest) => onChange({ ...data, rest })}
        />
      </fieldset>
      <ol aria-label="Photos on the screen" className="grid gap-4">
        {data.photos.map((photo, index) => (
          <Card
            key={index}
            label={`Photo ${index + 1}`}
            index={index}
            total={data.photos.length}
            onMove={(to) => setPhotos(moved(data.photos, index, to))}
            onRemove={() =>
              setPhotos(data.photos.filter((_, i) => i !== index))
            }
            canRemove={data.photos.length > 1}
          >
            <TextInput
              label="Address"
              placeholder="https://res.cloudinary.com/…"
              value={photo.url}
              onChange={(url) => setPhoto(index, { url: url.trim() })}
            />
            <TextInput
              label="What it shows"
              value={photo.alt}
              onChange={(alt) => setPhoto(index, { alt })}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberInput
                label="Width in pixels"
                value={photo.width}
                onChange={(width) => setPhoto(index, { width: width ?? 0 })}
              />
              <NumberInput
                label="Height in pixels"
                value={photo.height}
                onChange={(height) => setPhoto(index, { height: height ?? 0 })}
              />
            </div>
            <Sizes
              value={photo.sizes}
              onChange={(sizes) => setPhoto(index, { sizes })}
            />
          </Card>
        ))}
      </ol>
      <AddButton
        onClick={() =>
          setPhotos([
            ...data.photos,
            { alt: "", url: "", width: 0, height: 0, sizes: NO_SIZES },
          ])
        }
      >
        Add a photo
      </AddButton>
      <TextArea
        label="Note"
        optional
        rows={2}
        helper="How and when you measured the sizes."
        value={data.note ?? ""}
        onChange={(note) => onChange({ ...data, note: note || null })}
      />
    </div>
  );
}
