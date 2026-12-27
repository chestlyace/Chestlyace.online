"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { useLang } from "@/components/shared/LangProvider";
import { Link } from "@/components/shared/Link";
import { localizedPath, splitLang, stripSitePrefix } from "@/lib/i18n";
import { COMMUNITY_PAGES, NOT_FOUND } from "@/lib/i18n/ui";
import { siteUrl } from "@/lib/sites";
import { Slot, Strap } from "./EventBadge";

// Community's not-found and error pages (design.md §13.67, §14.29): one blank badge on its
// strap with a word written on it, what happened, and the ways on.

const BLANK = { strap: "#ffc928", diamonds: "#141414", centres: "#ffc928" };

function BadgePage({
  written,
  title,
  line,
  children,
}: {
  written: string;
  title: string;
  line: string;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  // A screen reader starts at what happened.
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <div className="badge-page grid flex-1 content-start gap-10 overflow-x-clip px-[18px] pb-16">
      <div
        aria-hidden="true"
        className="badge-arrives relative mx-auto w-[min(46vw,190px,32svh)] self-start pt-[clamp(96px,24svh,220px)] min-[760px]:w-[min(250px,40svh)]"
      >
        <div className="absolute inset-x-0 top-0 h-[clamp(96px,24svh,220px)] overflow-hidden">
          <div className="absolute inset-x-0 bottom-0 h-[220px]">
            <Strap length={220} colours={BLANK} scale={1.2} />
          </div>
        </div>
        <span className="@container relative grid aspect-[1/1.46] place-items-center rounded-[14px] bg-sun text-ink shadow-float-lifted">
          <Slot />
          <span className="-rotate-6 font-hand text-[46cqw] leading-none">
            {written}
          </span>
        </span>
      </div>
      <div className="badge-words grid min-w-0 content-start justify-items-start gap-4">
        <h1
          ref={heading}
          tabIndex={-1}
          className="font-display text-[clamp(44px,min(13vw,17svh),120px)] leading-[0.9] text-balance break-words text-sun uppercase outline-none"
        >
          {title}
        </h1>
        <p className="max-w-full truncate text-lg">{line}</p>
        <div className="mt-2 flex flex-wrap gap-2.5">{children}</div>
      </div>
    </div>
  );
}

const QUIET = "pill ring-2 ring-white/60 ring-inset";

export function CommunityNotFound() {
  const lang = useLang();
  const words = COMMUNITY_PAGES[lang];
  const path = splitLang(stripSitePrefix(usePathname())).rest;
  return (
    <BadgePage written="404" title={words.notFound} line={path}>
      <Link href="/" className="pill bg-sun text-ink">
        {words.back}
      </Link>
      <a
        href={siteUrl("creatives", localizedPath("/", lang))}
        className={QUIET}
      >
        {words.creatives}
      </a>
      <a href={siteUrl("main", localizedPath("/", lang))} className={QUIET}>
        {words.dev}
      </a>
    </BadgePage>
  );
}

/** Never shows the error's own text to a visitor. */
export function CommunityError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const lang = useLang();
  const t = NOT_FOUND[lang];
  useEffect(() => console.error(error), [error]);
  return (
    <BadgePage
      written={lang === "fr" ? "Oups" : "Oops"}
      title={t.errorHeadline}
      line={COMMUNITY_PAGES[lang].errorLine}
    >
      <button type="button" onClick={reset} className="pill bg-sun text-ink">
        {t.tryAgain}
      </button>
      <Link href="/" className={QUIET}>
        {COMMUNITY_PAGES[lang].back}
      </Link>
    </BadgePage>
  );
}
