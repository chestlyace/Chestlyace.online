"use client";

import { Languages } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { BrandLoader } from "@/components/shared/BrandLoader";
import { Button } from "@/components/shared/Button";
import { IconButton } from "@/components/shared/IconButton";
import { SkeletonBlock } from "@/components/shared/Skeleton";
import { cn } from "@/lib/cn";
import {
  TRANSLATE_TEXT,
  filledCount,
  problemText,
  requestTranslation,
  type TranslateBody,
  type TranslateProblem,
} from "@/lib/translate/client";
import type { Translated } from "@/lib/translate/request";
import { Chip } from "./Chip";

// Translate with AI (design.md §13.75, docs/i18n.md §14, D97): the Translate from
// English button of an editor's Français side, a field's Translate again, and the
// "AI draft" mark. The editor owns its fields: these pieces ask for the French and
// say what happened; the editor puts the answer in its form, and saving stays the
// owner's.

type Access =
  | { state: "unknown" }
  | { state: "off" }
  | { state: "ready"; limit: number; left: number };

export type TranslateRun =
  | { state: "idle" }
  /** `again` names the one field whose Translate again was pressed. */
  | { state: "working"; fields: readonly string[]; again: string | null }
  | { state: "done"; count: number }
  | {
      state: "error";
      problem: TranslateProblem;
      limit: number;
      again: string | null;
    };

export type Translator = {
  access: Access;
  run: TranslateRun;
  announce: string;
  /**
   * Asks for the French of `fields`. Resolves with the answer, or null when nothing
   * is to be filled (it failed, or the owner cancelled). One press at a time.
   */
  start: (
    body: TranslateBody,
    fields: readonly string[],
    again?: string,
  ) => Promise<Translated | null>;
  cancel: () => void;
  /** Takes the result or error line away (the form was saved, or Undo was pressed). */
  reset: () => void;
};

const readAccess = (body: unknown): Access | null => {
  const data = (body ?? {}) as {
    configured?: boolean;
    limit?: number;
    left?: number;
  };
  if (data.configured === undefined) return null;
  return data.configured
    ? { state: "ready", limit: data.limit ?? 0, left: data.left ?? 0 }
    : { state: "off" };
};

/** One editor's translation state. It lives in the editor, so a press survives its tabs. */
export function useTranslator(): Translator {
  const [access, setAccess] = useState<Access>({ state: "unknown" });
  const [run, setRun] = useState<TranslateRun>({ state: "idle" });
  const [announce, setAnnounce] = useState("");
  const working = useRef<AbortController | null>(null);
  const live = useRef(true);

  // Whether it is set up, and what is left of the day's limit.
  const refresh = useCallback(() => {
    fetch("/api/admin/translate")
      .then((response) => (response.ok ? response.json() : null))
      .then((body: unknown) => {
        const next = readAccess(body);
        if (live.current && next) setAccess(next);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    live.current = true;
    refresh();
    return () => {
      // Leaving the editor stops a translation that is still being written.
      live.current = false;
      working.current?.abort();
    };
  }, [refresh]);

  const start = useCallback<Translator["start"]>(
    async (body, fields, again) => {
      if (working.current) return null;
      const controller = new AbortController();
      working.current = controller;
      setRun({ state: "working", fields, again: again ?? null });
      setAnnounce(TRANSLATE_TEXT.announceStart);

      const outcome = await requestTranslation(body, controller.signal);
      working.current = null;
      if (!live.current) return null;
      // Every press that reached the model counts toward the limit, failed or not.
      refresh();

      if (outcome.ok) {
        const count = filledCount(outcome.answer);
        setRun({ state: "done", count });
        setAnnounce(TRANSLATE_TEXT.announceDone(count));
        return outcome.answer;
      }
      if (outcome.problem === "cancelled") {
        setRun({ state: "idle" });
        setAnnounce("");
        return null;
      }
      const limit = "limit" in outcome ? (outcome.limit ?? 0) : 0;
      if (outcome.problem === "not-configured") setAccess({ state: "off" });
      if (outcome.problem === "limit")
        setAccess({ state: "ready", limit, left: 0 });
      setRun({
        state: "error",
        problem: outcome.problem,
        limit,
        again: again ?? null,
      });
      setAnnounce(problemText(outcome.problem, limit));
      return null;
    },
    [refresh],
  );

  const cancel = useCallback(() => working.current?.abort(), []);
  const reset = useCallback(
    () => setRun((now) => (now.state === "working" ? now : { state: "idle" })),
    [],
  );

  return { access, run, announce, start, cancel, reset };
}

/** Whether a press can be made now: set up, under the limit, and none under way. */
export const canTranslate = ({ access, run }: Translator) =>
  run.state !== "working" &&
  access.state !== "off" &&
  !(access.state === "ready" && access.left === 0);

/** The error of a field's own Translate again, shown as that field's error text. */
export const fieldTranslateError = ({ run }: Translator, field: string) =>
  run.state === "error" && run.again === field
    ? problemText(run.problem, run.limit)
    : undefined;

const line = "text-sm";
const textButton = "link-inline rounded-sm font-medium";

export function TranslateButton({
  translator,
  nothing,
  onTranslate,
  onUndo,
  className,
}: {
  translator: Translator;
  /** Why there is nothing to translate, if there is nothing. */
  nothing: "filled" | "no-english" | null;
  onTranslate: () => void;
  /** Puts back what the last press replaced; the result line offers it. */
  onUndo?: () => void;
  className?: string;
}) {
  const { access, run, announce, cancel } = translator;
  const busy = run.state === "working" && run.again === null;
  const off = access.state === "off";
  const usedUp = access.state === "ready" && access.left === 0;
  const blocked =
    (run.state === "working" && !busy) || off || usedUp || nothing !== null;
  // A field's own error is that field's; the rest are said here.
  const error = run.state === "error" && run.again === null ? run : null;

  let note = <p className={cn(line, "text-muted")}>{TRANSLATE_TEXT.helper}</p>;
  if (off)
    note = <p className={cn(line, "text-muted")}>{TRANSLATE_TEXT.off}</p>;
  else if (error && error.problem !== "limit")
    note = (
      <p className={cn(line, "text-danger")}>
        {error.problem === "failed" ? (
          <>
            Couldn&apos;t translate.{" "}
            <button
              type="button"
              disabled={usedUp || nothing !== null}
              onClick={onTranslate}
              className={textButton}
            >
              Try again
            </button>
          </>
        ) : (
          problemText(error.problem, error.limit)
        )}
      </p>
    );
  else if (run.state === "done")
    note = (
      <p className={cn(line, "text-muted")}>
        {TRANSLATE_TEXT.result(run.count)}{" "}
        {onUndo && (
          <button type="button" onClick={onUndo} className={textButton}>
            Undo
          </button>
        )}
      </p>
    );
  else if (usedUp)
    note = (
      <p className={cn(line, "text-muted")}>
        {TRANSLATE_TEXT.limit(access.limit)}
      </p>
    );
  else if (nothing && !busy)
    note = (
      <p className={cn(line, "text-muted")}>
        {nothing === "filled"
          ? TRANSLATE_TEXT.allFilled
          : TRANSLATE_TEXT.noEnglish}
      </p>
    );

  return (
    // A phone has the button full width with its lines on the left; from `md` it sits
    // at the right end of its row, the lines under it on the right.
    <div
      className={cn("grid gap-2 md:justify-items-end md:text-right", className)}
    >
      <div className="flex items-center gap-3">
        {/* Also while a field's own Translate again works: a post's text takes a while. */}
        {run.state === "working" && (
          <button
            type="button"
            onClick={cancel}
            className={cn(textButton, line, "max-md:order-last")}
          >
            Cancel
          </button>
        )}
        <Button
          variant="secondary"
          size="sm"
          magnetic={false}
          loading={busy}
          // Not the `disabled` attribute: the button keeps the focus it had when it
          // was pressed, whatever the press leaves to translate.
          aria-disabled={blocked || undefined}
          onClick={blocked ? undefined : onTranslate}
          className="max-md:flex-1 aria-disabled:cursor-not-allowed aria-disabled:opacity-40 aria-disabled:hover:border-border! aria-disabled:hover:bg-tile!"
        >
          {!busy && <Languages aria-hidden="true" />}
          {busy ? TRANSLATE_TEXT.busy : TRANSLATE_TEXT.button}
        </Button>
      </div>
      {note}
      <p role="status" aria-live="polite" className="sr-only">
        {announce}
      </p>
    </div>
  );
}

/** A French field's own button: replaces that one field from the current English. */
export function TranslateAgain({
  label,
  working,
  disabled,
  onClick,
}: {
  /** The field's label: the button is named "Translate <label> again". */
  label: string;
  working: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <IconButton
      label={TRANSLATE_TEXT.again(label)}
      iconKey={working ? "working" : "languages"}
      disabled={disabled && !working}
      aria-busy={working || undefined}
      onClick={working ? undefined : onClick}
      // 36px to look at (§13.2, as the contact tiles' copy button), 44px to tap.
      className="size-9! before:-inset-1!"
    >
      {working ? (
        <BrandLoader size="sm" decorative />
      ) : (
        <Languages className="size-[1.125rem]" />
      )}
    </IconButton>
  );
}

/** The mark of a field the model filled, until it is edited or the entry is saved. */
export function AiDraftMark() {
  return (
    <Chip
      tone="off"
      className="motion-safe:animate-[hero-fade-in_200ms_ease-out]"
    >
      {TRANSLATE_TEXT.mark}
    </Chip>
  );
}

const LINE_WIDTHS = ["66%", "58%", "40%"];

// The skeleton lines (design.md §13.65) of a field the model is writing, where its
// text will be. A field is filled with `tile`, the skeleton's own colour, so the
// lines take `border` to be seen on it.
export function FillingLines({
  count,
  className,
}: {
  count: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-x-4 grid max-w-md gap-3",
        className,
      )}
    >
      {LINE_WIDTHS.slice(0, count).map((width) => (
        <SkeletonBlock
          key={width}
          className="h-4"
          style={{ width, background: "var(--border)" }}
        />
      ))}
    </div>
  );
}
