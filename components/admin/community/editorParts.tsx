"use client";

import { CircleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  changedFields,
  isFrenchPlace,
  type Body,
} from "@/lib/admin/communityForm";
import type { AdminRow, FieldDef } from "@/lib/admin/config";
import { cn } from "@/lib/cn";
import { AdminField } from "../fields";
import { useConfirm } from "../ConfirmDialog";
import { useToast } from "../Toast";
import { useUnsavedChanges } from "../UnsavedGuard";
import type { FieldDraft } from "../useFrenchDraft";

// What the two Community forms share (design.md §14.31–14.32): saving, the problems and
// where they show, the language switch, a section, a field.

export type Problems = Record<string, string>;
type Checked<F> = { found: Problems; form: F; byServer: boolean };

const OFFLINE = "Couldn't save. Check your connection and try again.";

export function useCommunityEditor<F extends object>({
  start,
  toBody,
  problems,
  kept,
  api,
  itemId,
  creating = false,
  uploading,
  back,
}: {
  start: F;
  toBody: (form: F) => Body;
  problems: (form: F) => Problems;
  /** The form as the server kept it. */
  kept: (row: AdminRow, sent: F) => F;
  /** `/api/admin/…`, without the id. */
  api: string;
  /** Set when editing an entry of a list. */
  itemId?: number;
  /** A new entry of a list: the first save adds it. */
  creating?: boolean;
  /** Uploads running. */
  uploading: number;
  /** Where Cancel goes. */
  back: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [form, setForm] = useState<F>(start);
  const [saved, setSaved] = useState<F>(start);
  const [checked, setChecked] = useState<Checked<F> | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [lang, setLang] = useState<"en" | "fr">("en");
  const [saving, setSaving] = useState(false);
  const [savedRecently, setSavedRecently] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const body = toBody(form);
  const dirty = JSON.stringify(body) !== JSON.stringify(toBody(saved));
  useUnsavedChanges(dirty || uploading > 0);

  // A problem shows until it is put right: ours are looked at again as you type, the
  // server's go when their field changes.
  const errors: Problems = {};
  if (checked) {
    const now = checked.byServer ? {} : problems(form);
    const before = toBody(checked.form);
    for (const [key, message] of Object.entries(checked.found)) {
      const field = key.startsWith("fr:") ? "translations" : key.split(".")[0];
      const same =
        JSON.stringify(before[field]) === JSON.stringify(body[field]);
      if (checked.byServer ? same : key in now)
        errors[key] = checked.byServer ? message : now[key];
    }
  }

  // Shows the problems and goes to the first one on the page.
  const show = (found: Problems, byServer: boolean) => {
    const { _: general, ...rest } = found;
    setChecked({ found: rest, form, byServer });
    setFormError(general ?? null);
    const keys = Object.keys(rest);
    if (keys.length === 0) return;
    setLang(keys.every(isFrenchPlace) ? "fr" : "en");
    window.setTimeout(() => {
      const first = formRef.current?.querySelector<HTMLElement>(
        '[aria-invalid="true"], [data-problem]',
      );
      if (first) {
        first.scrollIntoView({ block: "center" });
        first.focus({ preventScroll: true });
      } else {
        // Nowhere on the page to show it.
        setFormError(rest[keys[0]]);
        window.scrollTo({ top: 0 });
      }
    }, 50);
  };

  const confirmLeaving = async () =>
    (!dirty && uploading === 0) ||
    (await confirm({
      title: "Leave without saving?",
      text:
        uploading > 0
          ? "Pictures are still uploading. They and your changes will be lost."
          : "Your changes to this entry will be lost.",
      confirmLabel: "Discard changes",
      tone: "primary",
    }));

  const cancel = async () => {
    if (!(await confirmLeaving())) return;
    setSaved(form);
    router.push(back);
  };

  /** Saves, and gives back the row; null when it didn't. */
  const save = async (message: string): Promise<AdminRow | null> => {
    if (saving || uploading > 0) return null;
    const found = problems(form);
    if (Object.keys(found).length > 0) {
      show(found, false);
      return null;
    }
    setChecked(null);
    setFormError(null);
    setSaving(true);
    let row: AdminRow | null = null;
    try {
      const response = await fetch(itemId ? `${api}/${itemId}` : api, {
        method: creating ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          creating ? body : changedFields(body, toBody(saved)),
        ),
      });
      const result = (await response.json().catch(() => ({}))) as {
        item?: AdminRow;
        fields?: Problems;
      };
      if (response.ok && result.item) {
        row = result.item;
        const next = kept(row, form);
        setSaved(next);
        // Anything typed while it was saving stays, unsaved.
        setForm((current) => (current === form ? next : current));
        toast.success(message);
        setSavedRecently(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setSavedRecently(false), 3000);
      } else if (response.status === 401) {
        toast.error("Your session ended. Sign in again.");
        router.replace(
          `/login?reason=expired&next=${encodeURIComponent(window.location.pathname)}`,
        );
      } else if (response.status === 422 && result.fields) {
        show(result.fields, true);
      } else setFormError(OFFLINE);
    } catch {
      setFormError(OFFLINE);
    }
    setSaving(false);
    return row;
  };

  return {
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
    save,
  };
}

/** The form itself: Ctrl+S and the button save; the general problem is at the top. */
export function EditorFrame({
  formRef,
  label,
  onSave,
  error,
  children,
}: {
  formRef: RefObject<HTMLFormElement | null>;
  label: string;
  onSave: () => void;
  error: string | null;
  children: ReactNode;
}) {
  const onKeyDown = (event: KeyboardEvent) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
      event.preventDefault();
      onSave();
    }
  };
  return (
    <form
      ref={formRef}
      noValidate
      aria-label={label}
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
      onKeyDown={onKeyDown}
      className="max-w-[45rem] min-w-0 pb-36"
    >
      {error && (
        <p
          role="alert"
          className="mb-6 flex items-start gap-2 rounded-lg bg-surface-raised p-4 text-sm text-danger"
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
      {children}
    </form>
  );
}

export function LanguageTabs({
  lang,
  onLang,
  translate,
}: {
  lang: "en" | "fr";
  onLang: (lang: "en" | "fr") => void;
  /** Translate from English, on the French side (design.md §13.75). */
  translate: ReactNode;
}) {
  const tabs = (
    <div
      role="tablist"
      aria-label="Language"
      className="inline-flex self-start rounded-full border border-border bg-tile p-1"
    >
      {(
        [
          ["en", "English"],
          ["fr", "Français"],
        ] as const
      ).map(([code, name]) => (
        <button
          key={code}
          type="button"
          role="tab"
          aria-selected={lang === code}
          onClick={() => onLang(code)}
          className={cn(
            "type-label h-9 rounded-full px-5 transition-colors duration-150",
            lang === code
              ? "bg-primary text-primary-foreground"
              : "text-muted hover:text-foreground",
          )}
        >
          {name}
        </button>
      ))}
    </div>
  );
  return (
    <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
      {tabs}
      {lang === "fr" && translate}
    </div>
  );
}

export function Section({
  title,
  helper,
  error,
  children,
}: {
  title?: string;
  helper?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className={title ? "mt-10 border-t border-border pt-6" : undefined}
    >
      {title && <h2 className="mb-1 text-h3">{title}</h2>}
      {helper && <p className="text-sm text-muted">{helper}</p>}
      {error && (
        <p
          role="alert"
          data-problem=""
          tabIndex={-1}
          className="mt-2 flex items-start gap-1.5 text-sm text-danger outline-none"
        >
          <CircleAlert
            className="mt-0.5 size-3.5 shrink-0"
            aria-hidden="true"
          />
          {error}
        </p>
      )}
      <div className={cn("flex flex-col gap-6", title && "mt-5")}>
        {children}
      </div>
    </section>
  );
}

type Value = string | boolean | string[];

/** One field of the admin's own kind (§13.21), its problem shown under it. */
export function Field({
  value,
  errors,
  onChange,
  draft,
  ...def
}: FieldDef & {
  value: Value;
  errors: Problems;
  draft?: FieldDraft;
  onChange: (value: never) => void;
}) {
  return (
    <AdminField
      field={def as FieldDef}
      value={value}
      error={errors[def.name]}
      draft={draft}
      onChange={onChange as (value: Value) => void}
      onBlur={() => undefined}
    />
  );
}

export const EMPTY_FRENCH = "Empty: the English is shown.";
