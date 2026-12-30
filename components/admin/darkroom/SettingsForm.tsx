"use client";

import { useRouter } from "next/navigation";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/shared/Button";
import { FormField, fieldControl } from "@/components/shared/FormField";
import { cn } from "@/lib/cn";
import type { DarkroomSettings } from "@/lib/darkroom/data";
import { DARKROOM_LIMITS } from "@/lib/darkroom/limits";
import { useToast } from "../Toast";
import { useUnsavedChanges } from "../UnsavedGuard";
import { send } from "./send";

const formOf = ({ line, lineFr, heldWords }: DarkroomSettings) => ({
  line: line ?? "",
  lineFr: lineFr ?? "",
  heldWords: heldWords.join("\n"),
});

// Darkroom → Settings (design.md §14.34): the page's line in both languages, and the words
// that hold a message back.
export function SettingsForm({
  initial,
  builtIn,
}: {
  initial: DarkroomSettings;
  builtIn: { line: string; lineFr: string };
}) {
  const id = useId();
  const router = useRouter();
  const toast = useToast();
  const [saved, setSaved] = useState(() => formOf(initial));
  const [form, setForm] = useState(saved);
  const [saving, setSaving] = useState(false);
  const [wordsError, setWordsError] = useState<string | null>(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  useUnsavedChanges(dirty);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const heldWords = form.heldWords
      .split(/[\n,]/)
      .map((word) => word.trim())
      .filter(Boolean);
    const long = heldWords.find(
      ({ length }) => length > DARKROOM_LIMITS.heldWord,
    );
    const problem =
      heldWords.length > DARKROOM_LIMITS.heldWords
        ? `That is ${heldWords.length} words. The most is ${DARKROOM_LIMITS.heldWords}.`
        : long
          ? `“${long}” is longer than ${DARKROOM_LIMITS.heldWord} characters.`
          : null;
    setWordsError(problem);
    if (problem) return;
    setSaving(true);
    const result = await send<DarkroomSettings>("settings", "PATCH", {
      line: form.line,
      lineFr: form.lineFr,
      heldWords,
    });
    setSaving(false);
    if (!result?.item) return toast.error("Couldn't save that. Try again.");
    const kept = formOf(result.item);
    setSaved(kept);
    setForm(kept);
    toast.success("Saved.");
    router.refresh();
  };

  const line = (name: "line" | "lineFr", label: string) => (
    <FormField
      id={`${id}-${name}`}
      label={label}
      optional
      helper={`Empty: the wording in the box is used. ${form[name].length} / ${DARKROOM_LIMITS.line}`}
    >
      <input
        id={`${id}-${name}`}
        value={form[name]}
        maxLength={DARKROOM_LIMITS.line}
        placeholder={builtIn[name]}
        aria-describedby={`${id}-${name}-help`}
        onChange={(event) => setForm({ ...form, [name]: event.target.value })}
        className={cn(fieldControl, "h-12 px-4")}
      />
    </FormField>
  );

  return (
    <form onSubmit={submit} className="grid max-w-[40rem] gap-6">
      {line("line", "The line on your page, in English")}
      {line("lineFr", "The line on your page, in French")}
      <FormField
        id={`${id}-words`}
        label="Words that hold a message back"
        optional
        error={wordsError}
        helper="One per line. A message with one of them waits in Held back, and its sender isn't told. Links are always held back."
      >
        <textarea
          id={`${id}-words`}
          rows={6}
          value={form.heldWords}
          aria-invalid={wordsError ? true : undefined}
          aria-describedby={
            wordsError ? `${id}-words-error` : `${id}-words-help`
          }
          onChange={(event) =>
            setForm({ ...form, heldWords: event.target.value })
          }
          className={cn(fieldControl, "resize-y px-4 py-3")}
        />
      </FormField>
      <div>
        <Button
          type="submit"
          magnetic={false}
          loading={saving}
          disabled={!dirty}
        >
          Save
        </Button>
      </div>
    </form>
  );
}
