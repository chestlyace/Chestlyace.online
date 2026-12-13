"use client";

import { Button } from "@/components/shared/Button";
import { FormField, fieldControl } from "@/components/shared/FormField";
import { SkeletonBlock } from "@/components/shared/Skeleton";
import type { FrenchPost } from "@/lib/admin/blogForm";
import {
  canTranslateAgain,
  nothingToTranslate,
  type EnglishPost,
  type FrenchField,
} from "@/lib/admin/blogTranslate";
import { cn } from "@/lib/cn";
import { AdminField } from "../fields";
import {
  AiDraftMark,
  TranslateAgain,
  TranslateButton,
  canTranslate,
  fieldTranslateError,
  type Translator,
} from "../TranslateButton";

type Errors = Record<string, string | undefined>;

const LINE_WIDTHS = ["66%", "58%", "40%"];

// The skeleton lines (design.md §13.65) of a field the model is writing, where its
// text will be. A field is filled with `tile`, the skeleton's own colour, so the
// lines take `border` to be seen on it.
function FillingLines({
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

// The French version of a post (docs/i18n.md §5): its title, description, cover
// description and series, the text as markdown, and the switch that puts it live. The
// English fields are shown as hints; a blank French field falls back to the English
// one on the blog. The body uses the same block syntax as the English text, so
// "Start from the English text" is the way to begin (code, steps and quizzes keep their
// structure; only the words need translating). Translate from English drafts the empty
// fields with AI, and each field that has French can be translated again
// (design.md §13.75, docs/i18n.md §14); the owner reads the draft and saves it.
export function FrenchPanel({
  french,
  english,
  errors,
  postStatus,
  onChange,
  translator,
  aiDraft,
  onTranslate,
  onTranslateAgain,
  onUndo,
}: {
  french: FrenchPost;
  /** The English each French field is translated from. */
  english: EnglishPost;
  errors: Errors;
  postStatus: "draft" | "published";
  onChange: <K extends keyof FrenchPost>(name: K, value: FrenchPost[K]) => void;
  translator: Translator;
  /** The fields the model filled that have not been edited or saved since. */
  aiDraft: ReadonlySet<FrenchField>;
  onTranslate: () => void;
  onTranslateAgain: (field: FrenchField) => void;
  /** Puts back what the last translation replaced, while that can be done. */
  onUndo?: () => void;
}) {
  const { run } = translator;
  // A field the model is writing is read-only until its text arrives.
  const filling = (name: FrenchField) =>
    run.state === "working" && run.fields.includes(name);
  const again = (name: FrenchField, label: string) =>
    canTranslateAgain(english, french, name) && (
      <TranslateAgain
        label={label}
        working={run.state === "working" && run.again === name}
        disabled={!canTranslate(translator)}
        onClick={() => onTranslateAgain(name)}
      />
    );
  const fade = (name: FrenchField) =>
    aiDraft.has(name) && "motion-safe:animate-[hero-fade-in_200ms_ease-out]";

  const text = (
    name: "title" | "description" | "coverAlt" | "series",
    label: string,
    max: number,
    long = false,
  ) => (
    <FormField
      id={`post-fr-${name}`}
      label={label}
      optional
      helper={
        english[name]
          ? `English: ${english[name]}`
          : "Blank uses the English text."
      }
      error={errors[`fr:${name}`] ?? fieldTranslateError(translator, name)}
      mark={aiDraft.has(name) && <AiDraftMark />}
      action={again(name, label)}
    >
      <div className="relative">
        {long ? (
          <textarea
            id={`post-fr-${name}`}
            name={`fr:${name}`}
            lang="fr"
            rows={3}
            maxLength={max}
            value={french[name]}
            readOnly={filling(name)}
            aria-busy={filling(name) || undefined}
            onChange={(event) => onChange(name, event.target.value)}
            className={cn(
              fieldControl,
              "min-h-24 resize-y px-4 py-3",
              fade(name),
            )}
          />
        ) : (
          <input
            id={`post-fr-${name}`}
            name={`fr:${name}`}
            lang="fr"
            maxLength={max}
            value={french[name]}
            autoComplete="off"
            readOnly={filling(name)}
            aria-busy={filling(name) || undefined}
            onChange={(event) => onChange(name, event.target.value)}
            className={cn(fieldControl, "h-12 px-4", fade(name))}
          />
        )}
        {filling(name) && !french[name] && (
          <FillingLines
            count={1}
            className={long ? "top-4" : "top-1/2 -translate-y-1/2"}
          />
        )}
      </div>
    </FormField>
  );

  const contentError =
    errors["fr:content"] ?? fieldTranslateError(translator, "content");

  return (
    <section
      id="post-french"
      aria-label="French version"
      className="grid max-w-[45rem] gap-6"
    >
      <div className="grid gap-4 md:flex md:items-start md:gap-6">
        <div className="md:flex-1">
          <AdminField
            field={{
              type: "switch",
              name: "fr:published",
              label: "Publish the French version",
              helper:
                "On the French blog the post reads in French. Off, or without French text, it stays in English there, marked EN. Needs the French text below" +
                (postStatus === "published"
                  ? "."
                  : ", and shows once the post itself is published."),
            }}
            value={french.published}
            error={errors["fr:published"]}
            onChange={(value) => onChange("published", Boolean(value))}
            onBlur={() => {}}
          />
        </div>
        <TranslateButton
          translator={translator}
          nothing={nothingToTranslate(english, french)}
          onTranslate={onTranslate}
          onUndo={onUndo}
          className="md:w-72 md:shrink-0"
        />
      </div>
      {text("title", "Title (French)", 200)}
      {text("description", "Description (French)", 300, true)}
      {text("coverAlt", "Cover description (French)", 200)}
      {text("series", "Series (French)", 80)}

      <div>
        <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-3">
          <label
            htmlFor="post-fr-content"
            className="text-sm font-medium text-foreground"
          >
            Text (French, markdown)
          </label>
          {aiDraft.has("content") && <AiDraftMark />}
          <span className="ml-auto flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              magnetic={false}
              disabled={
                french.content.trim() !== "" ||
                !english.content.trim() ||
                filling("content")
              }
              title={
                french.content.trim() !== ""
                  ? "The French text is not empty"
                  : undefined
              }
              onClick={() => onChange("content", english.content)}
            >
              Start from the English text
            </Button>
            {again("content", "Text (French, markdown)")}
          </span>
        </div>
        <div className="relative">
          <textarea
            id="post-fr-content"
            name="fr:content"
            lang="fr"
            value={french.content}
            spellCheck
            rows={24}
            readOnly={filling("content")}
            aria-busy={filling("content") || undefined}
            aria-invalid={contentError ? true : undefined}
            aria-describedby={
              contentError ? "post-fr-content-error" : undefined
            }
            onChange={(event) => onChange("content", event.target.value)}
            className={cn(
              "block min-h-96 w-full resize-y rounded-md bg-tile px-4 py-3 font-mono text-[0.9375rem] leading-[1.6] whitespace-pre text-foreground shadow-[inset_0_0_0_1px_var(--border)] outline-none focus-visible:outline-2 focus-visible:outline-ring",
              fade("content"),
            )}
          />
          {filling("content") && !french.content && (
            <FillingLines count={3} className="top-4" />
          )}
        </div>
        {contentError && (
          <p
            id="post-fr-content-error"
            role="alert"
            className="mt-2 text-sm text-danger"
          >
            {contentError}
          </p>
        )}
      </div>
    </section>
  );
}
