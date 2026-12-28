"use client";

import type { ComponentProps, MouseEvent } from "react";
import { Link } from "@/components/shared/Link";
import { useLang } from "@/components/shared/LangProvider";
import { eventPath } from "@/lib/community/paths";
import { localizeHref } from "@/lib/i18n";
import { useShutter } from "./Shutter";

/** A click that opens here: not in a new tab, not a download. */
export const plainClick = (event: MouseEvent) =>
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey;

/** A link into an event, through the shutter (design.md §13.81). */
export function EventLink({
  slug,
  onEnter,
  ...props
}: Omit<ComponentProps<typeof Link>, "href" | "onClick"> & {
  slug: string;
  /** Before leaving this page. */
  onEnter?: () => void;
}) {
  const lang = useLang();
  const enter = useShutter();
  const path = eventPath(slug);
  return (
    <Link
      {...props}
      href={path}
      onClick={(event) => {
        // A new tab leaves this page as it is.
        if (!plainClick(event)) return;
        onEnter?.();
        if (enter(localizeHref(path, lang))) event.preventDefault();
      }}
    />
  );
}
