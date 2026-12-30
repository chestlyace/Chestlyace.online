"use client";

import { Image as ImageIcon } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { Button } from "@/components/shared/Button";
import { cn } from "@/lib/cn";
import {
  CARD_TEMPLATES,
  CARD_TEMPLATE_NAMES,
  type CardTemplate,
} from "@/lib/covers/templates";

/** What the preview is drawn from: the form's current values (lib/covers/preview.ts). */
export type CardPreviewInput = {
  kind: "post" | "project";
  id?: number;
  title: string;
  slug: string;
  tags: string[];
  date?: string;
  readingMinutes?: number;
  category?: string;
};

const DEBOUNCE_MS = 500;

// The Card template control (design.md §13.73, D95): Field · Pills · Light as a radio
// group, and the Share card drawn beneath it at half size from the form's unsaved
// values, 500ms after the last change. A post can take the card as its cover (D106).
export function CardTemplateField({
  value,
  onChange,
  preview,
  cover,
}: {
  value: CardTemplate;
  onChange: (value: CardTemplate) => void;
  preview: CardPreviewInput;
  /** Whether the card is the entry's cover, where it can be one. */
  cover?: { used: boolean; onChange: (used: boolean) => void };
}) {
  const id = useId();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const [image, setImage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  // The last preview's address, let go when the field goes.
  const latest = useRef<string | null>(null);
  const body = JSON.stringify({ ...preview, template: value });

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/admin/share-card/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(String(response.status));
        const url = URL.createObjectURL(await response.blob());
        latest.current = url;
        setFailed(false);
        setImage((old) => {
          if (old) URL.revokeObjectURL(old);
          return url;
        });
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [body]);

  useEffect(
    () => () => {
      if (latest.current) URL.revokeObjectURL(latest.current);
    },
    [],
  );

  // Arrow keys move the choice, as in any radio group.
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const step =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (!step) return;
    event.preventDefault();
    const index = CARD_TEMPLATES.indexOf(value);
    const next =
      CARD_TEMPLATES[
        (index + step + CARD_TEMPLATES.length) % CARD_TEMPLATES.length
      ];
    onChange(next);
    buttons.current[CARD_TEMPLATES.indexOf(next)]?.focus();
  }

  return (
    <div className="grid gap-3">
      <p id={`${id}-label`} className="text-sm font-medium text-foreground">
        Card template
      </p>
      <div
        role="radiogroup"
        aria-labelledby={`${id}-label`}
        onKeyDown={onKeyDown}
        className="inline-flex w-fit rounded-full bg-surface p-1"
      >
        {CARD_TEMPLATES.map((template, index) => (
          <button
            key={template}
            ref={(node) => {
              buttons.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={value === template}
            tabIndex={value === template ? 0 : -1}
            onClick={() => onChange(template)}
            className={cn(
              "h-9 rounded-full px-4 text-sm font-medium transition-colors duration-150",
              value === template
                ? "bg-surface-raised text-foreground shadow-sm"
                : "text-muted [@media(hover:hover)]:hover:text-foreground",
            )}
          >
            {CARD_TEMPLATE_NAMES[template]}
          </button>
        ))}
      </div>
      <p className="text-sm text-muted">
        {cover?.used
          ? "The picture shown when the link is shared, and the post's cover."
          : "The picture shown when the link is shared."}
      </p>
      <div className="aspect-[1200/630] w-full max-w-[600px] overflow-hidden rounded-md bg-surface shadow-[inset_0_0_0_1px_var(--border)]">
        {image ? (
          // A blob from the preview route: next/image can't load it.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={image}
            src={image}
            alt=""
            width={600}
            height={315}
            className="block size-full motion-safe:animate-[hero-fade-in_200ms_ease-out]"
          />
        ) : null}
      </div>
      {failed && (
        <p role="status" className="text-sm text-danger">
          Couldn&apos;t draw the preview. It will try again on the next change.
        </p>
      )}
      {cover && (
        <div>
          <Button
            variant={cover.used ? "ghost" : "secondary"}
            size="sm"
            magnetic={false}
            onClick={() => cover.onChange(!cover.used)}
          >
            {!cover.used && <ImageIcon aria-hidden="true" />}
            {cover.used ? "Stop using as cover" : "Use as cover"}
          </Button>
        </div>
      )}
    </div>
  );
}
