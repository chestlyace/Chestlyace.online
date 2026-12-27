"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/shared/Button";
import { cn } from "@/lib/cn";

// How much of the page's bottom the on-screen keyboard covers.
function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const measure = () => {
      const covered = window.innerHeight - view.height - view.offsetTop;
      // Less is the browser's own bars; a zoomed page is not a keyboard.
      setHeight(covered > 100 && view.scale < 1.05 ? Math.round(covered) : 0);
    };
    view.addEventListener("resize", measure);
    view.addEventListener("scroll", measure);
    return () => {
      view.removeEventListener("resize", measure);
      view.removeEventListener("scroll", measure);
    };
  }, []);
  return height;
}

// Save and cancel for an editor (design.md §13.25): fixed to the bottom of the
// content area, the status on the left, Cancel and Save on the right.
export function SaveBar({
  dirty,
  saving,
  savedRecently,
  onCancel,
  note,
  blocked = false,
  children,
  idle,
}: {
  dirty: boolean;
  saving: boolean;
  /** True for a few seconds after a successful save. */
  savedRecently: boolean;
  onCancel: () => void;
  /** Said instead of "Unsaved changes": what saving removes, what it waits for. */
  note?: string | null;
  /** Saving has to wait (an upload is running). */
  blocked?: boolean;
  /** More buttons, between Cancel and Save. */
  children?: ReactNode;
  /** In the status's place while there is nothing to say. */
  idle?: ReactNode;
}) {
  const keyboard = useKeyboardHeight();
  return (
    <div
      className="material fixed inset-x-0 bottom-0 z-40 border-t border-border lg:left-62"
      style={keyboard ? { bottom: keyboard } : undefined}
    >
      <div
        className={cn(
          "mx-auto flex max-w-[60rem] items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6 lg:mx-0 lg:px-8",
          Boolean(children) && "max-sm:flex-col max-sm:items-stretch",
        )}
      >
        {!note && !dirty && !savedRecently && idle}
        <p
          aria-live="polite"
          className="flex items-center gap-2 text-sm text-muted"
        >
          {note || dirty ? (
            <>
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-primary"
              />
              {note || "Unsaved changes"}
            </>
          ) : savedRecently ? (
            "All changes saved"
          ) : null}
        </p>
        <div
          className={cn(
            "flex items-center gap-3",
            Boolean(children) &&
              "max-sm:justify-between max-sm:gap-1 max-sm:[&_button]:px-4",
          )}
        >
          <Button variant="ghost" magnetic={false} onClick={onCancel}>
            Cancel
          </Button>
          {children}
          <Button
            type="submit"
            magnetic={false}
            loading={saving}
            disabled={!dirty || blocked}
          >
            Save
          </Button>
        </div>
      </div>
    </div>
  );
}
