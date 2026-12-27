"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  canRedo,
  keysToFill,
  landing,
  nothingToFill,
  pressOf,
  type Filled,
  type Line,
} from "@/lib/admin/frenchDraft";
import {
  AiDraftMark,
  TranslateAgain,
  TranslateButton,
  canTranslate,
  fieldTranslateError,
  useTranslator,
} from "./TranslateButton";

/** What a French field shows of its translation (design.md §13.75). */
export type FieldDraft = {
  mark: ReactNode;
  action: ReactNode;
  error?: string;
  /** The model is writing it: read-only, with a skeleton line when it is empty. */
  filling: boolean;
  /** The model filled it: its text fades in. */
  fresh: boolean;
};

// Translate with AI in one editor (design.md §13.75, docs/i18n.md §14): the button, and
// each field's Translate again and mark. The editor owns its form: `lines` says what is
// in it now, and `onFill` puts French in it (with a state updater, since the answer
// comes after other edits). Nothing is saved.
export function useFrenchDraft({
  resource,
  id,
  lines,
  onFill,
}: {
  /** The resource's name in lib/i18n/translatable.ts. */
  resource: string;
  id?: number;
  lines: Line[];
  onFill: (filled: Filled) => void;
}) {
  const translator = useTranslator();
  const { run } = translator;
  // What the model filled and nobody has edited or saved since.
  const [marked, setMarked] = useState<ReadonlySet<string>>(new Set());
  // What the last translation replaced, for Undo.
  const [undo, setUndo] = useState<{
    before: Filled;
    marked: ReadonlySet<string>;
  } | null>(null);

  // The form as it is now, for an answer that arrives after other edits.
  const latest = useRef({ lines, marked });
  useEffect(() => {
    latest.current = { lines, marked };
  });

  const press = async (keys: string[], again?: string) => {
    if (keys.length === 0) return;
    const { body, read } = pressOf(resource, id, lines, keys);
    const answer = await translator.start(body, keys, again);
    if (!answer) return;
    const now = latest.current;
    const filled = landing(read(answer), lines, now.lines);
    const before: Filled = {};
    for (const line of now.lines)
      if (Object.hasOwn(filled, line.key)) before[line.key] = line.french;
    onFill(filled);
    setMarked(new Set([...now.marked, ...Object.keys(filled)]));
    setUndo({ before, marked: now.marked });
  };

  const undoLast = () => {
    if (!undo) return;
    onFill(undo.before);
    // Each field gets back the mark it had: an earlier draft is still a draft.
    setMarked((now) => {
      const next = new Set(now);
      for (const key of Object.keys(undo.before))
        if (undo.marked.has(key)) next.add(key);
        else next.delete(key);
      return next;
    });
    setUndo(null);
    translator.reset();
  };

  return {
    button: (
      <TranslateButton
        translator={translator}
        nothing={nothingToFill(lines)}
        onTranslate={() => void press(keysToFill(lines))}
        onUndo={undo ? undoLast : undefined}
        className="md:w-72"
      />
    ),
    /** The mark, button and state of one field; undefined for one that has no line. */
    field: (key: string, label: string): FieldDraft | undefined => {
      const line = lines.find((item) => item.key === key);
      if (!line) return undefined;
      return {
        mark: marked.has(key) && <AiDraftMark />,
        action: canRedo(line) && (
          <TranslateAgain
            label={label}
            working={run.state === "working" && run.again === key}
            disabled={!canTranslate(translator)}
            onClick={() => void press([key], key)}
          />
        ),
        error: fieldTranslateError(translator, key),
        filling: run.state === "working" && run.fields.includes(key),
        fresh: marked.has(key),
      };
    },
    /** An edited field is the owner's text again. */
    edited: (key: string) =>
      setMarked((now) => {
        if (!now.has(key)) return now;
        const next = new Set(now);
        next.delete(key);
        return next;
      }),
    /**
     * Call when a save starts; call what it returns once it is saved. What was saved is
     * no longer a draft to read; French that came while it was on its way still is.
     */
    saving: () => {
      const sent = new Map(
        lines.map(({ key, french }) => [key, JSON.stringify(french)]),
      );
      return () => {
        const now = latest.current;
        const unsaved = now.lines
          .filter(
            ({ key, french }) =>
              now.marked.has(key) && JSON.stringify(french) !== sent.get(key),
          )
          .map(({ key }) => key);
        setMarked(new Set(unsaved));
        if (unsaved.length > 0) return;
        setUndo(null);
        translator.reset();
      };
    },
  };
}

export type FrenchDraft = ReturnType<typeof useFrenchDraft>;
