"use client";

import type { ReactNode } from "react";
import { useLang } from "@/components/shared/LangProvider";
import { Link } from "@/components/shared/Link";
import { DARKROOM_PAGES } from "@/lib/i18n/ui";

// The not-found and error pages (design.md §14.33): an empty line and the way back.
function Bare({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children: ReactNode;
}) {
  return (
    <main id="main" tabIndex={-1} className="darkroom outline-none">
      <div className="dr-room">
        <div className="dr-col dr-lost">
          <div className="dr-bare" aria-hidden="true">
            <i className="dr-peg" />
            <i className="dr-peg dr-peg-b" />
          </div>
          <h1 className="dr-title">{title}</h1>
          <p className="dr-ask">{text}</p>
          {children}
        </div>
      </div>
    </main>
  );
}

export function DarkroomNotFound() {
  const words = DARKROOM_PAGES[useLang()];
  return (
    <Bare title={words.missingTitle} text={words.missingText}>
      <Link href="/" className="dr-go">
        {words.missingBack}
      </Link>
    </Bare>
  );
}

/** Never shows the error's own text to a visitor. */
export function DarkroomError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const words = DARKROOM_PAGES[useLang()];
  return (
    <Bare title={words.errorTitle} text={words.errorText}>
      <button type="button" className="dr-go" onClick={reset}>
        {words.errorAgain}
      </button>
    </Bare>
  );
}
