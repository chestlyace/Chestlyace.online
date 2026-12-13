import { CircleAlert } from "lucide-react";
import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

// Filled form fields (design.md §13.15): a soft fill, a faint inset edge, a
// label above. The same box for inputs, the textarea and the select.
export const fieldControl = cn(
  "block w-full rounded-md bg-(--field-fill,var(--tile)) text-[1.0625rem] text-foreground",
  "shadow-[inset_0_0_0_1px_var(--border)] placeholder:text-muted",
  "transition-shadow duration-150 ease-out",
  "[@media(hover:hover)]:not-disabled:not-aria-invalid:hover:shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--muted)_50%,transparent)]",
  "focus-visible:shadow-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring",
  "aria-invalid:shadow-[inset_0_0_0_1px_var(--danger)]",
  "contrast-more:shadow-[inset_0_0_0_1px_var(--muted)]",
  "disabled:opacity-50",
);

export function FormField({
  id,
  label,
  optional = false,
  error,
  helper,
  mark,
  action,
  className,
  children,
  ...rest
}: {
  id: string;
  label: string;
  optional?: boolean;
  error?: string | null;
  helper?: string;
  /** A small mark after the label (the admin's "AI draft", design.md §13.75). */
  mark?: ReactNode;
  /** A control at the right end of the label's row (the admin's Translate again). */
  action?: ReactNode;
  className?: string;
  children: ReactNode;
} & HTMLAttributes<HTMLDivElement>) {
  const row = Boolean(mark || action);
  const name = (
    <label
      htmlFor={id}
      className={cn(
        "block text-sm font-medium text-foreground",
        !row && "mb-2",
      )}
    >
      {label}
      {optional && <span className="font-normal text-muted"> (optional)</span>}
    </label>
  );
  return (
    <div className={className} {...rest}>
      {row ? (
        // The mark and the control are taller than the label's line: negative
        // margins keep the row at the label's height, so nothing moves when they show.
        <div className="mb-2 flex items-center gap-2">
          {name}
          {mark && <span className="-my-0.5 inline-flex">{mark}</span>}
          {action && (
            <span className="-my-2 ml-auto inline-flex">{action}</span>
          )}
        </div>
      ) : (
        name
      )}
      {children}
      {helper && !error && (
        <p id={`${id}-help`} className="mt-1.5 text-sm text-muted">
          {helper}
        </p>
      )}
      {/* The message opens with height and opacity (200ms); without motion it
          just appears. */}
      <div
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none",
          error ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="overflow-hidden">
          <p
            id={`${id}-error`}
            className="flex items-start gap-1.5 pt-1.5 text-sm text-danger"
          >
            {error && (
              <>
                <CircleAlert
                  className="mt-0.5 size-3.5 shrink-0"
                  aria-hidden="true"
                />
                <span>{error}</span>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
